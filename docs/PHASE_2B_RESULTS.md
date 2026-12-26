# AIRTRACE RESPONSE — Final Build, Security & Live Verification Results

**Date:** `2026-12-26`  
**Network:** Stellar Protocol 30 Testnet (`https://soroban-testnet.stellar.org`)  
**Total Cloud / Network Cost:** `$0.00`

---

## 1. Complete Verification & Test Matrix

| Layer | Command / Execution | Actual Result |
| :--- | :--- | :--- |
| **Genuine RISC Zero `3.2.0` Groth16 Proving** | GitHub Actions Run [`51934505275`](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/runs/51934505275) (`ubuntu-latest`, `avx2`, 15 GiB RAM + 12 GiB swap, NO dev mode) | **PASS** (`11m54s`, exit `0`; `selector=0x2f34b762`, `260 B` seal, `image_id=a06a9a01...`, `journal_digest=9cc78c0d...`) |
| **Live Testnet Case A1 (Valid Real Proof → Router)** | `stellar contract invoke --send=yes --id CDNV3N... -- verify` | **ACCEPTED (`Ok(())`)** — Tx [`7dad585b...cd374b80`](https://stellar.expert/explorer/testnet/tx/7dad585bc8670c44611058725c899bf37015bfa729266db3d7e8b66cdd374b80) |
| **Live Testnet Case A2 (Allowlist + `attach_verified_proof`)** | `set_image_id_allowed` + `attach_verified_proof` on `AirtraceIncidentRegistry` (`CBTSZ2...`) | **ACCEPTED (`proof_status: 1` `VerifiedGroth16`)** — Txs [`3b93347a...`](https://stellar.expert/explorer/testnet/tx/3b93347acad7e36215309c73e861ec6d1b5a84c493bcf679ec9c4302cd1332a6) & [`d35daf5e...`](https://stellar.expert/explorer/testnet/tx/d35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966) |
| **Live Testnet Case B (Tampered Real Seal)** | 1 nibble flipped in real 260B seal body on `Router` | **REJECTED** — `HostError: Error(Crypto, InvalidInput): bn254 G1: point not on curve` |
| **Live Testnet Case C (Tampered Journal Digest)** | 1 nibble flipped in `journal_digest` (`9cc7...` → `0cc7...`) with valid real seal on `Router` | **REJECTED** — `HostError: Error(Contract, #0)` (`VerifierError::InvalidProof`) |
| **Live Testnet Case D (Obsolete Selector `0x73c457ba`)** | Real seal body prefixed with `73c457ba` on `Router` & `Groth16Verifier` | **REJECTED** — Router `Error(Contract, #7)` (`SelectorUnknown`); Direct Verifier `Error(Contract, #3)` (`InvalidSelector`) |
| **Soroban `groth16-verifier` Unit Tests** | `cargo test -p groth16-verifier -- --nocapture` (real `3.2.0` proof test un-ignored!) | **7 passed, 0 failed, 0 ignored** |
| **Soroban `incident-registry` Unit Tests** | `cargo test -p incident-registry` | **4 passed, 0 failed** |
| **Soroban Remaining Verifier Stack (Phase 2A)** | `timelock` (31), `risc0-router` (25), `emergency-stop` (8), `mock-verifier` (4), `build-utils` (3) | **71 passed, 0 failed** |
| **Deterministic Core (`airtrace-core`)** | `cargo test -p airtrace-core --locked` | **7 passed, 0 failed** |
| **Backend Build & Security/API Tests** | `cd backend && npm run build && npm test` | **7 passed, 0 failed** (Rust eval, policy comparison, verified-proof loader, local store, HTTP security headers, `401` unauthorized write, `403` read-only mode, `429` rate limit) |
| **Production Runtime & Mainnet Lockout Check** | `STELLAR_NETWORK=mainnet node backend/dist/server.js` + `NODE_ENV=production RENDER=true node backend/dist/server.js` | Mainnet hard-aborted (`exit 1`); Render read-only mode booted (`GET /api/health` & `GET /` `HTTP 200`) |
| **Frontend Production Build** | `cd frontend && npm run build` (`tsc && vite build`) | **PASS** (`exit 0`, `264.72 kB` JS / `77.82 kB` gzip across 9 routes) |
| **Live Public Render Deployment E2E** | `https://airtrace-response.onrender.com` (Docker, Oregon, Free Tier, commit `4a97fdd`) | **PASS** — `GET /api/health` (`protocol=30`, `mainnet_disabled=true`, `signing_configured=false`); all 10 routes `HTTP 200`; native Linux Rust `airtrace-eval` (`Warning`, `9cc78c0d...`); live Testnet sync (`02a25470...` `VERIFIED_GROTH16`, `2f34b762`); live BN254 Groth16 accept (`accepted=true`); live tampered digest rejected (`Error(Contract, #0)`); live `0x73c457ba` rejected (`Error(Contract, #7)`); write endpoint blocked (`HTTP 403`) |
