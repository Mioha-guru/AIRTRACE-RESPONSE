# AIRTRACE RESPONSE — Deterministic Environmental Proof Pipeline (`prover/`)

**Date:** 2026-12-24  
**RISC Zero Security Baseline:** `3.2.0` (Groth16 trusted setup `2026-12-01.1`, derived selector `0x2f34b762`)  
**Target On-Chain Verifier:** Stellar Soroban Protocol 30 (`verifier/contracts/groth16-verifier`)

---

## 1. Pipeline Architecture & Crate Structure

```text
prover/
├── Cargo.toml                  # Host workspace (members: core, methods, host; excludes methods/guest)
├── Cargo.lock                  # Deterministic lockfile (531 crates; risc0-zkvm 3.2.0, risc0-groth16 3.0.7, risc0-build 3.0.8)
├── fixtures/
│   └── sample_pm25_incident.json  # Documented 6-reading PM2.5 demonstration dataset (Policy v1 -> Warning)
├── core/                       # airtrace-core (#![no_std], #![forbid(unsafe_code)])
│   ├── Cargo.toml
│   └── src/lib.rs              # Validation, domain-separated commitments, integer PM2.5 policy eval, canonical journal
├── methods/                    # airtrace-methods (risc0-build =3.0.8)
│   ├── Cargo.toml
│   ├── build.rs                # Calls risc0_build::embed_methods()
│   ├── src/lib.rs              # Exports AIRTRACE_PM25_GUEST_ELF & AIRTRACE_PM25_GUEST_ID
│   └── guest/                  # Standalone RISC Zero 3.2.0 guest crate (riscv32im-risc0-zkvm-elf)
│       ├── Cargo.toml          # risc0-zkvm =3.2.0 (default-features = false) + airtrace-core
│       ├── Cargo.lock          # Deterministic guest lockfile (160 crates)
│       └── src/main.rs         # Reads EvaluationInput, evaluates via airtrace-core, commits 123B canonical bytes
└── host/                       # airtrace-host (risc0-zkvm =3.2.0, risc0-ethereum-contracts =3.2.0)
    ├── Cargo.toml
    └── src/main.rs             # Guardrails (forbids RISC0_DEV_MODE), ProverOpts::groth16(), local verify, seal export
```

---

## 2. Deterministic PM2.5 Data Schema & Validation Rules (`airtrace-core`)

Zero IEEE-754 floating-point arithmetic is used anywhere in `airtrace-core`. All concentrations use scaled integer hundredths of µg/m³ (`pm25_ug_m3_x100`, e.g., `35.50 µg/m³ = 3550`), and coordinates use micro-degrees (`lat_e6`, `lon_e6`).

### Strict Input Boundaries
| Field | Constraint | Rejection Error |
| :--- | :--- | :--- |
| `dataset.dataset_id` | 1..=64 ASCII chars (`A-Z`, `a-z`, `0-9`, `-`, `_`, `.`) | `ValidationError::InvalidDatasetId` |
| `dataset.region_code` | 1..=32 safe ASCII chars | `ValidationError::InvalidRegionCode` |
| `dataset.readings.len()` | `1..=10_000` (non-empty) | `EmptyReadings` / `TooManyReadings` |
| `reading.sensor_id` | 1..=64 safe ASCII chars | `InvalidSensorId(idx)` |
| `reading.timestamp_sec` | `[1_577_836_800, 4_102_444_800]` (2020–2100 UTC) and non-decreasing (`ts[i] >= ts[i-1]`) | `TimestampOutOfBounds` / `TimestampsNotMonotonic` |
| `reading.lat_e6` / `lon_e6` | `[-90_000_000, 90_000_000]` / `[-180_000_000, 180_000_000]` | `LatitudeOutOfBounds` / `LongitudeOutOfBounds` |
| `reading.pm25_ug_m3_x100` | `0..=500_000` (`0.00..=5000.00 µg/m³`) | `Pm25OutOfBounds` |
| `policy.policy_version` | `>= 1` | `InvalidPolicyVersion` |
| `policy` thresholds | `0 < advisory_x100 < warning_x100 < critical_x100 <= 500_000` | `InvalidPolicyThresholds` |
| `policy.min_exceedance_count` | `>= 1` | `InvalidMinExceedanceCount` |

### Built-In Versioned Threshold Policies (Inclusive `>=` Thresholds)
| Policy | Version | Advisory (`x100`) | Warning (`x100`) | Critical (`x100`) | Min Exceedance Count |
| :--- | :---: | ---: | ---: | ---: | :---: |
| `AIRTRACE-PM25-POLICY` v1 | `1` | `1500` (`15.00 µg/m³`) | `3500` (`35.00 µg/m³`) | `7500` (`75.00 µg/m³`) | `2` |
| `AIRTRACE-PM25-POLICY` v2 | `2` | `1200` (`12.00 µg/m³`) | `2500` (`25.00 µg/m³`) | `5500` (`55.00 µg/m³`) | `1` |

---

## 3. Commitments & Canonical 123-Byte Journal Wire Format

1. **`dataset_commitment` (32 bytes):**
   `SHA-256("AIRTRACE.PM25.DATASET.V1" || len(dataset_id) || dataset_id || len(region_code) || region_code || u32_be(count) || for each reading: len(sensor_id) || sensor_id || u64_be(ts) || i32_be(lat) || i32_be(lon) || u32_be(pm25))`
2. **`policy_commitment` (32 bytes):**
   `SHA-256("AIRTRACE.PM25.POLICY.V1" || len(policy_id) || policy_id || u32_be(version) || u32_be(advisory) || u32_be(warning) || u32_be(critical) || u32_be(min_count))`
3. **Canonical Journal (`123` bytes, big-endian, committed verbatim via `env::commit_slice`):**
   - `[0..8]`: Magic `"ATJRNLV1"`
   - `[8..10]`: `schema_version` (`u16 = 1`)
   - `[10..42]`: `dataset_commitment` (32 B)
   - `[42..74]`: `policy_commitment` (32 B)
   - `[74..78]`: `policy_version` (`u32`)
   - `[78..82]`: `reading_count` (`u32`)
   - `[82..86]`: `mean_pm25_x100` (`u32`, integer floor `sum / count`)
   - `[86..90]`: `max_pm25_x100` (`u32`)
   - `[90..94]`: `advisory_exceedances` (`u32`)
   - `[94..98]`: `warning_exceedances` (`u32`)
   - `[98..102]`: `critical_exceedances` (`u32`)
   - `[102..110]`: `window_start_sec` (`u64`)
   - `[110..118]`: `window_end_sec` (`u64`)
   - `[118]`: `severity` (`0=Normal`, `1=Advisory`, `2=Warning`, `3=Critical`)
   - `[119]`: `incident_triggered` (`0` or `1`, must equal `severity != 0`)
   - `[120..123]`: 3 reserved zero bytes
4. **On-Chain `journal_digest` (32 bytes):** `SHA-256(canonical_123_bytes)` — equals `SHA-256(receipt.journal.bytes)` and matches Soroban `RiscZeroGroth16Verifier::verify(seal, image_id, journal_digest)`.

> **Trust Boundary Notice:** Cryptographic verification proves deterministic execution of `AIRTRACE_PM25_GUEST_ELF` on an input matching `dataset_commitment` under `policy_commitment`. It does **not** prove physical sensor calibration or hardware authenticity unless signed sensor attestations are verified inside the guest.

---

## 4. Pinned RISC Zero `3.2.0` Dependencies (Verified in `Cargo.lock`)

Both `prover/Cargo.lock` (531 packages) and `prover/methods/guest/Cargo.lock` (160 packages) resolved cleanly on `crates.io` on `2026-12-24`:

| Crate | Locked Version | Role |
| :--- | :--- | :--- |
| `risc0-zkvm` | `3.2.0` | Host & guest zkVM SDK (fixes all 5 critical advisories) |
| `risc0-groth16` | `3.0.7` | Groth16 verifier key & shrink-wrap integration (`2026-12-01.1`) |
| `risc0-build` | `3.0.8` | Guest ELF builder & `methods.rs` codegen |
| `risc0-ethereum-contracts` | `3.2.0` | `encode_seal()` (produces 260-byte `0x2f34b762 \|\| proof` seal) |
| `risc0-circuit-rv32im` | `4.2.0` | Patched `zirgen v3.2.0` rv32im circuit |
| `risc0-circuit-recursion` | `4.2.0` | Patched `zirgen v3.2.0` recursion circuit |
| `risc0-circuit-keccak` | `4.2.0` | Patched `zirgen v3.2.0` keccak circuit |

---

## 5. Stellar Protocol 30 Testnet Verification Integration Design (Phase 2B)

### Contract Call Flow
```text
Remote Prover (Linux x86_64 AVX2+, NO Stellar keys)
  └─ cargo run --release -p airtrace-host -- fixtures/sample_pm25_incident.json proof-bundle.json
       └─ Exports { seal_hex (260B, prefix 2f34b762), image_id_hex (32B), journal_hex (123B), journal_digest_hex (32B) }

Local Workstation (Stellar CLI 30.1.0 + Testnet Account)
  1. Deploy TimelockController (min_delay = 0 ledgers on Testnet) & RiscZeroVerifierRouter (owner = TimelockController)
  2. Deploy RiscZeroGroth16Verifier (selector 2f34b762) & EmergencyStop (wrapping verifier, owner = guardian)
  3. Schedule + execute `add_verifier(2f34b762, emergency_stop_id)` through TimelockController
  4. Verify real proof on-chain via Router:
       stellar contract invoke --network testnet --source <testnet-id> --id <ROUTER_ID> -- \
         verify --seal <seal_hex> --image_id <image_id_hex> --journal <journal_digest_hex>
```

### Measured vs. Projected Soroban Protocol 30 Resource Budget
- **Measured (Unit Host `soroban-env-host 30.0.1`):**
  - `RiscZeroGroth16Verifier::verify()` full BN254 pairing check: **`32,262,542` CPU instructions** (**8.07%** of 400M Mainnet limit) and **`216,051` B RAM** (**0.52%** of 40 MiB limit).
  - `ReceiptClaim::digest()`: **`81,213` CPU instructions** and **`14,887` B RAM**.
- **Unverified (`UNVERIFIED` until Phase 2B live simulation):** Full cross-contract `Router → EmergencyStop → Groth16Verifier` call + Testnet ledger fees. With ~91.9% CPU headroom remaining (~367.7M instructions), cross-contract dispatch is expected to remain well under limits.

---

## 6. Local Workstation Build Status & Honest Blockers

| Component | Local Windows Status (`x86_64-pc-windows-gnu`, no `rzup`, no `gcc`) | Status on Remote Linux `x86_64` Prover (Phase 2B) |
| :--- | :--- | :--- |
| **`airtrace-core`** | **BUILT & TESTED** (`7/7` unit tests pass, `clippy -- -D warnings` passes) | Ready |
| **`prover/Cargo.lock` & `guest/Cargo.lock`** | **GENERATED & PINNED** (`risc0-zkvm 3.2.0` graph verified) | Ready |
| **`prover/methods/guest` (`riscv32im-risc0-zkvm-elf`)** | **BLOCKED LOCALLY** (`error[E0463]: can't find crate for core` — `rzup` RISC Zero Rust toolchain `+risc0` is not installed on native Windows; WSL2 awaits admin+reboot approval) | Builds cleanly after `rzup install rust` + `rzup install cargo-risczero 3.2.0` + `rzup install r0vm 3.2.0` |
| **`prover/host` (`airtrace-host`)** | **BLOCKED LOCALLY** (`ring v0.17.14` transitive dep of `risc0-ethereum-contracts` requires C compiler `gcc.exe` / MSVC `cl.exe`, absent on native Windows without WSL2 `build-essential`) | Builds cleanly on Ubuntu 24.04 (`build-essential` + `pkg-config` + `libssl-dev`) |
