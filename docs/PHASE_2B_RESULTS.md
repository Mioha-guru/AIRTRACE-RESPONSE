# AIRTRACE RESPONSE — Phase 2B Build & Test Verification Results

**Recorded:** `2026-12-25`  
**Environment:** Windows 10 Pro (`x86_64`), `rustc 1.100.1`, `cargo 1.100.1`, `stellar-cli 30.1.0`, `node v20.18.1`, `npm 10.8.2`  
**Network Tested:** Stellar Protocol 30 Testnet (`https://soroban-testnet.stellar.org`, verified ledgers `6418884`–`6432163`)

---

## 1. Automated Test & Build Summary

| Layer | Command Executed | Actual Result | Notes |
| :--- | :--- | :--- | :--- |
| **Soroban Verifier Stack (Phase 2A baseline)** | `cargo test` across `timelock`, `risc0-router`, `emergency-stop`, `groth16-verifier`, `mock-verifier`, `build-utils` | **77 passed, 0 failed, 1 ignored** | Ignored test is real-proof gate awaiting remote prover seal |
| **Soroban `AirtraceIncidentRegistry` Contract** | `RUSTFLAGS="-C link-arg=-Wl,--exclude-all-symbols" cargo test -p incident-registry -- --nocapture` | **4 passed, 0 failed** (`0.58s`, exit `0`) | Tests anchoring, replay block (`#100`), malformed journal (`#104`), unallowlisted `image_id` (`#103`), obsolete `0x73c457ba` & forged `0x2f34b762` rejection via live `Router → EmergencyStop → Groth16Verifier` |
| **Soroban `incident_registry.wasm` Build** | `stellar contract build --package incident-registry` | **PASS** (`exit 0`, `20,385 B` optimized) | SHA-256 `d2d56b9c9695e78d6d2e4ecf45d490ecef975d3048cc983a5ca47470451088e5`; 14 exported functions |
| **Deterministic Rust Core (`airtrace-core`)** | `cargo test -p airtrace-core --locked` | **7 passed, 0 failed** (`exit 0`) | `#![no_std]`, `#![forbid(unsafe_code)]`, 0 floats |
| **Native Rust Evaluator CLI (`airtrace-eval`)** | `cargo build --release -p airtrace-eval` + run on `prover/fixtures/sample_pm25_incident.json` | **PASS** (`exit 0`) | Output: `Warning`, `mean_pm25_x100=3328`, `max_pm25_x100=5120`, `dataset_commitment=dfdc6b64...`, `journal_digest=9cc78c0d...`, `123 B` canonical `ATJRNLV1` |
| **Backend TypeScript Check** | `cd backend && npm run build` (`tsc --noEmit`) | **PASS** (`exit 0`) | 0 TypeScript errors |
| **Backend API Unit Tests** | `cd backend && npm test` (`tsx --test tests/api.test.ts`) | **3 passed, 0 failed** (`1.67s`, exit `0`) | Verifies `/api/presets`, `/api/evaluate` (exact SHA-256 commitments, Policy v1 vs v2 delta, `TimestampsNotMonotonic` rejection), `/api/incidents` local store |
| **Frontend Production Build** | `cd frontend && npm run build` (`tsc && vite build`) | **PASS** (`exit 0`, `6.20s`) | `dist/index.html` `0.45 kB`, CSS `5.79 kB`, JS `175.60 kB` (`54.46 kB` gzip) |
| **Live Stellar Protocol 30 Testnet E2E Suite** | `cd backend && npm run test:testnet` (`tsx tests/testnet-e2e.ts`) | **7/7 live checks PASSED** (`exit 0`) | See verbatim evidence below |

---

## 2. Verbatim Live Stellar Protocol 30 Testnet E2E Evidence (`npm run test:testnet`)

1. **`GET /api/health`:**
   - `{"healthy":true,"latestLedger":6432160,"protocolVersion":30,"rpcUrl":"https://soroban-testnet.stellar.org"}`
2. **`GET /api/verifier-status` (Live On-Chain RPC Calls):**
   - `Groth16Verifier.selector()` = `"2f34b762"`
   - `Groth16Verifier.version()` = `"3.2.0"`
   - `Router.get_verifier_by_selector(2f34b762)` = `"CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2"`
   - `IncidentRegistry.incident_count()` = `0` (prior to anchor)
3. **`POST /api/incidents` (Live Signed Testnet Anchor of Committed Fixture):**
   - HTTP `201`
   - `incident_id_hex`: `02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561`
   - `dataset_commitment_hex`: `dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a76`
   - `policy_commitment_hex`: `86dea5a9383960bf10d172573f37e12b4c4d45b6b90edefcd8630eba18835625`
   - `journal_digest_hex`: `9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210`
   - `proof_status`: `"AWAITING_GROTH16_PROOF"`
   - Live Anchor Tx Hash: `1bd1d0607230d186651743a0b38c184bcc81a649dad2d698710569268803072f` (ledger `6432163`)
4. **Live On-Chain Replay Protection (`POST /api/incidents` duplicate):**
   - HTTP `409` (`INCIDENT_ALREADY_ON_CHAIN`)
   - Soroban error: `Error(Contract, #100) — RegistryError::IncidentAlreadyExists (replay blocked)`
5. **Live On-Chain Readback (`AirtraceIncidentRegistry.get_incident`):**
   - Returned exact on-chain struct: `severity: 2`, `incident_triggered: true`, `mean_pm25_x100: 3328`, `max_pm25_x100: 5120`, `reading_count: 6`, `proof_status: 0` (`AwaitingGroth16Proof`), `recorded_ledger: 6432163`, `verified_image_id: null`, `verified_selector: null`.
6. **Live On-Chain Negative Proof & Selector Rejection Checks (`POST /api/verify-proof`):**
   - **Router `0x73c457ba` (obsolete vulnerable selector):** HTTP `422` → `Error(Contract, #7) — VerifierError::SelectorUnknown`
   - **Direct `Groth16Verifier` `0x73c457ba`:** HTTP `422` → `Error(Contract, #3) — VerifierError::InvalidSelector`
   - **Router forged `0x2f34b762` seal (live BN254 pairing check):** HTTP `422` → `Error(Contract, #0) — VerifierError::InvalidProof`
   - **Registry unallowlisted `image_id`:** HTTP `422` → `Error(Contract, #103) — RegistryError::ImageIdNotAllowed`
7. **Built React UI Serving (`GET /`):**
   - HTTP `200`, served production `frontend/dist/index.html` cleanly.
