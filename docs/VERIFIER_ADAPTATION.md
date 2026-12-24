# AIRTRACE RESPONSE — Stellar Verifier Adaptation (`verifier/`)

**Integration Branch:** `phase-2a/verifier-and-proof-pipeline`  
**Upstream Source:** [`NethermindEth/stellar-risc0-verifier`](https://github.com/NethermindEth/stellar-risc0-verifier) @ commit `e8ff6ea2` (`2026-04-11`)  
**Upstream License:** Apache License 2.0 (preserved verbatim in [`verifier/LICENSE`](../verifier/LICENSE))  
**Governance Dependency:** [`OpenZeppelin/stellar-contracts`](https://github.com/OpenZeppelin/stellar-contracts) @ rev `bb10b0a5` (`MIT` License)  
**Target Protocol:** Stellar Protocol 30 (`soroban-sdk 30.1.0`, `stellar-cli 30.1.0`, `wasm32v1-none`)  
**Cryptographic Baseline:** RISC Zero `3.2.0` (trusted setup `2026-12-01.1`, independently derived selector `0x2f34b762`)

---

## 1. Exact Pinned Verifier Workspace Dependencies

Verified from `verifier/Cargo.toml` and `verifier/Cargo.lock`:

| Crate / Tool | Upstream `e8ff6ea2` | Adapted `verifier/` | Purpose |
| :--- | :--- | :--- | :--- |
| `rustc` / `cargo` | `stable` | `1.100.1` (`2026-11-25`) | Host & `wasm32v1-none` compiler |
| `stellar-cli` | unpinned | **`30.1.0`** (`91ab0ef3...`) | Contract build, optimize, Testnet invoke |
| `soroban-sdk` | `25.1.0` (`25.3.0` locked) | **`30.1.0`** | Protocol 30 Soroban SDK (also fixes `ethnum 1.5.2` `E0512` on `rustc 1.100.1`) |
| `soroban-env-host` | `25.0.1` | **`30.0.1`** | Protocol 30 local test host with BN254 precompiles |
| `stellar-xdr` | `25.0.0` | **`30.0.0`** | Protocol 30 XDR types |
| `ethnum` | `1.5.2` *(broken on rustc 1.100.1)* | **`1.5.3`** | Transitive SDK dependency |
| `stellar-access` | OZ rev `63167bb` (`0.6.0`) | OZ rev **`bb10b0a5`** (`0.8.0`) | `Ownable` & `AccessControl` |
| `stellar-governance` | OZ rev `63167bb` (`0.6.0`) | OZ rev **`bb10b0a5`** (`0.8.0`) | `Timelock` governance primitives |
| `stellar-contract-utils` | OZ rev `63167bb` (`0.6.0`) | OZ rev **`bb10b0a5`** (`0.8.0`) | `Pausable` for `EmergencyStop` |
| `stellar-macros` | OZ rev `63167bb` (`0.6.0`) | OZ rev **`bb10b0a5`** (`0.8.0`) | `#[only_owner]`, `#[only_role]`, `#[only_admin]`, `#[when_not_paused]` |
| `ark-bn254` / `ark-ec` / `ark-ff` / `ark-serialize` | `0.5.0` | **`0.5.0`** | Build-time (`build.rs`) VK parsing & curve checks |

---

## 2. Documented Deviations from Upstream (`e8ff6ea2`)

### 2.1 RISC Zero `3.2.0` Groth16 Parameters (`verifier/contracts/groth16-verifier/parameters.json`)
- Replaced vulnerable upstream `3.0.0` parameters (`selector 0x73c457ba`, affected by `GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`) with official dual-provenance-verified RISC Zero `3.2.0` artifacts cross-checked verbatim across:
  1. `risc0/risc0@v3.2.0` (`risc0/circuit/recursion/src/control_id.rs` & `risc0/groth16/src/verifier.rs`)
  2. `risc0/risc0-ethereum@v3.2.0` (`contracts/src/groth16/ControlID.sol` & `Groth16Verifier.sol`)
- **Zero hardcoded selectors:** `contracts/groth16-verifier/build.rs` independently derives all compile-time constants from `parameters.json`:
  ```text
  SELECTOR:            2f34b762
  CONTROL_ROOT:        361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775
  CONTROL_ROOT_0:      46c0c8b451bbe5bc384fc9785b9e1e36
  CONTROL_ROOT_1:      75d7d04334a357b80b50571a6b2ede4a
  BN254_CONTROL_ID:    069736019ab50c2bf9a78b88153699c17a334997fa665f1cfd9fc8853dcf901b
  VERIFIER_KEY_DIGEST: 11c855c06d28f81bac2bda31c347fe8e64d1049ca608630fcfd87f608160570c
  VERSION:             3.2.0
  ```

### 2.2 Build Script Cache-Safety Fix (`verifier/contracts/groth16-verifier/build.rs`)
- **Upstream Defect:** `build.rs` read `parameters.json` without emitting `cargo:rerun-if-changed=parameters.json`, allowing incremental Cargo builds to silently link stale `3.0.0` constants in `$OUT_DIR`.
- **Fix Applied:** Added:
  ```rust
  println!("cargo:rerun-if-changed=parameters.json");
  println!("cargo:rerun-if-changed=build.rs");
  ```
- **Verification:** Clean build AND incremental rebuild after updating only `parameters.json`'s timestamp (without touching `build.rs`) both re-executed `build.rs`, emitted `SELECTOR: 2f34b762`, and produced bit-identical `groth16_verifier.wasm` (`10,872` bytes, SHA-256 `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f`).

### 2.3 Protocol 30 BN254 Type Deprecation Cleanup (`verifier/contracts/groth16-verifier/src/lib.rs`)
- Replaced deprecated `soroban_sdk::crypto::bn254::Fr` with `soroban_sdk::crypto::bn254::Bn254Fr` (eliminating all 7 deprecation warnings on `soroban-sdk 30.1.0`).

### 2.4 Timelock Adaptation & Governance Hardening (`verifier/contracts/timelock/src/lib.rs`, `src/test.rs`, `deployment.toml`)
All **7 compilation errors** reported in Phase 1 against OpenZeppelin `stellar-governance` rev `bb10b0a5` were analyzed against OpenZeppelin's actual `packages/governance/src/timelock/{mod.rs,storage.rs}` and `examples/timelock-controller/src/contract.rs` and resolved **without weakening governance or authorization**:

| # | Phase 1 Compiler Error | OpenZeppelin `bb10b0a5` API Evolution | Compatible Adaptation Implemented | Governance / Security Effect |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `E0432`: no `DONE_TIMESTAMP` in `timelock` | OZ migrated timelock scheduling from ledger timestamps (seconds) to deterministic ledger sequence numbers (`DONE_LEDGER = 1u32`, `UNSET_LEDGER = 0u32`). | Imported `DONE_LEDGER` and migrated batch execution state sentinel to `DONE_LEDGER`. | **Preserved** (more deterministic against validator timestamp drift). |
| 2 | `E0432`: no `get_timestamp` in `timelock` | Replaced by `get_operation_ledger(e, &operation_id) -> u32`. | Exposed `TimelockController::get_operation_ledger(e, operation_id) -> u32`. | **Preserved.** |
| 3–6 | `E0063` (×4): missing `auth_entries` in `Operation` (`__check_auth`, `schedule_op`, `execute_op`, `hash_operation`) | OZ PR #1047 added `auth_entries: Vec<InvokerContractAuthEntry>` to `Operation` (hashed inside `keccak256(operation.to_xdr())`). | Populated `auth_entries: Vec::new(e)` in all 4 initializers (direct calls to `RiscZeroVerifierRouter` and self-admin calls require empty `auth_entries` per OZ docs). | **Preserved** (exact XDR hash binding across all `Operation` fields). |
| 7 | `E0599` (×2): no `TimelockStorageKey::Timestamp` | Renamed to `TimelockStorageKey::OperationLedger(BytesN<32>)` storing `ready_ledger: u32 = current_ledger.saturating_add(delay)`. | Updated `schedule_operation_id_inner` and `set_execute_operation_id_inner` to use `e.ledger().sequence().saturating_add(delay)` and `TimelockStorageKey::OperationLedger`. | **Preserved** (overflow-safe `saturating_add` + unified storage key with `stellar-governance`). |
| +Hardening | Multi-context `__check_auth` loop | OZ `bb10b0a5` explicitly warns that accepting `> 1` auth context in `__check_auth` allows nested un-executed calls in an auth entry to mark operations as done without running. | Enforced `if auth_contexts.len() != 1 || context_meta.len() != 1 { panic_with_error!(&e, TimelockError::Unauthorized); }` and added regression test `test_check_auth_rejects_multiple_contexts_even_with_matching_meta`. | **STRENGTHENED** governance security beyond upstream `e8ff6ea2`. |

- **Operational Unit Change Documented:** Because OpenZeppelin `bb10b0a5` measures delays in **ledgers** (~5 seconds/ledger) rather than seconds, `verifier/deployment.toml` Mainnet `timelock-delay` was updated from `604800` (seconds) to **`120960` ledgers (~7 days)**. Note that `verifier/scripts/commands/*.sh` display strings still print `${delay}s` — these cosmetic labels must be updated to `${delay} ledgers` before Mainnet script execution.

### 2.5 Security Regression Tests (`verifier/contracts/groth16-verifier/src/test.rs`)
- Replaced legacy `3.0.0`-accepting test with explicit `3.2.0` security tests:
  - Verifies derived `version() == "3.2.0"` and `selector() == 0x2f34b762`.
  - Verifies vulnerable `3.0.0` (`0x73c457ba`) and `3.1.0` (`0x8b38038c`, `0xe71e6620`) seals are rejected with `VerifierError::InvalidSelector`.
  - Verifies empty, short, and oversized seals are rejected with `VerifierError::MalformedSeal`.
  - Verifies a 260-byte seal with the valid `3.2.0` selector (`0x2f34b762`) and non-matching BN254 proof points (and tampered `journal_digest`) executes the full BN254 pairing check and returns `VerifierError::InvalidProof`.
  - Verifies `ReceiptClaim::digest()` changes whenever `image_id` or `journal_digest` changes.
  - Preserves an explicit `#[ignore]` Phase 2B gate (`test_verify_real_risc0_3_2_0_groth16_receipt`) awaiting the real remote-prover `3.2.0` receipt.

---

## 3. Contract Interfaces & Testnet Verification Integration Design

### 3.1 Verified On-Chain Contract Surface

| Contract | Wasm Size (Optimized) | Wasm SHA-256 | Key Entrypoints |
| :--- | ---: | :--- | :--- |
| `groth16_verifier.wasm` | `10,872 B` | `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f` | `selector() -> BytesN<4>`, `version() -> String`, `verify(seal, image_id, journal) -> Result<(), VerifierError>`, `verify_integrity(receipt)`, `verify_proof(proof, pub_signals)` |
| `emergency_stop.wasm` | `12,224 B` | `e0c7630c18900dba6cf69b95348a746317a15a22fb024fe24c1b208a9fe16bc1` | `__constructor(verifier, owner)`, `verify(...)`, `verify_integrity(...)`, `estop()`, `estop_with_receipt(receipt)`, `paused()` |
| `risc0_router.wasm` | `13,934 B` | `859018e5f711ee8fe5fa0bc278850b05a265c0084e61025ca30ee58fe2f57a5a` | `__constructor(owner)`, `add_verifier(selector, verifier)`, `remove_verifier(selector)`, `verifiers(selector)`, `get_verifier_by_selector(selector)`, `get_verifier_from_seal(seal)`, `verify(...)`, `verify_integrity(...)` |
| `timelock.wasm` | `39,336 B` | `a6d2f5c524c04223279cedb7bb0473fd7b242585e31f9ebfef7aa15a73a7c3ca` | `__constructor(min_delay, proposers, executors, admin)`, `schedule_op`, `execute_op`, `cancel_op`, `schedule_batch`, `execute_batch`, `update_delay`, `get_operation_ledger`, `AccessControl` |
| `mock_verifier.wasm` *(test-only)* | `6,493 B` | `89b67ad1af8723610ea7d5b75931e8168acbaf0dd7873eeab9bffb3ab2316d4b` | **PROHIBITED on Mainnet & prohibited for proof verification claims.** |

### 3.2 Phase 2B Stellar Protocol 30 Testnet Verification Flow (Design Only — Not Deployed)
1. **Deploy Governance + Router (Testnet only, `min_delay = 0` ledgers):**
   - Deploy `timelock.wasm` with Testnet deployer as proposer/executor/bootstrap admin.
   - Deploy `risc0_router.wasm` with `--owner <TIMELOCK_ID>`.
2. **Deploy `3.2.0` Groth16 Verifier + EmergencyStop:**
   - Deploy `groth16_verifier.wasm`; query `selector` → verify returns `2f34b762`, `version` → `"3.2.0"`.
   - Deploy `emergency_stop.wasm` wrapping `<GROTH16_VERIFIER_ID>` with guardian `<DEPLOYER_ADDR>`.
3. **Register Selector `2f34b762` Through Timelock:**
   - `timelock.schedule_op(router, "add_verifier", [0x2f34b762, estop_id], ...)` → `timelock.execute_op(...)`.
   - Confirm `router.get_verifier_by_selector(2f34b762) == estop_id`.
   - **Never** register `73c457ba`, `8b38038c`, `e71e6620`, or any mock selector.
4. **Verify Real `3.2.0` Proof on Testnet:**
   - Simulate and submit signed Testnet transaction:
     ```bash
     stellar contract invoke \
       --network testnet \
       --source <TESTNET_ACCOUNT> \
       --id <ROUTER_ID> \
       -- \
       verify \
       --seal <260B_SEAL_HEX_STARTING_WITH_2f34b762> \
       --image_id <32B_AIRTRACE_PM25_GUEST_ID_HEX> \
       --journal <32B_JOURNAL_SHA256_DIGEST_HEX>
     ```
5. **Phase 3 AIRTRACE Incident Registry Integration Contract (Design Preview):**
   - Calls `RiscZeroVerifierRouterClient::new(&env, &router_addr).verify(&seal, &image_id, &journal_digest)`.
   - Enforces:
     1. `image_id` is in the admin-approved allowlist (`DataKey::AllowedImageId(BytesN<32>)`).
     2. `journal_digest` (and `incident_id`) has never been recorded before (`DataKey::RecordedIncident(BytesN<32>)` replay protection).
     3. Parses/cross-checks submitted canonical `IncidentJournal` bytes against `sha256(journal_bytes) == journal_digest` before emitting the on-chain `IncidentVerified` event.

### 3.3 Measured Protocol 30 Resource Usage (`soroban-env-host 30.0.1`)

| Measured Operation | CPU Instructions | % of 400M Mainnet Limit | Memory Bytes | % of 40 MiB Limit |
| :--- | ---: | ---: | ---: | ---: |
| `RiscZeroGroth16Verifier::verify()` *(full BN254 pairing check, 5 `Bn254Fr` inputs, G1/G2 on-curve + G2 subgroup checks)* | **`32,262,542`** | **8.07%** | **`216,051 B`** | **0.52%** |
| `ReceiptClaim::digest()` | **`81,213`** | **0.02%** | **`14,887 B`** | **0.04%** |

*Unverified until Phase 2B:* Full cross-contract Testnet simulation (`Router -> EmergencyStop -> Groth16Verifier`) with persistent storage reads/TTL extension on live Testnet RPC (~367.7M CPU instructions of remaining headroom).
