# AIRTRACE RESPONSE — Phase 2A Build & Test Results

**Date:** 2026-12-24  
**Branch:** `phase-2a/verifier-and-proof-pipeline`  
**Workstation Toolchain:** `rustc 1.100.1 (20ddd0171 2026-11-25)` · `cargo 1.100.1` · `stellar 30.1.0` (`stellar-xdr 30.0.0`) · `wasm32v1-none` · `x86_64-pc-windows-gnu`

---

## 1. Executive Test Summary

- **Soroban Wasm Contract Builds (`wasm32v1-none`, `soroban-sdk 30.1.0`):** **5 / 5 PASSED** (`groth16-verifier`, `risc0-router`, `emergency-stop`, `timelock`, `mock-verifier`).
- **Verifier Workspace Unit Tests:** **77 PASSED, 0 FAILED, 1 INTENTIONALLY IGNORED** (`test_verify_real_risc0_3_2_0_groth16_receipt` — Phase 2B remote prover gate).
- **Environmental Core (`airtrace-core`) Unit Tests & Clippy:** **7 PASSED, 0 FAILED**, `cargo clippy --all-targets -- -D warnings` **PASSED (0 warnings)**.
- **Total Active Automated Tests Passing in Phase 2A:** **84 / 84 PASSED (0 failed)**.
- **Blocked Locally (Documented Honestly, Zero Fabrication):**
  - `prover/methods/guest` (`riscv32im-risc0-zkvm-elf`): Blocked locally by missing `rzup` `+risc0` guest toolchain (`E0463: can't find crate for core`).
  - `prover/host` (`airtrace-host`): Blocked locally by missing native C compiler (`gcc.exe` required by transitive `ring v0.17.14`).
  - Positive real `3.2.0` Groth16 proof generation & verification: Deferred to Phase 2B on the remote Linux `x86_64` AVX2+ prover.

---

## 2. Soroban Verifier Build & Incremental Rebuild Verification (`verifier/`)

### 2.1 Clean Per-Contract Wasm Builds (`stellar contract build --package <pkg>`)

| Package | Command | Exit Code | Optimized Wasm Size | Wasm SHA-256 | Derived Params / Notes |
| :--- | :--- | :---: | ---: | :--- | :--- |
| `groth16-verifier` | `stellar contract build --package groth16-verifier` | `0` | `10,872 B` | `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f` | `SELECTOR: 2f34b762`, `VERSION: 3.2.0`, 0 deprecation warnings |
| `risc0-router` | `stellar contract build --package risc0-router` | `0` | `13,934 B` | `859018e5f711ee8fe5fa0bc278850b05a265c0084e61025ca30ee58fe2f57a5a` | 12 exported functions |
| `emergency-stop` | `stellar contract build --package emergency-stop` | `0` | `12,224 B` | `e0c7630c18900dba6cf69b95348a746317a15a22fb024fe24c1b208a9fe16bc1` | 13 exported functions |
| `timelock` | `stellar contract build --package timelock` | `0` | `39,336 B` | `a6d2f5c524c04223279cedb7bb0473fd7b242585e31f9ebfef7aa15a73a7c3ca` | 30 exported functions; all 7 OZ `bb10b0a5` errors resolved |
| `mock-verifier` | `stellar contract build --package mock-verifier` | `0` | `6,493 B` | `89b67ad1af8723610ea7d5b75931e8168acbaf0dd7873eeab9bffb3ab2316d4b` | 6 exported functions (dev-only; forbidden on Mainnet) |

### 2.2 `cargo:rerun-if-changed=parameters.json` Incremental Rebuild Test
- **Procedure:** Updated `LastWriteTime` of `verifier/contracts/groth16-verifier/parameters.json` without touching `build.rs`, then ran `stellar contract build --package groth16-verifier`.
- **Verified Output:** `build.rs` re-executed automatically, re-derived `SELECTOR: 2f34b762` / `VERSION: 3.2.0`, and exited `0` with identical deterministic Wasm hash `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f`.

---

## 3. Verifier Unit Test Results (`verifier/`)

*Platform Note:* On `x86_64-pc-windows-gnu`, OpenZeppelin crates (`stellar-access`, `stellar-governance`, `stellar-contract-utils`) declare `crate-type = ["cdylib", "rlib"]`, causing MinGW `ld` to hit Windows PE's 65,535 DLL export ordinal limit (`84007`) during `cargo test`. Passing `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols"` during native Windows test runs resolves this cleanly (not needed on Linux ELF / WSL2).

| Crate | Command | Passed | Failed | Ignored | Duration | Coverage Highlights |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`build-utils`** | `cargo test -p build-utils` | **3** | 0 | 0 | `0.00s` | `tagged_struct`, `tagged_iter`, `tagged_iter_empty` |
| **`groth16-verifier`** | `cargo test -p groth16-verifier -- --nocapture` | **6** | 0 | 1 | `0.35s` | Derived `3.2.0` selector (`0x2f34b762`), rejects vulnerable `3.0.0` (`0x73c457ba`) & `3.1.0` (`0x8b38038c`, `0xe71e6620`), rejects malformed seals, rejects invalid `3.2.0` proof & tampered journal (`InvalidProof`), claim digest sensitivity + Protocol 30 budget benchmark |
| **`mock-verifier`** | `cargo test -p mock-verifier` | **4** | 0 | 0 | `0.06s` | Mock seal parsing & negative selector/proof checks (dev-only) |
| **`risc0-router`** | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p risc0-router` | **25** | 0 | 0 | `0.59s` | Owner auth, selector routing, multi-verifier routing, permanent selector tombstoning, malformed/unknown selector rejection |
| **`timelock`** | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p timelock` | **31** | 0 | 0 | `1.33s` | Role RBAC, ledger-based min-delay enforcement, predecessor chains, batch ops, self-admin `__check_auth`, `get_operation_ledger`, and **new multi-context `__check_auth` rejection test** |
| **`emergency-stop`** | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p emergency-stop` | **8** | 0 | 0 | `0.17s` | Guardian `estop`, proof-of-exploit `estop_with_receipt`, permanent unpause denial, paused verification rejection |

### Protocol 30 (`soroban-env-host 30.0.1`) Measured Resource Usage (`groth16-verifier`)
| Benchmark | CPU Instructions Used | % of 400M Limit | Memory Bytes Used | % of 40 MiB Limit |
| :--- | ---: | ---: | ---: | ---: |
| `verify()` (full BN254 `3.2.0` pairing check) | `32,262,542` | `8.07%` | `216,051 B` | `0.52%` |
| `ReceiptClaim::digest()` | `81,213` | `0.02%` | `14,887 B` | `0.04%` |

---

## 4. Environmental Computation & Proof Pipeline Tests (`prover/`)

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| **`airtrace-core` Unit Tests** | `cargo test -p airtrace-core -- --nocapture` | `0` | **7 passed, 0 failed** (`0.01s`): valid input & determinism, documented JSON fixture (`sample_pm25_incident.json`), invalid inputs, threshold boundaries (Advisory/Warning/Critical & `min_exceedance_count`), dataset modification, policy-version modification (v1 → v2), tampered canonical journal |
| **`airtrace-core` Clippy** | `cargo clippy -p airtrace-core --all-targets -- -D warnings` | `0` | **PASSED (0 warnings)** |
| **`prover/Cargo.lock` Resolution** | `cargo test -p airtrace-core` (workspace lock) | `0` | **531 packages locked** (`risc0-zkvm 3.2.0`, `risc0-groth16 3.0.7`, `risc0-build 3.0.8`, `risc0-ethereum-contracts 3.2.0`, `4.2.0` circuits) |
| **`prover/methods/guest/Cargo.lock`** | `cargo generate-lockfile` | `0` | **160 packages locked** (`risc0-zkvm 3.2.0`, `airtrace-core 0.1.0`) |
| **`prover/methods/guest` RISC-V Check** | `cargo check --target riscv32im-risc0-zkvm-elf` | `101` | **BLOCKED LOCALLY:** `error[E0463]: can't find crate for core` (`rzup` `+risc0` toolchain not installed on native Windows) |
| **`prover/host` Host Check** | `RISC0_SKIP_BUILD=1 cargo check -p airtrace-host --tests` | `101` | **BLOCKED LOCALLY:** `ring v0.17.14` build script failed (`cc-rs: failed to find tool "gcc.exe"` — no native C compiler on Windows) |

---

## 5. Requirement Coverage Matrix (Phase 2A Test Requirements)

| Required Test Category | Implementing Test(s) | Status |
| :--- | :--- | :--- |
| Valid environmental input | `airtrace_core::tests::test_valid_environmental_input_and_determinism`, `test_documented_fixture_file_parses_and_evaluates` | **PASSED** |
| Invalid input | `airtrace_core::tests::test_invalid_inputs_rejected` | **PASSED** |
| Threshold boundary conditions | `airtrace_core::tests::test_threshold_boundary_conditions` | **PASSED** |
| Dataset modification | `airtrace_core::tests::test_dataset_modification_changes_commitment_and_journal_digest` | **PASSED** |
| Policy-version modification | `airtrace_core::tests::test_policy_version_modification_changes_commitment_severity_and_digest` | **PASSED** |
| Incorrect proof or journal | `groth16_verifier::test::test_rejects_invalid_v3_2_0_proof_and_tampered_journal`, `test_receipt_claim_digest_sensitivity_and_benchmark`, `airtrace_core::tests::test_tampered_canonical_journal_rejected_or_changes_digest` | **PASSED** |
| Rejection of vulnerable old selector | `groth16_verifier::test::test_rejects_vulnerable_v3_0_0_selector` (`0x73c457ba`), `test_rejects_vulnerable_v3_1_0_selectors` (`0x8b38038c`, `0xe71e6620`) | **PASSED** |
| Real `3.2.0` Groth16 proof verification | `groth16_verifier::test::test_verify_real_risc0_3_2_0_groth16_receipt` | **DEFERRED TO PHASE 2B** (remote prover) |
