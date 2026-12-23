# AIRTRACE RESPONSE — Phase 1 Report: Secure Toolchain Initialization & Verifier Compatibility

**Date:** 2026-12-23  
**Workspace:** `C:\Projects\AIRTRACE-RESPONSE`  
**Phase Status:** **COMPLETE (with 1 user-approval gate pending for elevated WSL2 + reboot)**

---

## 1. Repository Initialization Results

Git repository initialized cleanly on branch `main` (verified existing Git identity `Mioha-guru <Mioha-guru@users.noreply.github.com>`). All required baseline files were created while preserving [PHASE_0_AUDIT.md](PHASE_0_AUDIT.md) completely untouched:

| File | Purpose | Status |
| :--- | :--- | :--- |
| `.gitignore` | Excludes secrets, keys, `.env*`, `.stellar/`, `target/`, `*.wasm`, RISC Zero proving artifacts (`*.elf`, `*.zkey`, `*.receipt`, `*.seal`, `proof.txt`), raw datasets, `node_modules/`, and local DB files | **Created & Verified** |
| `AGENTS.md` | Mandatory security & engineering rules (RISC Zero `3.2.0` pin, selector derivation rule, zero mock proofs, Protocol 30 target, remote proving mandate, secret hygiene) | **Created & Verified** |
| `README.md` | Project overview, stack table, documentation index, security notice, and upstream licenses/attribution | **Created & Verified** |
| `docs/PROJECT_SPEC.md` | Functional requirements, deterministic compute spec, non-goals, input trust boundaries, phased delivery plan | **Created & Verified** |
| `docs/ARCHITECTURE.md` | End-to-end architecture diagram, cryptographic verification pipeline, security boundaries, on-chain vs off-chain storage lifecycle | **Created & Verified** |
| `docs/PHASE_0_AUDIT.md` | Preserved intact from Phase 0 (`45,037` bytes) | **Preserved** |
| `docs/PROOF_COMPATIBILITY.md` | RISC Zero `3.2.0` advisories, dual-provenance parameters, empirical `build.rs` derivation (`2f34b762`), and Protocol 30 build/benchmark results | **Created & Verified** |
| `docs/REMOTE_PROVER_PLAN.md` | Remote Linux `x86_64` AVX2+ prover hardware spec, cloud provider pricing comparison, security hardening, and provisioning runbook | **Created & Verified** |
| `docs/PHASE_1_REPORT.md` | This Phase 1 summary report | **Created & Verified** |

No secrets, private keys, or test credentials were generated or committed.

---

## 2. Installed Tool Versions (Verified Local Workstation)

All non-admin, user-space developer tools below were installed and verified via official `--version` commands on `2026-12-23`:

| Tool | Status | Verified Version / Details | Install Path |
| :--- | :--- | :--- | :--- |
| **`rustup`** | **Installed & Verified** | `rustup 1.29.4 (373310ae7 2026-12-15)` (default host: `x86_64-pc-windows-gnu`, minimal profile) | `%USERPROFILE%\.cargo\bin\rustup.exe` |
| **`rustc`** | **Installed & Verified** | `rustc 1.100.1 (20ddd0171 2026-11-25)` (with `rustfmt` & `clippy`) | `%USERPROFILE%\.cargo\bin\rustc.exe` |
| **`cargo`** | **Installed & Verified** | `cargo 1.100.1 (3acc79c0c 2026-11-05)` | `%USERPROFILE%\.cargo\bin\cargo.exe` |
| **Rust Targets** | **Installed & Verified** | `wasm32v1-none`, `x86_64-pc-windows-gnu` | Managed by `rustup` |
| **`stellar-cli`** | **Installed & Verified** | `stellar 30.1.0 (91ab0ef30cfe5c01264433970f496d54fac70b7a)` / `stellar-xdr 30.0.0` (archive SHA-256: `A0693B01F566231E2B223F7FA421A40C0A54F1C9414D17A5DBCAA0A8A57FC218`) | `%USERPROFILE%\.cargo\bin\stellar.exe` |
| **Git** | **Installed & Verified** *(pre-existing)* | `git version 2.47.1.windows.1` | Bundled (`antigravity\bin`) |
| **Node.js** | **Installed & Verified** *(pre-existing)* | `v20.18.1` | Bundled (`antigravity\bin`) |
| **npm** | **Installed & Verified** *(pre-existing)* | `10.8.2` | Bundled (`antigravity\bin`) |

*Note on Native Windows GNU Toolchain Choice:* Because this workstation had no MSVC Build Tools installed and runs non-elevated (`IsAdmin: False`), installing Rust `stable-x86_64-pc-windows-gnu` (self-contained MinGW-w64 linker) + `wasm32v1-none` + official prebuilt `stellar-cli 30.1.0` enabled immediate zero-admin compilation and testing of Soroban Wasm contracts without installing multi-gigabyte Visual Studio Build Tools or Docker Desktop.

---

## 3. Missing Dependencies & Approval Gates

| Dependency | Status | Reason / Action Required |
| :--- | :--- | :--- |
| **WSL2 + Ubuntu 24.04** | **Missing (Approval Gate)** | Current shell is non-admin (`IsAdmin: False`) and WSL2 is not yet enabled. Running `wsl --install -d Ubuntu-24.04` requires **Administrator elevation AND a Windows system reboot**. Not executed automatically per Phase 1 rules. Strongly recommended for Phase 2 so `rzup`/`cargo-risczero 3.2.0`, `scripts/manage.sh`, Python 3.12, and Linux ELF `cargo test --workspace` work natively without Windows PE DLL export limits or `#` in `C:\Users\DEV-GURU#`. |
| **Python 3.11+** | **Missing** | `winget` download timed out on slow connection and was cancelled to avoid starving Rust/Stellar CLI downloads. Included automatically inside WSL2 Ubuntu 24.04 (`python3` 3.12), or installable natively via `winget install --id Python.Python.3.12 --scope user`. |
| **RISC Zero CLI (`rzup 0.6.1`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`)** | **Missing (WSL2 / Remote Prover)** | Linux/WSL2-first toolchain. Install inside WSL2 (for guest development) and on the remote Linux `x86_64` AVX2+ prover (for Groth16 proving). |
| **PostgreSQL** | **Missing (Phase 3)** | Not needed until backend metadata service begins (can use local WSL2 Postgres or managed Postgres). |
| **Docker Desktop (Local)** | **Intentionally Skipped** | Not required on the 7.88 GB / non-AVX2 local workstation; Docker Engine will run natively on the remote Linux `x86_64` AVX2+ prover. |

---

## 4. RISC Zero 3.2.0 Security Findings (Summary)

Full details in [PROOF_COMPATIBILITY.md](PROOF_COMPATIBILITY.md).

- **Verified Pin Set:** `risc0-zkvm 3.2.0`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`, `rzup 0.6.1`, `risc0-groth16` crate `3.0.7` / `rzup` CUDA component `0.3.0`, `risc0-build 3.0.8`, `risc0-ethereum-contracts 3.2.0`, Groth16 trusted setup `2026-12-01.1` (`risczero/risc0-groth16-prover:v2026-12-01.1`).
- **Critical Advisories Verified:**
  - `GHSA-g6qg-9j8p-7j87` & `GHSA-mm6c-35cm-g4x2` (`2026-11-11`): Proof forgery via non-canonical IOP limb rebinding in `<= 3.0.x` (`0x73c457ba` permanently emergency-stopped on Ethereum Mainnet).
  - `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg` (`2026-12-15`): Three independent circuit under-constraints (`rv32im` paging mode/index aliasing, recursion micro-op unconstrained write addresses, `stark_verify.circom` missing Baby Bear range checks) enabling arbitrary receipt forgery in all versions `<= 3.1.0`.
- **Ethereum vs Stellar Separation:** RISC Zero's `3.2.0` Ethereum deployments do not automatically protect or deploy anything on Stellar; `NethermindEth/stellar-risc0-verifier` has no live deployment listed in `deployment.toml` and still ships vulnerable `3.0.0` parameters (`0x73c457ba`).

---

## 5. Stellar Verifier Compatibility & Required Parameter Updates

Full technical breakdown in [PROOF_COMPATIBILITY.md](PROOF_COMPATIBILITY.md).

1. **Cryptographic Logic Parity Confirmed:** `NethermindEth/stellar-risc0-verifier`'s 260-byte seal layout, `Output::digest()`, `ReceiptClaim::digest()`, 5-input BN254 public signal ordering, pairing equation, and tagged-struct selector derivation match `risc0/risc0-ethereum@v3.2.0` line-for-line.
2. **Required `parameters.json` Update:** Replace `version` (`"3.2.0"`), `control_root` (`361e9e5b...`), `bn254_control_id` (`06973601...`, Solidity byte order = byte-reversed `BN254_IDENTITY_CONTROL_ID` from `risc0@v3.2.0`), and the 10-point `2026-12-01.1` Groth16 verification key (`alpha`, `beta`, `gamma`, `delta`, `IC[0..5]`).
3. **Required Upstream Code Adaptations for Protocol 30 (`soroban-sdk 30.1.0`):**
   - Bump `soroban-sdk = "30.1.0"` (also fixes `ethnum 1.5.2` `E0512` build failure on `rustc 1.100.1`).
   - Add `println!("cargo:rerun-if-changed=parameters.json");` to `contracts/groth16-verifier/build.rs` (prevents stale `3.0.0` parameter caching).
   - Replace deprecated `soroban_sdk::crypto::bn254::Fr` with `Bn254Fr`.
   - Adapt `contracts/timelock/src/lib.rs` to OpenZeppelin `stellar-governance` `bb10b0a5` / `0.9` breaking API changes (`DONE_TIMESTAMP`, `get_timestamp`, `Operation.auth_entries`, `TimelockStorageKey::Timestamp`) — or keep Testnet router owned by deployer during Phase 2 PoC and update `timelock` before Mainnet governance setup.

---

## 6. Empirical Build and Test Results (Isolated Scratch Clone)

All compilations and tests ran in an isolated scratch copy (`.../scratch/stellar-risc0-verifier`) without touching `C:\Projects\AIRTRACE-RESPONSE` and without deploying anything.

| Experiment | Target / Config | Command | Verified Result | Key Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **A — Unmodified Upstream Baseline** | `e8ff6ea2`, `soroban-sdk 25.3.0`, `rustc 1.100.1` | `stellar contract build` & `cargo test -p groth16-verifier` | **FAILED** (`exit 101`) | `ethnum v1.5.2` `error[E0512]` (`mem::transmute(())` to 8-bit `TryFromIntError`) |
| **B1 — `groth16-verifier` on SDK `30.1.0`** | `soroban-sdk 30.1.0`, `stellar-cli 30.1.0` | `stellar contract build --package groth16-verifier` | **PASSED** (`exit 0`) | `groth16_verifier.wasm` = `10,872 B` optimized |
| **B2 — Workspace Contracts on SDK `30.1.0` + OZ `bb10b0a5`** | `risc0-router`, `emergency-stop`, `mock-verifier`, `timelock` | `stellar contract build` / `--package emergency-stop` | **4/5 PASSED, `timelock` FAILED** | `risc0_router.wasm` (`13,934 B`), `emergency_stop.wasm` (`12,224 B`), `mock_verifier.wasm` (`6,493 B`) built cleanly; `timelock` hit 7 OZ API errors (`E0432`, `E0063`, `E0599`) |
| **B3 — Protocol 30 BN254 Unit Tests & Benchmarks** | `soroban-env-host 30.0.1` (upstream proof vector) | `cargo test -p groth16-verifier -- --nocapture` | **4/4 PASSED** (`0.39s`) | `verify()`: **`32,262,542` CPU** (8.07% of 400M), **`216,051 B` RAM** (0.52% of 40 MiB); `verify_integrity()`: `32,212,699` CPU; `ReceiptClaim::digest()`: `81,213` CPU |
| **B4 — Windows GNU Workspace Test Link** | `x86_64-pc-windows-gnu` | `cargo test --workspace` | **FAILED (Platform Linker Limit)** | Windows PE DLL 65,535 export limit (`ld: error: export ordinal too large: 83895` on `stellar-contract-utils.dll`); confirms WSL2 Linux ELF is strongly preferable for full workspace host tests |
| **C2 — RISC Zero `3.2.0` Selector Derivation** | `parameters.json` updated from `risc0@v3.2.0` + `risc0-ethereum@v3.2.0` | `stellar contract build --package groth16-verifier` | **PASSED** (`exit 0`, `18.93s`) | `build.rs` derived **`SELECTOR: 2f34b762`** (exact match to official `3.2.0` selector!), `groth16_verifier.wasm` = `10,872 B`, SHA-256 `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f` |
| **C3 — `build-utils` Crypto Tests** | Host `x86_64-pc-windows-gnu` | `cargo test -p build-utils` | **3/3 PASSED** (`0.00s`) | Tagged struct & cons-list hash tests pass |
| **C4 — Vulnerable `3.0.0` Seal Rejection** | `3.2.0` verifier vs old `0x73c457ba` `TEST_SEAL` | `cargo test -p groth16-verifier` | **REJECTED AS EXPECTED** | All 3 proof tests failed with `HostError: Error(Contract, #3)` (`VerifierError::InvalidSelector`) |

---

## 7. Remote Proving Infrastructure Summary

Full specification, provider matrix, hardening checklist, and provisioning commands are documented in [REMOTE_PROVER_PLAN.md](REMOTE_PROVER_PLAN.md).

- **Minimum / Recommended Spec:** Ubuntu 24.04 LTS `x86_64`, verified `avx2` CPU flag, **16 GB RAM minimum / 32 GB RAM recommended**, ≥ 80 GB NVMe SSD, native Docker Engine CE, zero Stellar signing keys on host.
- **Top Cost-Efficient Pick (Not Provisioned):** **Hetzner Cloud CCX33** (8 dedicated AMD EPYC vCPU, 32 GB RAM, 240 GB NVMe, AVX2, ~`€0.189/hr` hourly billing, destroy immediately after proving sessions → ~`€2–€4` total for hackathon testing). Alternative hyperscaler option: **AWS EC2 `m7i.2xlarge`** (~`$0.40/hr`, per-second billing, AVX2 + AVX-512 guaranteed).
- **Zero Cost Incurred:** No accounts were created and no servers were provisioned during Phase 1.

---

## 8. Verified Facts vs. Assumptions & Unresolved Questions

| Category | Item |
| :--- | :--- |
| **VERIFIED FACTS** | Local hardware (`i5-3210M`, 7.88 GB RAM, `AVX2=False`), live Stellar Testnet/Mainnet Protocol 30, all 5 RISC Zero GHSA advisories, dual-provenance `3.2.0` parameters, `rustc 1.100.1` + `stellar-cli 30.1.0` installed, `ethnum 1.5.2` failure on SDK 25.3.0, clean SDK 30.1.0 Wasm builds for 4/5 contracts, `timelock` 7 breaking OZ errors, Protocol 30 `verify()` cost `32.26M` CPU / `216 KB` RAM, and `build.rs` independently deriving `SELECTOR: 2f34b762`. |
| **ASSUMPTIONS** | (1) Cross-contract overhead (`IncidentContract → Router → EmergencyStop → Groth16Verifier`) will fit comfortably inside the remaining ~367.7M CPU instruction budget; (2) Hetzner CCX33 / AWS `m7i.2xlarge` will complete a minimal `risc0-zkvm 3.2.0` Groth16 proof cleanly within 32 GB RAM without OOM. |
| **UNRESOLVED QUESTIONS (Phase 2 Gates)** | (1) End-to-end verification of a **real `risc0-zkvm 3.2.0` Groth16 receipt** (`0x2f34b762`) through `groth16_verifier.wasm` both locally (`cargo test`) and on live **Stellar Protocol 30 Testnet** remains **UNVERIFIED**; (2) Whether to adapt `contracts/timelock` to OpenZeppelin `bb10b0a5` immediately in Phase 2 or defer `timelock` governance adaptation until pre-Mainnet hardening; (3) Whether the user approves enabling WSL2 + reboot locally and provisioning an ephemeral remote prover VM for Phase 2. |

---

## 9. Security Risks & Guardrails

1. **Unaudited Upstream Verifier:** `NethermindEth/stellar-risc0-verifier` is unaudited — acceptable for Testnet PoC, **blocked for Mainnet until audited**.
2. **Stale `parameters.json` Build Hazard:** Always add `cargo:rerun-if-changed=parameters.json` to `build.rs` so Cargo never silently links stale `3.0.0` constants.
3. **Zero Vulnerable Selectors:** Never register `0x73c457ba` (`3.0.0`), `0x8b38038c` / `0xe71e6620` (`3.1.0`), or mock selectors on any production router.
4. **Key Isolation:** Never put Stellar secret keys on the remote proving VM; enforce `image_id` pinning and replay protection in the Phase 3 AIRTRACE Incident Registry contract.

---

## 10. Recommended Next Implementation Step (Phase 2 — Awaiting Explicit Approval)

1. **User Approval #1 (Optional Local Ergonomics):** Approve running `wsl --install -d Ubuntu-24.04` in an elevated PowerShell window + rebooting Windows so `rzup` (`3.2.0`), Python 3.12, and Linux ELF workspace tests work locally.
2. **User Approval #2 (Remote Proving Gate):** Approve provisioning an ephemeral remote Linux `x86_64` AVX2+ prover (e.g., Hetzner CCX33 or AWS `m7i.2xlarge`) per [REMOTE_PROVER_PLAN.md](REMOTE_PROVER_PLAN.md) — OR specify an existing remote Linux `x86_64` AVX2+ machine you already have access to.
3. **Phase 2 Execution Scope (Only After Approval):**
   - Vendor/fork `stellar-risc0-verifier` into this repo with Apache-2.0 attribution, `soroban-sdk 30.1.0`, `parameters.json` `3.2.0` (`2f34b762`), `cargo:rerun-if-changed=parameters.json`, and `Bn254Fr`.
   - Build a minimal deterministic Rust guest (`risc0-zkvm 3.2.0`, `risc0-build 3.0.8`) and generate **one real `3.2.0` Groth16 proof** (`seal` starting with `0x2f34b762`) on the remote prover.
   - Verify that real `3.2.0` proof locally (`cargo test -p groth16-verifier`) and submit **one real verification transaction on Stellar Protocol 30 Testnet**.
