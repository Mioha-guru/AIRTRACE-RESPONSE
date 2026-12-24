# AIRTRACE RESPONSE

**Proof-Backed Environmental Incident Intelligence and Response Protocol**

AIRTRACE RESPONSE verifies deterministic environmental hazard computations off-chain inside the **RISC Zero zkVM (`v3.2.0`)**, compresses execution receipts into **BN254 Groth16** proofs, and anchors immutable, cryptographically verified incident records on **Stellar Soroban (Protocol 30)**.

---

## Architecture Overview

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Deterministic Compute & ZK Guest** | Rust + RISC Zero zkVM `3.2.0` | Deterministic fixed-point environmental sensor/incident evaluation producing committed journals |
| **Proof Compression (Remote Prover)** | Groth16 (`risc0-groth16` / trusted setup `2026-12-01.1`) on Linux `x86_64` AVX2+ VM | STARK-to-SNARK shrink-wrapping producing 260-byte seals with selector `0x2f34b762` |
| **On-Chain Proof Verification** | Stellar Soroban (`Protocol 30`, native BN254 host functions, `stellar-risc0-verifier` updated to `3.2.0`) | Trustless on-chain pairing verification (`verify(seal, image_id, journal_digest)`) |
| **On-Chain Incident Registry** | Stellar Soroban Smart Contract *(Phase 2+)* | Pins authorized `image_id`, prevents replay, stores verified environmental incident commitments |
| **Backend & Metadata** | Rust/Node API + PostgreSQL *(Phase 2+)* | Dataset ingestion, remote proving job orchestration, indexed incident metadata |
| **Frontend** | React + TypeScript *(Phase 2+)* | Incident intelligence dashboard, proof verification explorer, response workflows |

---

## Project Status

- **Phase 0 — Environment & Technical Feasibility Audit:** Completed (`2026-12-23`). See [docs/PHASE_0_AUDIT.md](docs/PHASE_0_AUDIT.md).
- **Phase 1 — Secure Toolchain Initialization & Verifier Compatibility:** Completed (`2026-12-23`). See [docs/PHASE_1_REPORT.md](docs/PHASE_1_REPORT.md).
- **Phase 2A — Verifier Adaptation & Proof Pipeline Preparation:** Completed (`2026-12-24`) on branch `phase-2a/verifier-and-proof-pipeline`. See [docs/PHASE_2A_REPORT.md](docs/PHASE_2A_REPORT.md).
- **Phase 2B — Remote Real Groth16 Proof & Stellar Protocol 30 Testnet Verification:** Stage A runbook prepared (`2026-12-24`, [docs/PHASE_2B_RUNBOOK.md](docs/PHASE_2B_RUNBOOK.md)); Stage B execution pending explicit authorization.

---

## Documentation Index

- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — Protocol specification, functional scope, and non-goals
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, data flow, and cryptographic trust boundaries
- [docs/PHASE_0_AUDIT.md](docs/PHASE_0_AUDIT.md) — Initial hardware, tooling, and feasibility audit
- [docs/PHASE_1_REPORT.md](docs/PHASE_1_REPORT.md) — Phase 1 toolchain setup, security baseline, and verifier build verification
- [docs/PHASE_2A_REPORT.md](docs/PHASE_2A_REPORT.md) — Phase 2A verifier adaptation, timelock fix, and proof pipeline summary
- [docs/PHASE_2B_RUNBOOK.md](docs/PHASE_2B_RUNBOOK.md) — Phase 2B Stage A execution runbook (remote RISC Zero `3.2.0` proving, Testnet deployment, 4-case verification, teardown)
- [docs/VERIFIER_ADAPTATION.md](docs/VERIFIER_ADAPTATION.md) — Detailed deviations from `NethermindEth/stellar-risc0-verifier@e8ff6ea2`
- [docs/PROOF_PIPELINE.md](docs/PROOF_PIPELINE.md) — Deterministic PM2.5 guest/host specification and canonical 123-byte journal schema
- [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) — Verified build outputs, 84/84 automated test results, and Protocol 30 benchmarks
- [docs/PROOF_COMPATIBILITY.md](docs/PROOF_COMPATIBILITY.md) — RISC Zero `3.2.0` ↔ Stellar Soroban Protocol 30 cryptographic compatibility specification
- [docs/REMOTE_PROVER_PLAN.md](docs/REMOTE_PROVER_PLAN.md) — Remote Linux `x86_64` AVX2+ proving machine specification and provider comparison
- [AGENTS.md](AGENTS.md) — Security and engineering rules for contributors

---

## Security Notice

- Production verification **strictly requires RISC Zero `3.2.0`** (trusted setup `2026-12-01.1`, selector `0x2f34b762`). Earlier versions (`<= 3.1.0`) contain critical proof-forgery vulnerabilities and are prohibited.
- Upstream [NethermindEth/stellar-risc0-verifier](https://github.com/NethermindEth/stellar-risc0-verifier) (Apache-2.0) is **unaudited**. Stellar Mainnet deployment is gated on complete Testnet validation and an independent security review.

---

## Upstream Attribution

- [NethermindEth/stellar-risc0-verifier](https://github.com/NethermindEth/stellar-risc0-verifier) — Apache-2.0 License
- [risc0/risc0](https://github.com/risc0/risc0) & [risc0/risc0-ethereum](https://github.com/risc0/risc0-ethereum) — Apache-2.0 / GPL-3.0 (Groth16Verifier.sol)
- [OpenZeppelin/stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) — MIT License
