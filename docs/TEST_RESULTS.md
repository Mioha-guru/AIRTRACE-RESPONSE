# AIRTRACE RESPONSE — Phase 2A Build & Test Results

**Date:** 2026-12-24  
**Branch:** `phase-2a/verifier-and-proof-pipeline`  
**Workstation:** Windows 10 Pro (`10.0.19045`), Intel Core i5-3210M (`AVX2 = False`), 7.88 GB RAM  
**Toolchain Verified:** `rustc 1.100.1 (20ddd0171 2026-11-25)`, `cargo 1.100.1`, `rustup 1.29.4`, `stellar 30.1.0 (91ab0ef3...)`, targets `wasm32v1-none` & `x86_64-pc-windows-gnu`

Every output below was directly executed and observed. No results were fabricated or inferred.

---

## 1. Adapted Stellar Verifier Wasm Builds (`verifier/`)

All **5 Soroban contracts** compiled cleanly to `wasm32v1-none` using `stellar-cli 30.1.0` and `soroban-sdk 30.1.0`:

| Command | Exit Code | Optimized Wasm Size | Unoptimized Size | Wasm SHA-256 | Exported Functions |
| :--- | :---: | ---: | ---: | :--- | ---: |
| `stellar contract build --package groth16-verifier` | **`0`** | **`10,872 B`** | `11,773 B` | `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f` | `5` |
| `stellar contract build --package risc0-router` | **`0`** | **`13,934 B`** | `15,141 B` | `859018e5f711ee8fe5fa0bc278850b05a265c0084e61025ca30ee58fe2f57a5a` | `12` |
| `stellar contract build --package emergency-stop` | **`0`** | **`12,224 B`** | `13,304 B` | `e0c7630c18900dba6cf69b95348a746317a15a22fb024fe24c1b208a9fe16bc1` | `13` |
| `stellar contract build --package timelock` | **`0`** | **`39,336 B`** | `42,935 B` | `a6d2f5c524c04223279cedb7bb0473fd7b242585e31f9ebfef7aa15a73a7c3ca` | `30` |
| `stellar contract build --package mock-verifier` *(test-only)* | **`0`** | **`6,493 B`** | `7,111 B` | `89b67ad1af8723610ea7d5b75931e8168acbaf0dd7873eeab9bffb3ab2316d4b` | `6` |

### Clean & Incremental `parameters.json` Rebuild Verification (`cargo:rerun-if-changed=parameters.json`)
- **Clean build** of `groth16-verifier`: `build.rs` executed and emitted `SELECTOR: 2f34b762`, `VERSION: 3.2.0`, `CONTROL_ROOT: 361e9e5b...`, `BN254_CONTROL_ID: 06973601...`.
- **Incremental build** after updating only `contracts/groth16-verifier/parameters.json`'s modification time (`LastWriteTime`) without modifying `build.rs`:
  - `cargo` detected the `parameters.json` change via `cargo:rerun-if-changed=parameters.json`, re-executed `build.rs`, re-emitted `SELECTOR: 2f34b762`, exited `0`, and produced the exact same deterministic Wasm hash (`b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f`).
- **Observed CLI Quirks:** When running `stellar contract build` (without `--package`) over an already-populated `target/wasm32v1-none/release/` directory on Windows, `stellar-cli 30.1.0` once returned `error: copying wasm file: The system cannot find the file specified. (os error 2)`. Invoking `stellar contract build --package <name>` for each of the 5 contracts succeeded with `exit 0` every time.

---

## 2. Unit Test Results — Verifier Workspace (`verifier/`)

**Summary:** **77 passed, 0 failed, 1 intentionally ignored** (Phase 2B real remote Groth16 proof gate).

| Crate | Command | Passed | Failed | Ignored | Duration | Notes |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `build-utils` | `cargo test -p build-utils` | **3** | 0 | 0 *(3 doc-tests ignored)* | `0.00s` | Tagged struct & cons-list hashing verified |
| `groth16-verifier` | `cargo test -p groth16-verifier -- --nocapture` | **6** | 0 | **1** | `0.35s` | Derived `0x2f34b762` + `3.2.0`; rejected `0x73c457ba` (`3.0.0`), `0x8b38038c`/`0xe71e6620` (`3.1.0`), malformed seals, forged `3.2.0` proof & tampered journal; `ReceiptClaim::digest()` sensitivity verified. Ignored test = Phase 2B real `3.2.0` Groth16 receipt gate. |
| `mock-verifier` | `cargo test -p mock-verifier` | **4** | 0 | 0 | `0.06s` | Test-only contract unit tests |
| `timelock` | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p timelock` | **31** | 0 | 0 | `2.11s` | All 30 adapted ledger-delay governance tests + 1 new single-context `__check_auth` hardening test pass! |
| `risc0-router` | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p risc0-router` | **25** | 0 | 0 | `0.38s` | Routing, tombstoning, ownership, error propagation all pass |
| `emergency-stop` | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p emergency-stop` | **8** | 0 | 0 | `0.10s` | Guardian pause, proof-of-exploit `estop_with_receipt`, permanent unpause block all pass |

### Windows MinGW Linker Note for OpenZeppelin-Dependent Host Tests
On `x86_64-pc-windows-gnu`, OpenZeppelin `stellar-access` / `stellar-governance` / `stellar-contract-utils` declare `crate-type = ["cdylib", "rlib"]`. Without `-Wl,--exclude-all-symbols`, MinGW `ld` attempts to export > 83,000 symbols into a Windows PE `.dll`, exceeding the PE format's 16-bit 65,535 export ordinal limit (`ld: error: export ordinal too large: 84007`). Setting `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols"` during native Windows `cargo test` resolves this cleanly; Linux ELF (WSL2 / CI) is unaffected.

### Measured Protocol 30 Host Resource Benchmarks (`soroban-env-host 30.0.1`)
Observed directly from `cargo test -p groth16-verifier -- --nocapture`:

| Operation | CPU Instructions | % of 400M Limit | Memory Bytes | % of 40 MiB Limit |
| :--- | ---: | ---: | ---: | ---: |
| `verify()` *(full `3.2.0` BN254 pairing check + G1/G2 on-curve + G2 subgroup check)* | **`32,262,542`** | **8.07%** | **`216,051 B`** | **0.52%** |
| `ReceiptClaim::digest()` | **`81,213`** | **0.02%** | **`14,887 B`** | **0.04%** |

---

## 3. Unit Test & Compilation Results — Proof Pipeline (`prover/`)

| Crate / Check | Command | Result | Exact Details |
| :--- | :--- | :--- | :--- |
| **`airtrace-core` unit tests** | `cargo test -p airtrace-core -- --nocapture` | **PASS (`7/7`, `0.01s`)** | Valid input & determinism, documented fixture JSON evaluation, invalid inputs rejected, exact threshold boundary conditions (`Advisory`/`Warning`/`Critical` & `min_exceedance_count`), dataset modification sensitivity, policy-version (`v1 -> v2`) modification sensitivity, tampered canonical journal rejection. |
| **`airtrace-core` Clippy** | `cargo clippy -p airtrace-core --all-targets -- -D warnings` | **PASS (`exit 0`)** | Zero warnings with `#![no_std]` and `#![forbid(unsafe_code)]`. |
| **`prover/Cargo.lock` dependency resolution** | `cargo test -p airtrace-core` | **PASS (531 packages locked)** | Locked `risc0-zkvm = 3.2.0`, `risc0-groth16 = 3.0.7`, `risc0-build = 3.0.8`, `risc0-ethereum-contracts = 3.2.0`, `risc0-circuit-{rv32im,recursion,keccak} = 4.2.0`. |
| **`prover/methods/guest/Cargo.lock` resolution** | `cargo generate-lockfile` (in `prover/methods/guest`) | **PASS (160 packages locked)** | Locked `risc0-zkvm = 3.2.0`, `risc0-groth16 = 3.0.7`, `risc0-circuit-{rv32im,recursion,keccak} = 4.2.0`, `airtrace-core = 0.1.0`. |
| **`airtrace-pm25-guest` local check (Windows native, no `rzup`)** | `cargo check` (in `prover/methods/guest`, host target `x86_64-pc-windows-gnu`) | **BLOCKED LOCALLY (`exit 101`)** | All guest code and `risc0-zkvm 3.2.0` + `airtrace-core` dependencies type-checked; failed **only** on target-specific `no_std` items (`no global memory allocator`, `#[panic_handler] required`, `unwinding panics not supported`), which `risc0-zkvm::guest` supplies exclusively when targeting `riscv32im-risc0-zkvm-elf` via `rzup` (`risc0` rustup toolchain on Linux/WSL2). |
| **`airtrace-host` local check (Windows native, no C compiler)** | `RISC0_SKIP_BUILD=1 cargo check -p airtrace-host --tests` | **BLOCKED LOCALLY (`exit 101`)** | Failed compiling transitive C-crypto dependency `ring v0.17.14` (required by `risc0-ethereum-contracts 3.2.0` / `alloy`): `ToolNotFound: failed to find tool "gcc.exe"`. Resolved automatically on Ubuntu 24.04 Linux (`build-essential` includes `gcc`) on WSL2 or the remote prover. |

---

## 4. Requirement-to-Test Coverage Matrix

| Phase 2A Test Requirement | Verified Test Name | Location | Result |
| :--- | :--- | :--- | :--- |
| Valid environmental input & determinism | `test_valid_environmental_input_and_determinism`, `test_documented_fixture_file_parses_and_evaluates` | `prover/core/src/lib.rs` | **PASS** |
| Invalid input | `test_invalid_inputs_rejected` (9 invalid cases) | `prover/core/src/lib.rs` | **PASS** |
| Threshold boundary conditions | `test_threshold_boundary_conditions` (7 boundary cases) | `prover/core/src/lib.rs` | **PASS** |
| Dataset modification | `test_dataset_modification_changes_commitment_and_journal_digest` | `prover/core/src/lib.rs` | **PASS** |
| Policy-version modification | `test_policy_version_modification_changes_commitment_severity_and_digest` | `prover/core/src/lib.rs` | **PASS** |
| Incorrect proof or journal | `test_rejects_invalid_v3_2_0_proof_and_tampered_journal`, `test_receipt_claim_digest_sensitivity_and_benchmark`, `test_tampered_canonical_journal_rejected_or_changes_digest` | `verifier/contracts/groth16-verifier/src/test.rs`, `prover/core/src/lib.rs` | **PASS** |
| Rejection of vulnerable old selectors | `test_rejects_vulnerable_v3_0_0_selector` (`0x73c457ba`), `test_rejects_vulnerable_v3_1_0_selectors` (`0x8b38038c`, `0xe71e6620`) | `verifier/contracts/groth16-verifier/src/test.rs` | **PASS** |
| Timelock governance & single-context auth hardening | 31 tests incl. `test_get_operation_ledger`, `test_check_auth_rejects_multiple_contexts_even_with_matching_meta` | `verifier/contracts/timelock/src/test.rs` | **PASS** |
| Real RISC Zero `3.2.0` Groth16 proof end-to-end | `test_verify_real_risc0_3_2_0_groth16_receipt` | `verifier/contracts/groth16-verifier/src/test.rs` | **DEFERRED TO PHASE 2B** *(requires approved remote Linux `x86_64` AVX2+ prover)* |
