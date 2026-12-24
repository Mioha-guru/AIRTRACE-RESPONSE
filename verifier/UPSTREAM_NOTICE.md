# Upstream Attribution & Deviation Notice (`verifier/`)

This directory is adapted from:

- **Upstream Repository:** `https://github.com/NethermindEth/stellar-risc0-verifier`
- **Upstream Commit:** `e8ff6ea2` (`2026-04-11`, *"Add deployment management workflow and documentation (#21)"*)
- **Upstream License:** Apache License 2.0 (preserved verbatim in `verifier/LICENSE`)
- **Governance / Access Control Dependencies:** `https://github.com/OpenZeppelin/stellar-contracts` (`MIT` License)

## Summary of AIRTRACE RESPONSE Adaptations (Phase 2A)

1. **Stellar Protocol 30 / `soroban-sdk 30.1.0` Upgrade (`Cargo.toml`):**
   - Upgraded `soroban-sdk` from `"25.1.0"` (`25.3.0` locked) to `"30.1.0"` to target live Stellar Protocol 30 and resolve the `ethnum v1.5.2` `error[E0512]` build failure on `rustc 1.100.1`.
   - Upgraded OpenZeppelin `stellar-contracts` (`stellar-access`, `stellar-macros`, `stellar-governance`, `stellar-contract-utils`) from rev `63167bb` to rev `bb10b0a5` (`soroban-sdk 30.x` compatible).
2. **RISC Zero `3.2.0` Cryptographic Parameters (`contracts/groth16-verifier/parameters.json`):**
   - Replaced vulnerable upstream `3.0.0` parameters (`selector 0x73c457ba`, affected by `GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`) with official, dual-provenance-verified RISC Zero `3.2.0` parameters (`risc0/risc0@v3.2.0` + `risc0/risc0-ethereum@v3.2.0`, trusted setup `2026-12-01.1`).
   - Selector `0x2f34b762` is derived strictly by `contracts/groth16-verifier/build.rs` — never hardcoded.
3. **Build Script Cache Safety (`contracts/groth16-verifier/build.rs`):**
   - Added `println!("cargo:rerun-if-changed=parameters.json");` and `println!("cargo:rerun-if-changed=build.rs");` so incremental builds never silently reuse stale parameters.
4. **SDK 30 Deprecation Cleanup (`contracts/groth16-verifier/src/lib.rs`):**
   - Replaced deprecated `soroban_sdk::crypto::bn254::Fr` with `Bn254Fr`.
5. **Timelock Adaptation (`contracts/timelock/src/lib.rs`, `src/test.rs`, `deployment.toml`):**
   - Adapted to OpenZeppelin `stellar-governance` `bb10b0a5`: ledger-based delays (`DONE_LEDGER`, `get_operation_ledger`, `TimelockStorageKey::OperationLedger`), `Operation.auth_entries`, and OpenZeppelin's hardened single-context `__check_auth` invariant (rejects multi-context entries so un-executed nested calls cannot mark operations as done).
   - Updated `deployment.toml` Mainnet reference delay to `120960` ledgers (~7 days at ~5s/ledger).
6. **Security Regression Tests (`contracts/groth16-verifier/src/test.rs`):**
   - Added tests verifying derived `3.2.0` selector `0x2f34b762`, rejection of vulnerable `3.0.0` (`0x73c457ba`) and `3.1.0` (`0x8b38038c`, `0xe71e6620`) selectors, malformed seals, invalid/forged `3.2.0` proofs, tampered journals, and claim digest sensitivity.

See [../docs/VERIFIER_ADAPTATION.md](../docs/VERIFIER_ADAPTATION.md) for full details.
