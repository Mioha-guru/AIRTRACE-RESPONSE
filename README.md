# AIRTRACE RESPONSE

**Proof-Backed Environmental Incident Intelligence & Verification Protocol on Stellar Protocol 30**

AIRTRACE RESPONSE evaluates environmental PM2.5 hazard telemetry using a deterministic, `#![no_std]` fixed-point **Rust** computation core (`airtrace-core`), commits canonical 123-byte `ATJRNLV1` incident journals on **Stellar Soroban (Protocol 30)**, and verifies zero-knowledge execution proofs through an adapted **RISC Zero `3.2.0` BN254 Groth16** verifier stack (`selector 0x2f34b762`, trusted setup `2026-12-01.1`, governed by OpenZeppelin `TimelockController` + `EmergencyStop`).

---

## Live Stellar Protocol 30 Testnet Deployment

All five production Soroban contracts are deployed and wired live on **Stellar Testnet** (`Protocol 30`, `$0.00` spent, **zero mock verifiers deployed**):

| Contract | Live Stellar Testnet Contract ID | Role |
| :--- | :--- | :--- |
| **`TimelockController`** | [`CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4`](https://stellar.expert/explorer/testnet/contract/CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4) | Governs verifier router updates (adapted to OZ `bb10b0a5`) |
| **`RiscZeroVerifierRouter`** | [`CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6`](https://stellar.expert/explorer/testnet/contract/CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6) | Dispatches `0x2f34b762` → `EmergencyStop`; rejects obsolete selectors |
| **`RiscZeroVerifierEmergencyStop`** | [`CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2`](https://stellar.expert/explorer/testnet/contract/CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2) | Guardian circuit-breaker proxy wrapping Groth16 verifier |
| **`RiscZeroGroth16Verifier`** | [`CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK`](https://stellar.expert/explorer/testnet/contract/CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK) | Stateless BN254 Groth16 verifier (`selector() == 2f34b762`, `version() == 3.2.0`) |
| **`AirtraceIncidentRegistry`** | [`CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO`](https://stellar.expert/explorer/testnet/contract/CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO) | Canonical `ATJRNLV1` parser, `image_id` allowlist, replay protection, honest `ProofStatus` tracking |

- **Live Timelock Selector Registration Tx:** [`c6c47bdb...260e24b92f`](https://stellar.expert/explorer/testnet/tx/c6c47bdb259319185f8d706fd6ab40fbbed8a83ddd7994de7c71e4260e24b92f)
- **Live Committed Fixture Anchor Tx:** [`1bd1d060...268803072f`](https://stellar.expert/explorer/testnet/tx/1bd1d0607230d186651743a0b38c184bcc81a649dad2d698710569268803072f) *(ledger `6432163`, `ProofStatus::AwaitingGroth16Proof`)*

See [docs/TESTNET_DEPLOYMENT.md](docs/TESTNET_DEPLOYMENT.md) for every Wasm hash, upload tx, deploy tx, and reproducible CLI query.

---

## Quick Start (Run End-to-End Locally)

### Prerequisites
- Rust `1.100.1+` with `wasm32v1-none` target (`rustup target add wasm32v1-none`)
- `stellar-cli 30.1.0` (with a Testnet identity, e.g. `stellar keys generate airtrace-testnet-deployer --network testnet --fund`)
- Node.js `v20+` and `npm`

### 1. Build Native Deterministic Rust Evaluator (`airtrace-eval`)
```powershell
cd prover
cargo build --release -p airtrace-eval
```

### 2. Install & Build Backend + Frontend
```powershell
cd ..\backend
npm install
npm run build
npm test

cd ..\frontend
npm install
npm run build
```

### 3. Launch the Full Application (Single Command)
```powershell
cd ..\backend
npm start
```
Open **[http://localhost:4000](http://localhost:4000)** (the Express backend serves the built React UI at `/` and exposes live Rust + Stellar Protocol 30 Testnet APIs under `/api/*`).

*(For live frontend HMR during development, run `npm run dev` in `frontend/` at `http://localhost:5173` while `backend` runs on port `4000`.)*

### 4. Run Live Stellar Protocol 30 Testnet E2E Checks
```powershell
cd backend
npm run test:testnet
```

---

## Architecture & Repository Layout

```text
AIRTRACE-RESPONSE/
├── verifier/                       # Stellar Protocol 30 Soroban workspace (soroban-sdk 30.1.0)
│   └── contracts/
│       ├── groth16-verifier/       # RISC Zero 3.2.0 BN254 Groth16 verifier (build.rs -> 0x2f34b762)
│       ├── risc0-router/           # Selector-based verifier router
│       ├── emergency-stop/         # Guardian pause wrapper
│       ├── timelock/               # OpenZeppelin bb10b0a5 TimelockController
│       └── incident-registry/      # AirtraceIncidentRegistry (canonical ATJRNLV1 + replay + image_id allowlist)
├── prover/                         # Deterministic Rust compute & RISC Zero 3.2.0 host/guest workspace
│   ├── core/                       # #![no_std] fixed-point PM2.5 evaluator & 123B ATJRNLV1 codec
│   ├── cli/                        # Native airtrace-eval CLI (zero C deps, runs exact airtrace-core)
│   ├── methods/guest/              # RISC Zero 3.2.0 guest ELF (pinned risc0-zkvm = "=3.2.0")
│   ├── host/                       # Remote Groth16 prover host (features = ["disable-dev-mode"])
│   └── fixtures/                   # Committed sample_pm25_incident.json dataset
├── backend/                        # Express + TypeScript API, Rust evaluator bridge, Stellar Testnet client
│   └── db/schema.sql               # PostgreSQL reference schema (local dev uses backend/data/store.json)
├── frontend/                       # React + TypeScript + Vite Responder & Verification Console
├── .github/workflows/              # Free-runner GitHub Actions RISC Zero 3.2.0 Groth16 workflow (manual trigger)
└── docs/                           # Audits, compatibility specs, Testnet deployment log, demo script
```

---

## Cryptographic Security & Honest Status

- **RISC Zero `3.2.0` Mandatory Baseline:** Verifier parameters are pinned to trusted setup `2026-12-01.1` (`selector 0x2f34b762`, derived by `build.rs`). Obsolete vulnerable selectors (`<= 3.1.0`, including `0x73c457ba`) are **actively rejected live on Testnet** (`Error(Contract, #7)` on Router / `Error(Contract, #3)` on Groth16Verifier).
- **Zero Mock or Dev-Mode Proofs:** `prover/host` enforces `risc0-zkvm` feature `disable-dev-mode` at compile time and runtime checks; `RiscZeroMockVerifier` is not deployed on Testnet.
- **Current Groth16 Proving Status:** Because local Groth16 STARK-to-SNARK proving requires a Linux `x86_64` AVX2+ machine with `16–32 GB` RAM (this dev workstation has `7.88 GB` RAM and `AVX2 = False`) and hackathon cloud spending was kept at `$0.00`, newly anchored Testnet incidents are honestly tagged **`ProofStatus::AwaitingGroth16Proof` (`0`)** until a genuine remote Groth16 seal is attached via `attach_verified_proof` (using `.github/workflows/prover-groth16.yml` or `docs/PHASE_2B_RUNBOOK.md`).
- **Mainnet Gate:** Upstream [NethermindEth/stellar-risc0-verifier](https://github.com/NethermindEth/stellar-risc0-verifier) (Apache-2.0) is **unaudited**. Mainnet deployment is strictly prohibited prior to positive remote Groth16 Testnet verification and an independent security audit.

---

## Documentation Index

- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — 3–4 minute live hackathon demo & Q&A script
- [docs/TESTNET_DEPLOYMENT.md](docs/TESTNET_DEPLOYMENT.md) — All 5 live Stellar Protocol 30 Testnet contract IDs, tx hashes & CLI verification commands
- [docs/PHASE_2B_REPORT.md](docs/PHASE_2B_REPORT.md) — Phase 2B execution report, free-prover investigation, honest limitations & next steps
- [docs/PHASE_2B_RESULTS.md](docs/PHASE_2B_RESULTS.md) — Verbatim automated test & live Testnet E2E verification results
- [docs/PHASE_2B_RUNBOOK.md](docs/PHASE_2B_RUNBOOK.md) — Remote RISC Zero `3.2.0` Groth16 proving & teardown runbook
- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) & [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Protocol specification, trust boundaries & architecture
- [docs/PHASE_2A_REPORT.md](docs/PHASE_2A_REPORT.md), [docs/VERIFIER_ADAPTATION.md](docs/VERIFIER_ADAPTATION.md), [docs/PROOF_PIPELINE.md](docs/PROOF_PIPELINE.md), [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) — Verifier adaptation & deterministic pipeline documentation
- [docs/PHASE_0_AUDIT.md](docs/PHASE_0_AUDIT.md), [docs/PHASE_1_REPORT.md](docs/PHASE_1_REPORT.md), [docs/PROOF_COMPATIBILITY.md](docs/PROOF_COMPATIBILITY.md), [docs/REMOTE_PROVER_PLAN.md](docs/REMOTE_PROVER_PLAN.md) — Early phase audits & cryptographic compatibility
- [AGENTS.md](AGENTS.md) — Mandatory engineering & security rules

---

## Upstream Attribution

- [NethermindEth/stellar-risc0-verifier](https://github.com/NethermindEth/stellar-risc0-verifier) — Apache-2.0 License
- [risc0/risc0](https://github.com/risc0/risc0) & [risc0/risc0-ethereum](https://github.com/risc0/risc0-ethereum) — Apache-2.0 / GPL-3.0 (`Groth16Verifier.sol`)
- [OpenZeppelin/stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) — MIT License
