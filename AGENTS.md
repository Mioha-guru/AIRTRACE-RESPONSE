# AGENTS.md — AIRTRACE RESPONSE Engineering & Security Mandate

This file defines mandatory engineering, cryptographic, and operational rules for all human and AI contributors working in `AIRTRACE-RESPONSE`.

## 1. Security-Critical Cryptographic Baseline

1. **RISC Zero Version Pin (`3.2.0` Mandatory):**
   - Host/guest/CLI components MUST be pinned to **RISC Zero `3.2.0`**:
     - `risc0-zkvm = "3.2.0"`
     - `risc0-groth16 = "3.0.7"` (Rust crate) / `risc0-groth16 = "0.3.0"` (`rzup` CUDA component)
     - `risc0-build = "3.0.8"`
     - `risc0-ethereum-contracts = "3.2.0"`
     - `cargo-risczero = "3.2.0"`, `r0vm = "3.2.0"`, `rzup = "0.6.1"`
     - Groth16 trusted setup: `2026-12-01.1` (`risczero/risc0-groth16-prover:v2026-12-01.1`)
   - **NEVER** use RISC Zero `<= 3.1.0` (including upstream default `3.0.0` / selector `0x73c457ba` and `3.1.0` / selectors `0x8b38038c`, `0xe71e6620`). All versions `<= 3.1.0` suffer from critical proof-forgery soundness vulnerabilities (`GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`).
2. **Verifier Selector Derivation:**
   - **NEVER** hardcode or blindly copy an Ethereum selector into Soroban contracts.
   - The Groth16 verifier selector (`0x2f34b762` for `3.2.0`) MUST be derived at compile time by the Stellar verifier `build.rs` from official, provenance-verified `parameters.json` artifacts.
3. **Zero Mock / Dev-Mode Proofs in Verification Claims:**
   - **NEVER** present mock verifier receipts (`RiscZeroMockVerifier`) or `RISC0_DEV_MODE=1` receipts as evidence of cryptographic proof verification.
   - **NEVER** deploy `RiscZeroMockVerifier` to Stellar Mainnet or register a mock selector on a production router.

## 2. Stellar Soroban Rules

- Target **Stellar Protocol 30** using `stellar-cli 30.1.0` and compilation target `wasm32v1-none`.
- Enforce strict `image_id` allowlisting and replay protection (unique incident ID / nullifier) in any AIRTRACE application contract calling the stateless `RiscZeroGroth16Verifier`.
- **NEVER** deploy to Stellar Mainnet without explicit user approval, passing Testnet end-to-end verification, and completing a security review/audit (upstream `NethermindEth/stellar-risc0-verifier` is unaudited).
- **NEVER** create unrelated tokens or speculative smart contracts.

## 3. Infrastructure & Workstation Constraints

- The local workstation (`Intel Core i5-3210M`, 7.88 GB RAM, `AVX2 = False`, no NVIDIA GPU) is **NOT** capable of local Groth16 STARK-to-SNARK proving.
- Offload Groth16 proving to a dedicated remote Linux `x86_64` AVX2+ machine (≥ 16 GB RAM, preferably 32 GB RAM) with Docker or CUDA.
- **NEVER** provision paid cloud infrastructure, create external accounts, or incur costs without explicit user approval.

## 4. Secrets, Attribution & Reproducibility

- **NEVER** commit private keys, Stellar secret seeds (`S...`), `.env` files, API tokens, or database credentials.
- Pin all Rust (`Cargo.lock`), Node (`package-lock.json`), and Docker image tags deterministically.
- Preserve upstream licenses (`Apache-2.0` for `NethermindEth/stellar-risc0-verifier` and `risc0/risc0`, `MIT` for `OpenZeppelin/stellar-contracts`) and document every deviation from upstream code.
- Never fabricate command outputs, test results, APIs, or compatibility claims. Mark unverified claims explicitly as `UNVERIFIED`.
