# AIRTRACE RESPONSE

**Proof-Backed Environmental Incident Intelligence & Verification Protocol on Stellar Protocol 30**

AIRTRACE RESPONSE evaluates environmental PM2.5 hazard telemetry using a deterministic, `#![no_std]` fixed-point **Rust** computation core (`airtrace-core`), generates **genuine RISC Zero `3.2.0` BN254 Groth16 zero-knowledge proofs** (`trusted setup 2026-12-01.1`, selector `0x2f34b762`), and verifies them on **Stellar Soroban (Protocol 30)** through an adapted verifier stack governed by OpenZeppelin `TimelockController` + `EmergencyStop` and an on-chain `AirtraceIncidentRegistry`.

- **GitHub Repository:** https://github.com/Mioha-guru/AIRTRACE-RESPONSE
- **Live Public Application (Render Free Tier):** https://airtrace-response.onrender.com
  - Direct **Environmental Truth Challenge:** https://airtrace-response.onrender.com/challenge
  - Live Health & Protocol 30 Status: https://airtrace-response.onrender.com/api/health
- **Total Infrastructure Cost:** **`$0.00`** (GitHub Actions free `ubuntu-latest` prover + Stellar Testnet Friendbot + Render Free Docker tier)

---

## Verified Genuine RISC Zero `3.2.0` Groth16 Proof on Live Stellar Protocol 30 Testnet

A **real, non-mock, non-dev-mode RISC Zero `3.2.0` BN254 Groth16 proof** of `prover/fixtures/sample_pm25_incident.json` was generated on GitHub Actions free `ubuntu-latest` (`x86_64`, AVX2 + `sha_ni`, 15 GiB RAM + 12 GiB swap, `11m54s`, **run [`51934505275`](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/runs/51934505275)**) and **cryptographically verified live on Stellar Protocol 30 Testnet**:

| Milestone | Verified Evidence |
| :--- | :--- |
| **Compiled Guest `image_id`** | `a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d` |
| **Canonical Journal Digest (`SHA-256`)** | `9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210` (`123 B` `ATJRNLV1`, `Warning`, peak `51.20 ug/m3`) |
| **260-Byte Groth16 Seal Selector** | `0x2f34b762` (`RISC Zero 3.2.0`, trusted setup `2026-12-01.1`, zero mocks) |
| **Case A1 — Live `RiscZeroVerifierRouter.verify()` Accepted** | Tx [`7dad585b...cd374b80`](https://stellar.expert/explorer/testnet/tx/7dad585bc8670c44611058725c899bf37015bfa729266db3d7e8b66cdd374b80) → `Ok(())` |
| **Guest `image_id` Allowlisted on Registry** | Tx [`3b93347a...cd1332a6`](https://stellar.expert/explorer/testnet/tx/3b93347acad7e36215309c73e861ec6d1b5a84c493bcf679ec9c4302cd1332a6) (`ImageIdAllowlistUpdated`) |
| **Case A2 — Live Incident Upgraded to `VerifiedGroth16 (1)`** | Tx [`d35daf5e...139e3966`](https://stellar.expert/explorer/testnet/tx/d35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966) (`IncidentProofVerified`; on-chain `proof_status: 1`) |
| **Case B — Tampered Real Seal Rejected** | Live Router rejected: `HostError: Error(Crypto, InvalidInput): bn254 G1: point not on curve` |
| **Case C — Tampered Journal Digest Rejected** | Live Router rejected: `HostError: Error(Contract, #0)` (`VerifierError::InvalidProof`) |
| **Case D — Obsolete Vulnerable Selector (`0x73c457ba`) Rejected** | Live Router: `Error(Contract, #7)` (`SelectorUnknown`) · Direct Verifier: `Error(Contract, #3)` (`InvalidSelector`) |

Portable public proof artifact (zero secrets): [docs/evidence/sample_pm25_groth16_proof_3_2_0.json](docs/evidence/sample_pm25_groth16_proof_3_2_0.json).

---

## Live Stellar Protocol 30 Testnet Deployment (Testnet Only — Zero Mock Verifiers)

| Contract | Live Stellar Testnet Contract ID | Role |
| :--- | :--- | :--- |
| **`TimelockController`** | [`CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4`](https://stellar.expert/explorer/testnet/contract/CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4) | Governs verifier router updates (`min_delay=0` on Testnet; `120960` ledgers on Mainnet) |
| **`RiscZeroVerifierRouter`** | [`CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6`](https://stellar.expert/explorer/testnet/contract/CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6) | Dispatches `0x2f34b762` → `EmergencyStop`; rejects obsolete selectors |
| **`RiscZeroVerifierEmergencyStop`** | [`CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2`](https://stellar.expert/explorer/testnet/contract/CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2) | Guardian circuit-breaker proxy wrapping Groth16 verifier |
| **`RiscZeroGroth16Verifier`** | [`CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK`](https://stellar.expert/explorer/testnet/contract/CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK) | Stateless BN254 Groth16 verifier (`selector() == 2f34b762`, `version() == 3.2.0`) |
| **`AirtraceIncidentRegistry`** | [`CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO`](https://stellar.expert/explorer/testnet/contract/CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO) | Canonical `ATJRNLV1` parser, `image_id` allowlist, replay protection, honest `ProofStatus` (`0` → `1`) |

See [docs/TESTNET_DEPLOYMENT.md](docs/TESTNET_DEPLOYMENT.md) for every Wasm hash, upload tx, deploy tx, governance tx, and reproducible CLI command.

---

## Platform Experience (9 Navigable Routes)

The React + TypeScript scientific console (`frontend/`) serves nine direct-linkable routes from the Express server (SPA fallback enabled):

| Route | Module | Capability |
| :--- | :--- | :--- |
| `/` | **Platform Overview** | Live Stellar Protocol 30 status, verified Groth16 proof banner, 3-stage pipeline |
| `/challenge` | **The Environmental Truth Challenge** | Guided 6-step hands-on experiment: Rust evaluation → `+0.01 ug/m3` covert tamper avalanche → Policy v1 vs v2 delta → live Stellar `VerifiedGroth16` readback → live BN254 Groth16 acceptance → live tamper & `0x73c457ba` rejections |
| `/intelligence` | **Global Intelligence Centre** | Interactive SVG geospatial coordinate map (`US-CA-BAY`, `NG-LA`, `NG-ABJ`) plotting recorded Testnet & demonstration datasets with explicit non-live-network provenance banner |
| `/telemetry` | **Telemetry Laboratory** | Interactive PM2.5 sensor editor, live SVG threshold chart, native Rust `airtrace-eval`, and Stellar Testnet anchoring |
| `/policy` | **Policy Simulator** | Side-by-side Policy A vs Policy B comparison via `POST /api/compare-policies` proving identical `dataset_commitment` with distinct `policy_commitment` & `journal_digest` |
| `/incidents` & `/incidents/:id` | **Incident Explorer** | Searchable, filterable incident table with direct deep links and live `AirtraceIncidentRegistry.get_incident` Soroban readback |
| `/verify` | **Proof Verification Centre** | 1-click loader for the genuine Run `51934505275` RISC Zero `3.2.0` proof (`GET /api/evidence/verified-proof`), live BN254 verification console, and trust-boundary matrix |
| `/security` | **Security Command Centre** | Live 5-contract governance inspector (`Timelock → Router → EmergencyStop → Groth16Verifier` + `Registry`) and interactive 5-attack Red-Team Rejection Suite |
| `/architecture` | **Global Impact & Architecture** | Environmental accountability rationale, Stellar Protocol 30 BN254 CPU/RAM budget breakdown (`8.07%` CPU / `0.52%` RAM), and trust boundaries |

---

## Quick Start — Run Locally or Deploy Free on Render

### Option 1: Public Deployment on Render Free Tier (`$0`)
See [docs/RENDER_DEPLOYMENT.md](docs/RENDER_DEPLOYMENT.md) for exact dashboard steps using [Dockerfile](Dockerfile) and [render.yaml](render.yaml).
- Runs in **Read-Only & Live Simulation Mode** by default with **zero private keys mounted** (`STELLAR_NETWORK=testnet` hard-locked; Mainnet throws a fatal startup error).
- Optional authenticated Testnet writes require `STELLAR_SECRET_KEY` (Testnet-only) + `AIRTRACE_WRITE_TOKEN` (timing-safe verified) and are sliding-window rate-limited (`10 tx/hr/IP`).
- Expensive Groth16 proving is **never** executed inside the web server; it runs off-server via [`.github/workflows/prover-groth16.yml`](.github/workflows/prover-groth16.yml) or [docs/PHASE_2B_RUNBOOK.md](docs/PHASE_2B_RUNBOOK.md).

### Option 2: Run Locally
```powershell
# 1. Build native deterministic Rust evaluator (zero C compiler needed)
cd prover && cargo build --release -p airtrace-eval

# 2. Build & test backend + build React frontend
cd ..\backend && npm install && npm run build && npm test
cd ..\frontend && npm install && npm run build

# 3. Launch full app at http://localhost:4000
cd ..\backend && npm start
```

---

## Security & Known Limitations

1. **Strict RISC Zero `3.2.0` Baseline:** Verifier parameters pin trusted setup `2026-12-01.1` (`0x2f34b762`, derived by `build.rs`). Vulnerable `<= 3.1.0` selectors (`0x73c457ba`, `0x8b38038c`, `0xe71e6620`) are rejected on-chain. `prover/host` enforces `disable-dev-mode` at compile time and runtime.
2. **Off-Server Proving Latency:** Generating a new Groth16 proof on GitHub's free 4-vCPU runner takes ~12 minutes (including cold build). Newly anchored incidents created directly in the web UI carry `ProofStatus::AwaitingGroth16Proof (0)` until a genuine seal is attached via `attach_verified_proof` (upgrading to `ProofStatus::VerifiedGroth16 (1)`, as demonstrated on incident `02a25470...`).
3. **Ephemeral Render Disk vs On-Chain Ledger:** Render free tier resets local `/tmp/airtrace-data/store.json` on sleep/redeploy; permanent incident records live on Stellar Testnet (`AirtraceIncidentRegistry`) and re-hydrate automatically. Optional PostgreSQL DDL is provided in [backend/db/schema.sql](backend/db/schema.sql).
4. **Physical Sensor Trust Boundary:** ZK proofs guarantee deterministic computation of `airtrace-core` over `dataset_commitment` under `policy_commitment`; authenticating physical sensor hardware requires signed telemetry inputs.
5. **Mainnet Gate:** Upstream [NethermindEth/stellar-risc0-verifier](https://github.com/NethermindEth/stellar-risc0-verifier) (Apache-2.0) is **unaudited**. Mainnet deployment is strictly disabled (`STELLAR_NETWORK=testnet` enforced) pending an independent security audit and multi-sig Timelock setup (`120960` ledgers).

---

## Documentation Index

- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — 3-minute live hackathon demo & judge Q&A script
- [docs/RENDER_DEPLOYMENT.md](docs/RENDER_DEPLOYMENT.md) — Render Free-Tier (`$0`) multi-stage Docker deployment guide
- [docs/TESTNET_DEPLOYMENT.md](docs/TESTNET_DEPLOYMENT.md) — All 5 live Stellar Testnet contracts, governance & Groth16 verification tx hashes
- [docs/PHASE_2B_REPORT.md](docs/PHASE_2B_REPORT.md) & [docs/PHASE_2B_RESULTS.md](docs/PHASE_2B_RESULTS.md) — Complete Phase 2B evidence, test matrix & verification logs
- [docs/evidence/sample_pm25_groth16_proof_3_2_0.json](docs/evidence/sample_pm25_groth16_proof_3_2_0.json) — Portable verified RISC Zero `3.2.0` Groth16 proof artifact (run `51934505275`)
- [docs/PHASE_2B_RUNBOOK.md](docs/PHASE_2B_RUNBOOK.md), [docs/VERIFIER_ADAPTATION.md](docs/VERIFIER_ADAPTATION.md), [docs/PROOF_PIPELINE.md](docs/PROOF_PIPELINE.md), [docs/PROOF_COMPATIBILITY.md](docs/PROOF_COMPATIBILITY.md) — Deep technical & cryptographic specs
- [AGENTS.md](AGENTS.md) — Engineering & cryptographic security mandate
