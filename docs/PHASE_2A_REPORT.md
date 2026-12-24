# AIRTRACE RESPONSE — Phase 2A Report: Verifier Adaptation & Proof Pipeline Preparation

**Date:** 2026-12-24  
**Base Commit:** `fb3dab1` (`main`, Phase 1 baseline)  
**Integration Branch:** `phase-2a/verifier-and-proof-pipeline`  
**Status:** **COMPLETE WITH TWO PRECISELY DOCUMENTED NATIVE-WINDOWS LOCAL BLOCKERS** *(No cloud servers provisioned, zero cost incurred, nothing deployed to Testnet/Mainnet, zero mock proofs claimed as real verification.)*

---

## 1. Executive Summary

Phase 2A adapted the upstream [`NethermindEth/stellar-risc0-verifier`](https://github.com/NethermindEth/stellar-risc0-verifier) (`e8ff6ea2`, Apache-2.0) to **Stellar Protocol 30 (`soroban-sdk 30.1.0`, `stellar-cli 30.1.0`)** and **RISC Zero `3.2.0` (`selector 0x2f34b762`)**, resolved all **7 `timelock` compilation errors** against OpenZeppelin `stellar-contracts` (`bb10b0a5`) while **strengthening** governance authorization, fixed the missing `cargo:rerun-if-changed=parameters.json` cache hazard, and built the deterministic PM2.5 computation core, RISC Zero `3.2.0` guest, methods crate, and Groth16 host workflow.

| Area | Status | Verified Outcome |
| :--- | :--- | :--- |
| **Adapted Stellar Verifier (`verifier/`)** | **PASS (5/5 Wasm)** | All 5 contracts (`groth16_verifier.wasm` 10.9 KB, `risc0_router.wasm` 13.9 KB, `emergency_stop.wasm` 12.2 KB, `timelock.wasm` 39.3 KB, `mock_verifier.wasm` 6.5 KB) build cleanly for `wasm32v1-none`. |
| **Timelock Governance Adaptation** | **PASS (31/31 tests)** | All 7 OpenZeppelin `bb10b0a5` API errors resolved (ledger-based delays, `Operation.auth_entries`, `TimelockStorageKey::OperationLedger`), plus OZ's hardened single-context `__check_auth` invariant added and tested. |
| **`build.rs` Cache Safety & `3.2.0` Selector Derivation** | **PASS (Clean + Incremental)** | Added `cargo:rerun-if-changed=parameters.json`. Both clean and incremental rebuilds independently derived **`SELECTOR: 2f34b762`** with identical Wasm SHA-256 `b4214b31...`. |
| **Verifier Unit Tests & Benchmarks** | **PASS (77/77 active)** | `timelock` 31/31, `risc0-router` 25/25, `emergency-stop` 8/8, `groth16-verifier` 6/6 (+1 ignored Phase 2B gate), `mock-verifier` 4/4, `build-utils` 3/3. Protocol 30 `verify()` = `32,262,542` CPU (8.07% of 400M), `216,051 B` RAM (0.52% of 40 MiB). |
| **Deterministic PM2.5 Core (`prover/core`)** | **PASS (7/7 tests, Clippy 0 warnings)** | `#![no_std]`, `#![forbid(unsafe_code)]`, fixed-point integer math, strict input/policy validation, v1/v2 threshold policies, canonical 123-byte journal & SHA-256 commitments. |
| **RISC Zero `3.2.0` Guest & Host (`prover/methods`, `prover/host`)** | **LOCKED & PREPARED; LOCAL BUILD BLOCKED ON WINDOWS** | Exact `3.2.0` lockfiles generated (`prover/Cargo.lock` 531 pkgs, `prover/methods/guest/Cargo.lock` 160 pkgs). Local native-Windows compilation blocked by two documented host-environment prerequisites (Section 3). |

---

## 2. Exact Pinned Versions & Artifacts

- **Local Toolchain:** `rustc 1.100.1`, `cargo 1.100.1`, `rustup 1.29.4`, `stellar-cli 30.1.0`, `wasm32v1-none`.
- **Verifier (`verifier/Cargo.lock`):** `soroban-sdk 30.1.0`, `soroban-env-host 30.0.1`, `stellar-xdr 30.0.0`, `ethnum 1.5.3`, OpenZeppelin `stellar-{access,governance,contract-utils,macros}` `0.8.0` (git rev `bb10b0a5`), `ark-bn254 0.5.0`.
- **Prover (`prover/Cargo.lock` & `prover/methods/guest/Cargo.lock`):** `risc0-zkvm 3.2.0`, `risc0-groth16 3.0.7`, `risc0-build 3.0.8`, `risc0-ethereum-contracts 3.2.0`, `risc0-circuit-{rv32im,recursion,keccak} 4.2.0`, `sha2 0.10.9`.
- **Groth16 Trusted Setup (Remote Prover):** `2026-12-01.1` (`risczero/risc0-groth16-prover:v2026-12-01.1` on CPU Docker, or `rzup` CUDA component `risc0-groth16 0.3.0`).

---

## 3. Unresolved Issues & Precisely Documented Local Blockers

Per strict Phase 2A honesty rules, **two local-environment blockers** prevented compiling the RISC-V guest ELF and native `airtrace-host` binary on this Windows workstation:

1. **Guest ELF Target Missing on Native Windows (`airtrace-pm25-guest`):**
   - `prover/methods/guest` type-checked against `risc0-zkvm 3.2.0` and `airtrace-core 0.1.0`, failing only on `no_std` host-target allocator/panic-handler errors because `rzup` and the `riscv32im-risc0-zkvm-elf` Rust toolchain are Linux/WSL2-first and not installed on native Windows (WSL2 installation awaits user elevation + reboot approval).
   - **Resolution in Phase 2B:** Compiles directly on the approved remote Ubuntu 24.04 `x86_64` AVX2+ prover (and/or local WSL2 Ubuntu 24.04 once approved) via `rzup install cargo-risczero 3.2.0 && rzup install r0vm 3.2.0 && rzup install rust`.
2. **No Native C Compiler on Windows for `ring v0.17.14` (`airtrace-host`):**
   - Running `RISC0_SKIP_BUILD=1 cargo check -p airtrace-host --tests` failed in `ring v0.17.14`'s build script (`ToolNotFound: failed to find tool "gcc.exe"`). `ring` is pulled transitively by `risc0-ethereum-contracts 3.2.0` (`alloy`).
   - **Resolution in Phase 2B:** Ubuntu 24.04 (`build-essential`) on the remote Linux prover (or local WSL2) provides `gcc` natively.
3. **Real `3.2.0` Groth16 Receipt Verification Remains `UNVERIFIED` Until Phase 2B:**
   - `verifier/contracts/groth16-verifier/src/test.rs::test_verify_real_risc0_3_2_0_groth16_receipt` is explicitly `#[ignore]`d until a real `0x2f34b762` Groth16 receipt is generated on the remote prover in Phase 2B.
4. **Cosmetic Unit Labels in Upstream Bash Scripts (`verifier/scripts/commands/*.sh`):**
   - Upstream scripts still print `${delay}s` even though OpenZeppelin `bb10b0a5` now uses ledger-based delays. Update display labels before Mainnet script execution (`verifier/deployment.toml` Mainnet delay has already been updated to `120960` ledgers ≈ 7 days).

---

## 4. Security Limitations & Guardrails Maintained

1. **Unaudited Verifier:** `NethermindEth/stellar-risc0-verifier` (and our Protocol 30 / `3.2.0` adaptations) have **not** undergone an independent security audit — Testnet PoC only; Mainnet remains blocked pending audit.
2. **Physical Sensor Trust Boundary:** Cryptographic proofs attest strictly to deterministic policy evaluation over the committed dataset (`dataset_commitment`) and do **NOT** prove physical sensor accuracy.
3. **Zero Mock / Dev-Mode Claims:** `airtrace-host` aborts immediately if `RISC0_DEV_MODE` is truthy and asserts `seal[0..4] == 0x2f34b762`.
4. **Governance & Key Hygiene:** Timelock authorization was strengthened (single-context `__check_auth`), no secrets or private keys were created or committed, and `.gitignore` excludes `test_snapshots/`, `proof-bundle.json`, `.env*`, `.stellar/`, and `*.wasm`.

---

## 5. Updated Remote Proving Requirements & Estimated Costs

Updated in [docs/REMOTE_PROVER_PLAN.md](REMOTE_PROVER_PLAN.md):
- **Minimum / Recommended Remote Prover:** Ubuntu 24.04 LTS `x86_64`, verified `avx2`, **32 GB RAM recommended (16 GB min)**, ≥ 80–240 GB NVMe, `build-essential` (`gcc` for `ring` + Rust builds), Docker Engine CE, `rzup 0.6.1`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`, `risczero/risc0-groth16-prover:v2026-12-01.1`.
- **Refined Phase 2B PoC Cost Estimate (Ephemeral Session — Destroy Immediately After Proof Export):**
  - **Hetzner Cloud CCX33** (8 dedicated AMD EPYC vCPU, 32 GB RAM, 240 GB NVMe, ~`€0.189/hr`): ~2 hours setup + build + first real Groth16 proof = **~`€0.38` (< `€1.00`)**.
  - **AWS EC2 `m7i.2xlarge`** (8 Intel Xeon vCPU, 32 GB RAM, 100 GB gp3 EBS, ~`$0.40/hr` + ~$0.01/hr EBS): ~2 hours = **~`$0.82` (< `$1.50`)**.
- **Zero cost incurred in Phase 2A.**

---

## 6. Recommended Next Step (Phase 2B — Awaiting Explicit Authorization)

1. **Approve Remote Prover Provisioning** (Hetzner CCX33 or AWS `m7i.2xlarge` per [REMOTE_PROVER_PLAN.md](REMOTE_PROVER_PLAN.md), or provide SSH access to an existing Linux `x86_64` AVX2+ ≥ 16–32 GB machine).
2. **Execute Phase 2B End-to-End Real Proof Verification:**
   - Build `airtrace-pm25-guest` (`riscv32im-risc0-zkvm-elf`) and `airtrace-host` on the Linux prover.
   - Generate **one real RISC Zero `3.2.0` Groth16 proof** (`proof-bundle.json`, selector `0x2f34b762`) for `prover/fixtures/sample_pm25_incident.json` and destroy the ephemeral VM immediately after copying `proof-bundle.json` back.
   - Populate `test_verify_real_risc0_3_2_0_groth16_receipt` in `verifier/contracts/groth16-verifier/src/test.rs` and confirm local `soroban-env-host 30.0.1` acceptance + tampered-journal rejection.
   - Deploy `timelock`, `risc0-router`, `emergency-stop`, and `groth16-verifier` (`0x2f34b762`) to **Stellar Protocol 30 Testnet** and confirm one real signed Testnet verification transaction (recording ledger, tx hash, and live CPU/RAM footprint).

---

## 7. Related Phase 2A Documentation

- [docs/VERIFIER_ADAPTATION.md](VERIFIER_ADAPTATION.md)
- [docs/PROOF_PIPELINE.md](PROOF_PIPELINE.md)
- [docs/TEST_RESULTS.md](TEST_RESULTS.md)
- [docs/REMOTE_PROVER_PLAN.md](REMOTE_PROVER_PLAN.md)
