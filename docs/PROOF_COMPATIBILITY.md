# AIRTRACE RESPONSE — Proof Compatibility Specification (RISC Zero 3.2.0 ↔ Stellar Soroban Protocol 30)

**Date:** 2026-12-23  
**Scope:** Cryptographic baseline, security advisories, dual-provenance Groth16 parameter derivation, and Stellar Soroban Protocol 30 verifier compatibility.

---

## 1. Mandatory RISC Zero 3.2.0 Security Baseline

All AIRTRACE RESPONSE host, guest, CLI, and verifier components are pinned to **RISC Zero `3.2.0`** (released `2026-12-15T22:28:57Z`). Versions `<= 3.1.0` are **prohibited** and slated to be yanked from `crates.io`.

### Verified Official Component Versions (`risc0/risc0` `v3.2.0` Release Notes & `crates.io`)

| Component | Kind | Pinned Version | Verification Source | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **`risc0-zkvm`** | Rust crate (host/guest) | **`3.2.0`** | `crates.io` + `risc0/risc0@v3.2.0` | Mandatory patched zkVM SDK |
| **`cargo-risczero`** | `rzup` / CLI tool | **`3.2.0`** | `risc0/risc0@v3.2.0` | Must match `risc0-zkvm` |
| **`r0vm`** | `rzup` / Prover VM binary | **`3.2.0`** | `risc0/risc0@v3.2.0` | **Critical:** Older `r0vm` proves with old vulnerable circuits and fails `3.2.0` verification |
| **`rzup`** | Toolchain manager | **`0.6.1`** | `risc0/risc0@v3.2.0` | Official installer/manager |
| **`risc0-groth16` (CUDA component)** | `rzup` CUDA prover component | **`0.3.0`** | `risc0/risc0@v3.2.0` | Installed via `rzup install risc0-groth16` on CUDA hosts |
| **`risc0-groth16` (Rust crate)** | Rust crate | **`3.0.7`** | `crates.io` + `risc0/risc0@v3.2.0` | Contains `2026-12-01.1` verifying key constants |
| **`risc0-build`** | Rust build crate | **`3.0.8`** | `crates.io` + `risc0/risc0@v3.2.0` | Ignore `5.0.0-rc.1` prerelease |
| **`risc0-ethereum-contracts`** | Rust crate (`encode_seal`) | **`3.2.0`** | `crates.io` + `risc0/risc0-ethereum@v3.2.0` | `Selector::groth16_latest()` = `0x2f34b762` |
| **Circuit Crates** (`rv32im`, `recursion`, `keccak`) | Transitive crates | **`4.2.0`** | `risc0/risc0@v3.2.0` | Generated from `zirgen v3.2.0` |
| **Groth16 Trusted Setup / Docker Image** | Prover container (non-CUDA CPU) | **`2026-12-01.1`** (`risczero/risc0-groth16-prover:v2026-12-01.1`) | `risc0/risc0@v3.2.0` | Used by `ProverOpts::groth16()` without CUDA |

---

## 2. Security Advisories Analysis (Why `<= 3.1.0` Is Prohibited)

All five advisories below were **VERIFIED** directly via GitHub's repository security advisory API on `2026-12-23`.

| Advisory ID | Repository | Severity | Published | Affected Versions | Root Cause Summary | Impact on AIRTRACE RESPONSE |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`GHSA-g6qg-9j8p-7j87`** | `risc0/risc0` | **Critical** | `2026-11-11` | `<= 3.0.x` (fixed in `3.1.0`, superseded by `3.2.0`) | Under-constrained bit decompositions in `stark_verify.circom` (32 output limbs not range-checked) and recursion circuit `BIT_AND_ELEM` (31-bit non-canonical decomposition mod Baby Bear prime). | An attacker holding **one** valid Groth16 receipt can rebind its public claim digest to **any arbitrary `image_id`, `journal`, and exit code** — enabling forged environmental incident alerts on-chain. |
| **`GHSA-mm6c-35cm-g4x2`** | `risc0/risc0-ethereum` | **Critical** | `2026-11-11` | `RiscZeroGroth16Verifier <= 3.0.0` (`0x73c457ba`) & `RiscZeroSetVerifier 0.9.0` | On-chain impact of `GHSA-g6qg-9j8p-7j87`: `RiscZeroGroth16Verifier` accepts forged Groth16 receipts with substituted `ReceiptClaim`. | **Directly invalidates upstream `NethermindEth/stellar-risc0-verifier` default `parameters.json` (`version 3.0.0`, selector `0x73c457ba`)**, which is permanently emergency-stopped on Ethereum Mainnet. |
| **`GHSA-2hwm-f3w3-mqh4`** | `risc0/risc0` | **Critical** | `2026-12-15` | `<= 3.1.0` (fixed in `3.2.0`) | **Three independent proof-forgery defects:** (1) `rv32im` memory paging index not range-checked by mode (node `[1, 2^22)` vs page `[2^22, 2^23)`), allowing double page-out and post-state forgery; (2) recursion VM micro-ops (`INV`, `IS_ZERO`, `READ_IOP_BODY`) set result write address inside a nondeterministic block; (3) `stark_verify.circom` failed to range-check 21,475 Baby Bear field elements read from STARK proof as canonical `< P`. | Even **without** an existing valid receipt, a malicious prover can forge receipts for **completely false claims** (arbitrary `image_id`, `journal`, exit code) across composite, succinct, and Groth16 receipts. Makes `3.1.0` (`0x8b38038c`, `0xe71e6620`) unusable. |
| **`GHSA-ch2h-hq7p-7w22`** | `risc0/zirgen` | **Critical** | `2026-12-15` | `zirgen <= 3.1.0` (fixed in `3.2.0`) | Circuit DSL source-level root cause of the three under-constrained circuits (`PoseidonPaging` in `inst_p2.zir`, recursion micro-op write addresses, Groth16 wrapper range checks). | Confirms all circuits compiled from `zirgen <= 3.1.0` are unsound; AIRTRACE must rely strictly on `zirgen v3.2.0` circuits embedded in `risc0-zkvm 3.2.0` (`4.2.0` circuit crates). |
| **`GHSA-q269-jqj2-29mg`** | `risc0/risc0-ethereum` | **Critical** | `2026-12-15` | `RiscZeroGroth16Verifier <= 3.1.0` (fixed in `3.2.0` / `0x2f34b762`) | On-chain impact of `GHSA-2hwm-f3w3-mqh4`: every on-chain Groth16 verifier compiled for `<= 3.1.0` parameters accepts forged proofs. | **Stellar Distinction:** RISC Zero's Ethereum router deployment/estop status (`deployment.toml`) does **NOT** apply to Stellar! Stellar has **no** official pre-deployed `3.2.0` router from `NethermindEth/stellar-risc0-verifier` (`deployment.toml` in the Stellar repo is blank). AIRTRACE must build, verify, and deploy its own `3.2.0` (`0x2f34b762`) Stellar verifier stack and NEVER register `0x73c457ba`, `0x8b38038c`, or `0xe71e6620`. |

---

## 3. Upstream Stellar Verifier Compatibility Assessment (`NethermindEth/stellar-risc0-verifier`)

Inspected commit: `e8ff6ea2` (`2026-04-11`, branch `main`).

### 3.1 Does Upstream Support RISC Zero `3.2.0` Out of the Box?
**NO.** Upstream `contracts/groth16-verifier/parameters.json` embeds vulnerable **`3.0.0`** parameters (`selector 0x73c457ba`).

### 3.2 Does the Contract Logic Require Structural Changes for RISC Zero `3.2.0`?
**NO structural cryptographic logic changes are required**, verified by line-by-line comparison against `risc0/risc0-ethereum@v3.2.0` (`IRiscZeroVerifier.sol`, `RiscZeroGroth16Verifier.sol`, `Groth16Verifier.sol`):

| Verification Component | `risc0/risc0-ethereum@v3.2.0` | `NethermindEth/stellar-risc0-verifier` | Match Status |
| :--- | :--- | :--- | :--- |
| **Seal wire format** | `4B selector \|\| abi.encode(A[2], B[2][2], C[2])` = `260` bytes | `4B selector \|\| A(64B) \|\| B(128B) \|\| C(64B)` = `260` bytes | **VERIFIED MATCH** |
| **`Output::digest()`** | `sha256(sha256("risc0.Output") \|\| journalDigest \|\| assumptionsDigest \|\| 0x0200)` | Identical (`TAG_DIGEST = 0x77eafe...`, `[0x02, 0x00]`) | **VERIFIED MATCH** |
| **`ReceiptClaim::digest()`** | `sha256(sha256("risc0.ReceiptClaim") \|\| input \|\| pre \|\| post \|\| output \|\| (sys<<24) \|\| (user<<24) \|\| 0x0400)` | Identical (`TAG_DIGEST = 0xcb1fef...`, `POST_STATE_DIGEST_HALTED = 0xa3acc2...`, `[0x04, 0x00]`) | **VERIFIED MATCH** |
| **Public signals (`5` `Fr` elements)** | `[CONTROL_ROOT_0, CONTROL_ROOT_1, claim0, claim1, BN254_CONTROL_ID]` | Identical order and byte-reversal `split_digest()` | **VERIFIED MATCH** |
| **Pairing check equation** | `e(-A, B) * e(alpha, beta) * e(vk_x, gamma) * e(C, delta) == 1` | Identical via `env.crypto().bn254().pairing_check` | **VERIFIED MATCH** |
| **Selector derivation formula** | `bytes4(sha256(tagged_struct("risc0.Groth16ReceiptVerifierParameters", [control_root, rev(bn254_control_id), vk_digest])))` | Identical in `contracts/groth16-verifier/build.rs` + `tools/build-utils/src/lib.rs` | **VERIFIED MATCH** |

### 3.3 Mandatory Non-Cryptographic / Build Fixes Discovered in Upstream
1. **Missing `cargo:rerun-if-changed=parameters.json` in `contracts/groth16-verifier/build.rs` (HIGH SEVERITY BUILD BUG):**
   - Upstream `build.rs` reads `parameters.json` without emitting `println!("cargo:rerun-if-changed=parameters.json");`. Editing `parameters.json` without touching `build.rs` or running `cargo clean` can silently reuse stale `v3.0.0` constants in `$OUT_DIR`. Must add `cargo:rerun-if-changed=parameters.json` when vendoring/forking.
2. **UTF-8 Without BOM:** `build.rs` calls `serde_json::from_str(&data).unwrap()`, which panics if `parameters.json` contains a Windows UTF-8 BOM. Always write BOM-free UTF-8.
3. **Deprecated BN254 Scalar Type on `soroban-sdk 30.1.0`:** Replace `soroban_sdk::crypto::bn254::Fr` with `Bn254Fr` (7 compiler deprecation warnings on SDK 30.1.0).
4. **Update Test Fixtures:** `contracts/groth16-verifier/src/test.rs` hardcodes a `v3.0.0` `TEST_SEAL` (`0x73c457ba`). Must be replaced with a real `v3.2.0` (`0x2f34b762`) Groth16 receipt generated on the remote prover in Phase 2, PLUS a negative regression test asserting that `0x73c457ba` is rejected with `VerifierError::InvalidSelector`.

---

## 4. Dual-Provenance RISC Zero `3.2.0` Parameters & Empirical Selector Derivation

All parameter values below were cross-verified verbatim across **two independent official RISC Zero `v3.2.0` tags** on `2026-12-23`:
1. `https://raw.githubusercontent.com/risc0/risc0/v3.2.0/risc0/circuit/recursion/src/control_id.rs` & `risc0/groth16/src/verifier.rs`
2. `https://raw.githubusercontent.com/risc0/risc0-ethereum/v3.2.0/contracts/src/groth16/ControlID.sol` & `Groth16Verifier.sol`

### Provenance Cross-Check Table

| Parameter | `risc0/risc0@v3.2.0` (Rust) | `risc0/risc0-ethereum@v3.2.0` (Solidity) | `parameters.json` Value (Stellar `build.rs` Convention) |
| :--- | :--- | :--- | :--- |
| **`version`** | `3.2.0` | `"3.2.0"` | `"3.2.0"` |
| **`control_root`** | `ALLOWED_CONTROL_ROOT = 361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775` | `CONTROL_ROOT = 361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775` | `"361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775"` |
| **`bn254_control_id`** | `BN254_IDENTITY_CONTROL_ID = 1b90cf3d85c89ffd1c5f66fa9749337ac1993615888ba7f92b0cb59a01369706` | `BN254_CONTROL_ID = 069736019ab50c2bf9a78b88153699c17a334997fa665f1cfd9fc8853dcf901b` *(exact 32-byte reversal)* | `"069736019ab50c2bf9a78b88153699c17a334997fa665f1cfd9fc8853dcf901b"` *(Solidity byte order; `build.rs` reverses it in `compute_selector()`)* |
| **`verification_key`** | `ALPHA_X..IC5_Y` in `risc0/groth16/src/verifier.rs` | `alphax..IC5y` in `Groth16Verifier.sol` *(every single decimal integer verified identical)* | Exact decimal strings (`x1 -> c1/im`, `x2 -> c0/re`, matching `build.rs` `PointG2Json`) |

### Empirical Derivation Result (`stellar contract build --package groth16-verifier`)

When compiled in an isolated scratch branch (`test/risc0-3.2.0-params`) using `stellar-cli 30.1.0`, `soroban-sdk 30.1.0`, and `rustc 1.100.1`, the Stellar verifier's `build.rs` **independently derived** (with zero hardcoded selectors):

```text
SELECTOR:            2f34b762
CONTROL_ROOT:        361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775
CONTROL_ROOT_0:      46c0c8b451bbe5bc384fc9785b9e1e36
CONTROL_ROOT_1:      75d7d04334a357b80b50571a6b2ede4a
BN254_CONTROL_ID:    069736019ab50c2bf9a78b88153699c17a334997fa665f1cfd9fc8853dcf901b
VERIFIER_KEY_DIGEST: 11c855c06d28f81bac2bda31c347fe8e64d1049ca608630fcfd87f608160570c
VERSION:             3.2.0
```

- **Selector Verification:** `2f34b762` matches the official RISC Zero `3.2.0` selector `0x2f34b762` **byte-for-byte**, cryptographically confirming exact parity of `control_root`, `bn254_control_id` byte order, all 10 G1/G2 verification key curve points (and on-curve assertions in `build.rs`), and the tagged-struct hashing scheme.
- **Wasm Artifact:** `groth16_verifier.wasm` = **`10,872` bytes optimized** (`11,773` bytes unoptimized), SHA-256 `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f`.
- **Negative Verification Test:** Running `cargo test -p groth16-verifier` confirmed that the old `v3.0.0` seal (`0x73c457ba`) is **rejected** with `HostError: Error(Contract, #3)` (`VerifierError::InvalidSelector`).
- **Remaining Unverified Item (`UNVERIFIED`):** End-to-end verification of a **real `risc0-zkvm 3.2.0` Groth16 receipt** (generated on the remote Linux `x86_64` AVX2+ prover) through this compiled `2f34b762` Soroban contract and on live Stellar Protocol 30 Testnet remains **UNVERIFIED** until Phase 2.

---

## 5. Stellar Protocol 30 & `soroban-sdk 30.1.0` Compatibility Findings

### 5.1 Critical Build Failure of Unmodified Upstream (`soroban-sdk 25.3.0`) on `rustc 1.100.1`
- **VERIFIED FAILURE:** Attempting to compile unmodified `NethermindEth/stellar-risc0-verifier` (`e8ff6ea2`, locking `soroban-sdk 25.3.0`) with current Rust stable (`rustc 1.100.1`) **fails** (`exit code 101`) for both `stellar contract build` and `cargo test`:
  - `ethnum v1.5.2` (transitive dependency of `soroban-sdk 25.3.0`) executes `unsafe { mem::transmute(()) }` to construct `TryFromIntError` (`error[E0512]`: source `()` is 0 bits, target `TryFromIntError` is 8 bits on `rustc 1.100.1`).
- **VERIFIED RESOLUTION:** Upgrading to **`soroban-sdk = "30.1.0"`** resolves `ethnum` to **`v1.5.3`**, eliminating `E0512` completely.

### 5.2 Contract-by-Contract Protocol 30 (`soroban-sdk 30.1.0`) Compilation Matrix

Tested in isolated scratch clone (`stellar-cli 30.1.0`, `rustc 1.100.1`, `wasm32v1-none`, OpenZeppelin `stellar-contracts` rev `bb10b0a5` targeting `soroban-sdk 30.0.0`):

| Contract / Crate | `soroban-sdk 30.1.0` Wasm Build | Optimized Wasm Size | Status & Breaking Changes |
| :--- | :--- | ---: | :--- |
| **`groth16-verifier`** (`3.2.0` params) | **PASS** (`exit 0`) | `10,872 B` | Clean build; 7 deprecation warnings (`crypto::bn254::Fr` → `Bn254Fr`). |
| **`risc0-router`** | **PASS** (`exit 0`) | `13,934 B` | Clean build against OZ `stellar-access` `bb10b0a5`. |
| **`emergency-stop`** | **PASS** (`exit 0`) | `12,224 B` | Clean build against OZ `stellar-access` + `stellar-contract-utils` `bb10b0a5`. |
| **`mock-verifier`** *(test-only)* | **PASS** (`exit 0`) | `6,493 B` | Clean build. Never deploy to Mainnet. |
| **`timelock`** | **FAIL** (`7` errors) | N/A | **Breaking API changes in OpenZeppelin `stellar-governance` (`bb10b0a5`):** (1) `DONE_TIMESTAMP` & `get_timestamp` removed/renamed (`E0432`), (2) `Operation` struct added required field `auth_entries` (OZ PR #1047, `E0063` × 4), (3) `TimelockStorageKey::Timestamp` changed/removed (`E0599` × 2). Requires adapting `contracts/timelock/src/lib.rs` to OpenZeppelin's `0.9`/SDK-30 Timelock API before Mainnet governance deployment. |
| **`build-utils`** | **PASS** (`3/3` unit tests) | Host-only | All tagged-hashing unit tests pass in `0.00s`. |

### 5.3 Verified Protocol 30 (`soroban-env-host 30.0.1`) Resource Benchmarks

Executed locally via `cargo test -p groth16-verifier -- --nocapture` on `soroban-sdk 30.1.0` / `soroban-env-host 30.0.1` (using upstream's valid BN254 proof vector prior to switching `parameters.json` to `3.2.0` — note pairing math and public input count `[5]` are identical between `3.0.0` and `3.2.0`):

| Operation | Measured CPU Instructions | % of 400M Mainnet Limit | Measured Memory Bytes | % of 40 MiB Mainnet Limit | Key Host Cost Components |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **`verify()`** | **`32,262,542`** | **8.07%** | **`216,051` B** | **0.52%** | `Bn254Pairing`: `17,528,691` CPU / `196,588` B; `Bn254G1Mul`: `7,336,650`; `Bn254G2CheckPointInSubgroup`: `6,824,208`; `Bn254G1CheckPointOnCurve`: `17,176`; `Bn254G2CheckPointOnCurve`: `11,244` |
| **`verify_integrity()`** | **`32,212,699`** | **8.05%** | **`212,039` B** | **0.51%** | Same BN254 pairing + subgroup checks |
| **`ReceiptClaim::digest()`** | **`81,213`** | **0.02%** | **`14,887` B** | **0.04%** | `ComputeSha256Hash`: `25,810`; `MemAlloc`: `35,476` |

- **Security Bonus Observed in Cost Breakdown:** `soroban-env-host 30.0.1` explicitly meters and executes `Bn254G1CheckPointOnCurve`, `Bn254G2CheckPointOnCurve`, and **`Bn254G2CheckPointInSubgroup`** natively in the host precompile, defending against invalid-curve and G2 subgroup attacks.
- **Unverified End-to-End Budget (`UNVERIFIED`):** Full cross-contract path (`AIRTRACE Incident Contract → VerifierRouter → EmergencyStop → Groth16Verifier`) plus persistent storage writes on live Stellar Protocol 30 Testnet has not yet been simulated; with ~91.9% CPU headroom (~367.7M instructions remaining), expected overhead fits comfortably, but must be confirmed via `stellar contract invoke --send=no` in Phase 2.
