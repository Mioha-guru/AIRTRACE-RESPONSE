# AIRTRACE RESPONSE — Stellar RISC Zero Verifier Adaptation (`verifier/`)

**Date:** 2026-12-24  
**Integration Branch:** `phase-2a/verifier-and-proof-pipeline`  
**Upstream Source:** `https://github.com/NethermindEth/stellar-risc0-verifier` at commit `e8ff6ea2` (`2026-04-11`)  
**Upstream License:** Apache-2.0 (preserved verbatim in `verifier/LICENSE` and attributed in `verifier/UPSTREAM_NOTICE.md`)  
**OpenZeppelin Governance Dependency:** `https://github.com/OpenZeppelin/stellar-contracts` (`MIT` License) pinned to commit `bb10b0a5`

---

## 1. Summary of Required Adaptations

Unmodified upstream `NethermindEth/stellar-risc0-verifier@e8ff6ea2` had three critical blockers for AIRTRACE RESPONSE:
1. **Critical Cryptographic Vulnerability:** Shipped `parameters.json` for RISC Zero `3.0.0` (`selector 0x73c457ba`), affected by proof-forgery advisories `GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, and `GHSA-q269-jqj2-29mg`.
2. **Protocol 30 / Rust `1.100.1` Build Failure:** Locked `soroban-sdk 25.3.0`, whose transitive `ethnum 1.5.2` dependency fails to compile on `rustc 1.100.1` (`error[E0512]`: transmuting 0-bit `()` to 8-bit `TryFromIntError`).
3. **Build Script Cache Hazard & OpenZeppelin Governance Drift:** `contracts/groth16-verifier/build.rs` omitted `cargo:rerun-if-changed=parameters.json`, and upgrading `soroban-sdk` to `30.1.0` + OpenZeppelin `stellar-contracts` to `bb10b0a5` introduced 7 breaking compilation errors in `contracts/timelock`.

Every deviation made in `verifier/` is itemized below.

---

## 2. Exact File-by-File Deviations from Upstream (`e8ff6ea2`)

### 2.1 `verifier/Cargo.toml` & `verifier/Cargo.lock`
- Upgraded `soroban-sdk` from `"25.1.0"` (`25.3.0` locked) to **`"30.1.0"`** (`soroban-env-host 30.0.1`, `stellar-xdr 30.0.0`, `ethnum 1.5.3`).
- Upgraded OpenZeppelin `stellar-access`, `stellar-macros`, `stellar-governance`, and `stellar-contract-utils` from `rev = "63167bb"` to **`rev = "bb10b0a5"`** (SDK 30 compatible).

### 2.2 `verifier/contracts/groth16-verifier/parameters.json`
- Replaced `3.0.0` parameters (`0x73c457ba`) with official, dual-provenance-verified **RISC Zero `3.2.0`** parameters (trusted setup `2026-12-01.1`, BOM-free UTF-8):
  - `version`: `"3.2.0"`
  - `control_root`: `361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775` (verified identical in `risc0/risc0@v3.2.0` `ALLOWED_CONTROL_ROOT` and `risc0/risc0-ethereum@v3.2.0` `ControlID.sol`)
  - `bn254_control_id`: `069736019ab50c2bf9a78b88153699c17a334997fa665f1cfd9fc8853dcf901b` (Solidity byte order; exact 32-byte reversal of `risc0/risc0@v3.2.0` `BN254_IDENTITY_CONTROL_ID = 1b90cf3d85c89ffd1c5f66fa9749337ac1993615888ba7f92b0cb59a01369706`, matching `build.rs` reversal inside `compute_selector()`)
  - `verification_key`: 10 BN254 curve points (`alpha`, `beta`, `gamma`, `delta`, `IC[0..5]`), cross-verified verbatim against both `risc0/risc0@v3.2.0/risc0/groth16/src/verifier.rs` and `risc0/risc0-ethereum@v3.2.0/contracts/src/groth16/Groth16Verifier.sol`.
- **Selector Derivation (Zero Hardcoding):** `build.rs` independently derives `SELECTOR: 2f34b762`, `CONTROL_ROOT_0: 46c0c8b451bbe5bc384fc9785b9e1e36`, `CONTROL_ROOT_1: 75d7d04334a357b80b50571a6b2ede4a`, and `VERIFIER_KEY_DIGEST: 11c855c06d28f81bac2bda31c347fe8e64d1049ca608630fcfd87f608160570c`.

### 2.3 `verifier/contracts/groth16-verifier/build.rs`
- Added:
  ```rust
  println!("cargo:rerun-if-changed=parameters.json");
  println!("cargo:rerun-if-changed=build.rs");
  ```
- **Verified Clean & Incremental Behavior:** Both clean builds and incremental rebuilds triggered solely by modifying `parameters.json` timestamp (without touching `build.rs`) re-run `build.rs`, print `SELECTOR: 2f34b762` / `VERSION: 3.2.0`, and produce deterministic `groth16_verifier.wasm` (`10,872` bytes, SHA-256 `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f`).

### 2.4 `verifier/contracts/groth16-verifier/src/lib.rs`
- Replaced deprecated `soroban_sdk::crypto::bn254::Fr` with `soroban_sdk::crypto::bn254::Bn254Fr` (0 warnings on `soroban-sdk 30.1.0`). No cryptographic verification logic was modified.

### 2.5 `verifier/contracts/timelock/src/lib.rs`, `src/test.rs`, and `verifier/deployment.toml`
Resolving the 7 OpenZeppelin `stellar-governance` (`bb10b0a5`) compilation errors **preserved AND strengthened** governance security:

| Upstream Error (`e8ff6ea2` vs OZ `bb10b0a5`) | Root Cause in OpenZeppelin `bb10b0a5` | AIRTRACE Adaptation (Governance Preserved / Hardened) |
| :--- | :--- | :--- |
| `E0432`: unresolved `DONE_TIMESTAMP` | OpenZeppelin migrated timelock delays from ledger timestamps (seconds) to deterministic ledger sequence numbers (`DONE_LEDGER = 1u32`, `UNSET_LEDGER = 0u32`) | Imported `DONE_LEDGER` and updated `set_execute_operation_id_inner` to persist `DONE_LEDGER`. |
| `E0432`: unresolved `get_timestamp` | Renamed to `get_operation_ledger(e, &id) -> u32` | Exposed `TimelockController::get_operation_ledger(e, operation_id) -> u32`. Updated `deployment.toml` Mainnet reference delay from `604800` seconds to `120960` ledgers (~7 days at ~5s/ledger). |
| `E0063` (×4): missing `Operation.auth_entries` | OZ PR #1047 added `auth_entries: Vec<InvokerContractAuthEntry>` to `Operation` (hashed inside `keccak256(operation.to_xdr())`) | Populated `auth_entries: Vec::new(e)` in `__check_auth`, `schedule_op`, `execute_op`, and `hash_operation` (matches direct timelock-to-router calls and OZ's requirement that self-admin ops carry empty `auth_entries`). |
| `E0599` (×2): missing `TimelockStorageKey::Timestamp` | Renamed to `TimelockStorageKey::OperationLedger(BytesN<32>)` | Updated `schedule_operation_id_inner` to compute `e.ledger().sequence().saturating_add(delay)` and read/write `TimelockStorageKey::OperationLedger`. |
| **Security Hardening (OZ `bb10b0a5` `__check_auth` fix)** | Upstream looped over arbitrary-length `auth_contexts`; OZ warns nested un-executed calls in an auth entry could mark scheduled ops as executed without running | Enforced `auth_contexts.len() == 1 && context_meta.len() == 1` in `__check_auth`, rejecting multi-context auth entries with `TimelockError::Unauthorized` (verified by new unit test `test_check_auth_rejects_multiple_contexts_even_with_matching_meta`). |

### 2.6 `verifier/contracts/groth16-verifier/src/test.rs`
- Replaced legacy positive `3.0.0` test with comprehensive `3.2.0` security regression tests (`test_selector_and_version_derived_for_risc0_3_2_0`, `test_rejects_vulnerable_v3_0_0_selector`, `test_rejects_vulnerable_v3_1_0_selectors`, `test_rejects_malformed_seal_lengths`, `test_rejects_invalid_v3_2_0_proof_and_tampered_journal`, `test_receipt_claim_digest_sensitivity_and_benchmark`), plus an explicitly `#[ignore]`d Phase 2B real-receipt verification placeholder (`test_verify_real_risc0_3_2_0_groth16_receipt`).

---

## 3. Compiled Protocol 30 Wasm Artifacts (`stellar-cli 30.1.0`, `wasm32v1-none`)

All 5 workspace contracts compiled cleanly to `wasm32v1-none`:

| Contract | Optimized Wasm Size | Unoptimized Size | Exported Functions | SHA-256 Hash |
| :--- | ---: | ---: | ---: | :--- |
| **`groth16_verifier.wasm`** | `10,872 B` | `11,773 B` | 5 (`selector`, `verify`, `verify_integrity`, `verify_proof`, `version`) | `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f` |
| **`risc0_router.wasm`** | `13,934 B` | `15,141 B` | 12 | `859018e5f711ee8fe5fa0bc278850b05a265c0084e61025ca30ee58fe2f57a5a` |
| **`emergency_stop.wasm`** | `12,224 B` | `13,304 B` | 13 | `e0c7630c18900dba6cf69b95348a746317a15a22fb024fe24c1b208a9fe16bc1` |
| **`timelock.wasm`** | `39,336 B` | `42,935 B` | 30 | `a6d2f5c524c04223279cedb7bb0473fd7b242585e31f9ebfef7aa15a73a7c3ca` |
| **`mock_verifier.wasm`** *(dev-only)* | `6,493 B` | `7,111 B` | 6 | `89b67ad1af8723610ea7d5b75931e8168acbaf0dd7873eeab9bffb3ab2316d4b` |

*Note on `verifier/scripts/`:* Upstream Bash scripts (`scripts/lib.sh`, `scripts/commands/*.sh`) still label timelock delays as `seconds` in display strings and should be updated to display `ledgers` before running automated deployments on Testnet/Mainnet.

---

## 4. Security Limitations & Unresolved Items

1. **Unaudited Verifier Codebase:** Upstream `NethermindEth/stellar-risc0-verifier` is **unaudited**, and our OpenZeppelin `bb10b0a5` timelock adaptation is new code. Both require security review/audit before Stellar Mainnet deployment.
2. **Real `3.2.0` Proof Verification Pending Phase 2B (`UNVERIFIED`):** Positive verification of a real `risc0-zkvm 3.2.0` (`0x2f34b762`) Groth16 receipt through `groth16_verifier.wasm` and live Stellar Protocol 30 Testnet has not yet been executed (awaiting remote prover provisioning approval).
3. **Stateless Verifier Contract:** `RiscZeroGroth16Verifier` performs no `image_id` allowlisting or replay prevention; those invariants MUST be enforced by the future AIRTRACE Incident Registry contract.
