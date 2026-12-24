# AIRTRACE RESPONSE — Deterministic Proof Pipeline (`prover/`)

**Version:** 0.1.0 (Phase 2A)  
**RISC Zero Security Baseline:** `3.2.0` (Trusted Setup `2026-12-01.1`, Selector `0x2f34b762`)  
**Scope:** Deterministic PM2.5 environmental evaluation library, RISC Zero `3.2.0` guest program, methods build crate, and Groth16 host prover / artifact exporter.

---

## 1. Crate Structure & Pinned Dependencies

```text
prover/
├── Cargo.toml                         # Workspace root (excludes methods/guest per RISC Zero convention)
├── Cargo.lock                         # 531 packages locked to RISC Zero 3.2.0
├── core/                              # airtrace-core (#![no_std], #![forbid(unsafe_code)])
│   ├── Cargo.toml
│   └── src/lib.rs                     # Validation, SHA-256 commitments, versioned PM2.5 policy, canonical journal
├── fixtures/
│   └── sample_pm25_incident.json      # Documented 6-reading PM2.5 demo dataset (Policy v1 -> Warning)
├── methods/                           # airtrace-methods (risc0-build = "=3.0.8")
│   ├── Cargo.toml
│   ├── build.rs                       # risc0_build::embed_methods()
│   ├── src/lib.rs                     # Exports AIRTRACE_PM25_GUEST_ELF & AIRTRACE_PM25_GUEST_ID
│   └── guest/                         # Standalone RISC-V zkVM guest crate
│       ├── Cargo.toml                 # risc0-zkvm = "=3.2.0", airtrace-core
│       ├── Cargo.lock                 # 160 packages locked to RISC Zero 3.2.0
│       └── src/main.rs                # #![no_main] #![no_std] guest entrypoint
└── host/                              # airtrace-host (remote Linux x86_64 AVX2+ prover runner)
    ├── Cargo.toml
    └── src/main.rs                    # Groth16 prover, local verify, encode_seal, 0x2f34b762 guard
```

### Exact Locked RISC Zero `3.2.0` Dependency Versions (Verified from `prover/Cargo.lock` & `prover/methods/guest/Cargo.lock`)

| Crate | Locked Version (Host Workspace) | Locked Version (Guest) | Role |
| :--- | :--- | :--- | :--- |
| `risc0-zkvm` | **`3.2.0`** (`=3.2.0`) | **`3.2.0`** (`=3.2.0`) | Core zkVM host & guest SDK |
| `risc0-groth16` | **`3.0.7`** | **`3.0.7`** | Groth16 BN254 verifier & `2026-12-01.1` VK |
| `risc0-build` | **`3.0.8`** (`=3.0.8`) | N/A | Compiles guest ELF & embeds `IMAGE_ID` |
| `risc0-ethereum-contracts` | **`3.2.0`** (`=3.2.0`) | N/A | `encode_seal(&receipt)` producing 260B seal with `0x2f34b762` |
| `risc0-circuit-rv32im` | **`4.2.0`** | **`4.2.0`** | Patched `v3.2.0` rv32im circuit (`GHSA-2hwm-f3w3-mqh4` fix) |
| `risc0-circuit-recursion` | **`4.2.0`** | **`4.2.0`** | Patched `v3.2.0` recursion circuit |
| `risc0-circuit-keccak` | **`4.2.0`** | **`4.2.0`** | Patched `v3.2.0` keccak circuit |
| `risc0-binfmt` / `risc0-zkp` | **`3.0.6`** | **`3.0.6`** | Binary format & ZKP primitives |
| `sha2` | **`0.10.9`** | **`0.10.9`** | Canonical dataset/policy/journal SHA-256 commitments |
| `serde` / `serde_json` | `1.0.230` / `1.0.157` | `1.0.230` *(no_std+alloc)* | Deterministic serialization |

---

## 2. Deterministic Environmental Computation Specification (`airtrace-core`)

### 2.1 Strictly Integer Fixed-Point Design
- **Zero IEEE-754 floats:** All PM2.5 measurements are represented as unsigned integers in hundredths of µg/m³ (`pm25_ug_m3_x100: u32`, e.g., `35.50 µg/m³` = `3550`). Coordinates use signed micro-degrees (`lat_e6: i32`, `lon_e6: i32`).
- **Checked arithmetic:** Summations use `u64::checked_add` and exceedance counters use `u32::checked_add`. Mean concentration uses deterministic integer floor division `sum_pm25 / reading_count`.
- **`#![no_std]` + `#![forbid(unsafe_code)]`:** Identical code executes inside the RISC Zero guest and the host pre-validator.

### 2.2 Input Structure & Boundary Validation Rules

| Field | Validated Rule | Error Returned on Violation |
| :--- | :--- | :--- |
| `dataset.dataset_id` | `1..=64` ASCII chars (`[A-Za-z0-9._-]`) | `ValidationError::InvalidDatasetId` |
| `dataset.region_code` | `1..=32` ASCII chars (`[A-Za-z0-9._-]`) | `ValidationError::InvalidRegionCode` |
| `dataset.readings` | `1..=10_000` readings (non-empty) | `EmptyReadings` / `TooManyReadings` |
| `reading.sensor_id` | `1..=64` ASCII chars (`[A-Za-z0-9._-]`) | `InvalidSensorId(idx)` |
| `reading.timestamp_sec` | `[1_577_836_800, 4_102_444_800]` (2020–2100) AND monotonically non-decreasing (`ts[i] >= ts[i-1]`) | `TimestampOutOfBounds` / `TimestampsNotMonotonic` |
| `reading.lat_e6` | `[-90_000_000, 90_000_000]` | `LatitudeOutOfBounds` |
| `reading.lon_e6` | `[-180_000_000, 180_000_000]` | `LongitudeOutOfBounds` |
| `reading.pm25_ug_m3_x100` | `0..=500_000` (`0.00..=5000.00 µg/m³`) | `Pm25OutOfBounds` |
| `policy.policy_id` | `1..=64` ASCII chars (`[A-Za-z0-9._-]`) | `InvalidPolicyId` |
| `policy.policy_version` | `>= 1` | `InvalidPolicyVersion` |
| `policy` thresholds | `0 < advisory_x100 < warning_x100 < critical_x100 <= 500_000` | `InvalidPolicyThresholds` |
| `policy.min_exceedance_count` | `>= 1` | `InvalidMinExceedanceCount` |

### 2.3 Versioned Deterministic Threshold Policies
Thresholds use **inclusive `>=`** comparisons:

| Built-In Policy | `policy_version` | Advisory (`x100`) | Warning (`x100`) | Critical (`x100`) | `min_exceedance_count` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `AIRTRACE-PM25-POLICY` v1 (`pm25_v1()`) | `1` | `1500` (15.00 µg/m³) | `3500` (35.00 µg/m³) | `7500` (75.00 µg/m³) | `2` |
| `AIRTRACE-PM25-POLICY` v2 (`pm25_v2()`) | `2` | `1200` (12.00 µg/m³) | `2500` (25.00 µg/m³) | `5500` (55.00 µg/m³) | `1` |

Severity resolution: `Critical` if `critical_exceedances >= min_exceedance_count`, else `Warning` if `warning_exceedances >= min_exceedance_count`, else `Advisory` if `advisory_exceedances >= min_exceedance_count`, else `Normal`.

### 2.4 Cryptographic Commitments & Canonical 123-Byte Journal Layout

1. **`dataset_commitment`** (`[u8; 32]`): `SHA-256("AIRTRACE.PM25.DATASET.V1" || len_prefixed(dataset_id) || len_prefixed(region_code) || be_u32(count) || readings...)`.
2. **`policy_commitment`** (`[u8; 32]`): `SHA-256("AIRTRACE.PM25.POLICY.V1" || len_prefixed(policy_id) || be_u32(version) || be_u32(advisory) || be_u32(warning) || be_u32(critical) || be_u32(min_exceedance_count))`.
3. **Canonical `IncidentJournal` Bytes (`123` bytes, big-endian, committed via `env::commit_slice()`):**

| Byte Offset | Length | Field |
| :--- | ---: | :--- |
| `0..8` | `8 B` | Magic header `b"ATJRNLV1"` |
| `8..10` | `2 B` | `schema_version` (`1u16`) |
| `10..42` | `32 B` | `dataset_commitment` |
| `42..74` | `32 B` | `policy_commitment` |
| `74..78` | `4 B` | `policy_version` (`u32`) |
| `78..82` | `4 B` | `reading_count` (`u32`) |
| `82..86` | `4 B` | `mean_pm25_x100` (`u32`) |
| `86..90` | `4 B` | `max_pm25_x100` (`u32`) |
| `90..94` | `4 B` | `advisory_exceedances` (`u32`) |
| `94..98` | `4 B` | `warning_exceedances` (`u32`) |
| `98..102` | `4 B` | `critical_exceedances` (`u32`) |
| `102..110` | `8 B` | `window_start_sec` (`u64`) |
| `110..118` | `8 B` | `window_end_sec` (`u64`) |
| `118..119` | `1 B` | `severity` (`0=Normal`, `1=Advisory`, `2=Warning`, `3=Critical`) |
| `119..120` | `1 B` | `incident_triggered` (`0=false`, `1=true`) |
| `120..123` | `3 B` | Reserved zero bytes (`[0, 0, 0]`) |

4. **Soroban `journal_digest` Linkage:** Because the guest calls `env::commit_slice(&canonical_bytes)`, `receipt.journal.bytes` is identically these 123 bytes, and `SHA-256(&receipt.journal.bytes) == journal.journal_digest()`. This exact 32-byte digest is passed as `journal` to `RiscZeroGroth16Verifier::verify(seal, image_id, journal)`.

---

## 3. Host Runner & Groth16 Conversion Workflow (`prover/host`)

When executed on the dedicated remote Linux `x86_64` AVX2+ prover (in Phase 2B, after explicit user approval):

```bash
cd prover
# Ensure dev mode is explicitly unset/disabled:
unset RISC0_DEV_MODE

# Build guest ELF (via risc0-build 3.0.8 + rzup risc0 toolchain) and run real Groth16 proving:
cargo run --release -p airtrace-host -- fixtures/sample_pm25_incident.json proof-bundle.json
```

`airtrace-host` enforces five fail-closed checks before writing `proof-bundle.json`:
1. Refuses to execute if `RISC0_DEV_MODE` is set to any truthy value.
2. Pre-validates input via `airtrace_core::evaluate_dataset(&input)`.
3. Generates a real Groth16 receipt via `ProverOpts::groth16()` (`risczero/risc0-groth16-prover:v2026-12-01.1` on CPU or `risc0-groth16 0.3.0` on CUDA) and verifies it via `receipt.verify(AIRTRACE_PM25_GUEST_ID)`.
4. Encodes the 260-byte seal via `risc0_ethereum_contracts::encode_seal(&receipt)` (`3.2.0`) and asserts `seal.len() == 260` AND `seal[0..4] == 0x2f34b762`.
5. Decodes `receipt.journal.bytes` back into `IncidentJournal` and confirms bit-exact agreement with `expected_journal` and `expected_journal.journal_digest()`.

---

## 4. Explicit Cryptographic Trust Boundary

> [!IMPORTANT]
> **What the Proof Proves vs. What It Does NOT Prove:**
> - **PROVEN:** Given an input dataset matching `dataset_commitment` and a policy matching `policy_commitment`, the compiled guest program (`AIRTRACE_PM25_GUEST_ID`) validated every structural/range constraint and deterministically computed the exact summary, exceedances, and severity committed in `IncidentJournal`.
> - **NOT PROVEN:** The cryptographic proof does **NOT** establish that the physical air-quality sensor hardware measured accurate PM2.5 concentrations in the real world or that raw telemetry was untampered prior to commitment. Physical/source authenticity requires authenticated sensor/agency signatures (e.g., Ed25519/ECDSA verification inside a future guest version).
