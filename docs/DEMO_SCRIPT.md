# AIRTRACE RESPONSE — Hackathon Live Demo Script (3 Minutes)

## 0. Launch (Render Public URL or Local Single Command)

- **Render Public URL:** Open your deployed `https://<service>.onrender.com` (see [docs/RENDER_DEPLOYMENT.md](RENDER_DEPLOYMENT.md)).
- **Or Locally:** `cd backend && npm start` → open **`http://localhost:4000`**.

---

## 1. Problem & Verified Architecture (30 seconds)
- Environmental hazard alerts (PM2.5 plumes) rely on opaque off-chain scripts.
- **AIRTRACE RESPONSE** evaluates PM2.5 telemetry with a deterministic `#![no_std]` fixed-point Rust core (`airtrace-core`), generates **genuine RISC Zero `3.2.0` BN254 Groth16 proofs** (`0x2f34b762`), and verifies them live on **Stellar Protocol 30 Testnet** via an adapted OpenZeppelin Timelock + Router + EmergencyStop + Groth16Verifier + `AirtraceIncidentRegistry` stack.

## 2. Tab 1 — Deterministic Rust Telemetry & Policy Lab (45 seconds)
1. Click **Evaluate Deterministically (Rust)** on the committed Bay Area PM2.5 fixture → shows `WARNING`, mean `33.28` / peak `51.20 ug/m3`, 123-byte `ATJRNLV1` hex, and SHA-256 `journal_digest` (`9cc78c0d...`).
2. Switch to **Policy v2** and re-evaluate → `dataset_commitment` stays bit-identical while `policy_commitment` and `journal_digest` change deterministically.
3. Run **Invalid Telemetry Rejection Demo** → shows real Rust validation rejection (`TimestampsNotMonotonic`).

## 3. Tab 2 — Live On-Chain Verified Incident Registry (45 seconds)
1. Open **Tab 2 (*Incident Registry*)** and click the committed Bay Area incident (`02a25470...`) to inspect live on-chain state returned directly from `AirtraceIncidentRegistry.get_incident` on Stellar Protocol 30 Testnet:
   - Point out **`proof_status: 1` (`VerifiedGroth16`)**, `verified_selector: "2f34b762"`, and `verified_image_id: "a06a9a01..."` (upgraded via live tx `d35daf5e...`!).
   - Explain that any *newly* anchored incident starts honestly at `AwaitingGroth16Proof (0)` until proven off-server (never mocked!).

## 4. Tab 3 — Live On-Chain Groth16 Acceptance & Security Rejections (60 seconds)
1. Click **Query Live On-Chain** → shows live Stellar Testnet RPC returning `selector = 0x2f34b762`, `version = 3.2.0`, and `Router → EmergencyStop`.
2. Click **Load Genuine Verified RISC Zero 3.2.0 Proof (Run 51934505275)** → click **Verify on Stellar Testnet** → watch live BN254 pairing verification on Stellar Protocol 30 Testnet return **ACCEPTED**!
3. Click **Test Vulnerable Selector `0x73c457ba` (Router)** → live on-chain rejection **`Error(Contract, #7) SelectorUnknown`** (proving vulnerable RISC Zero `<= 3.1.0` receipts are blocked).
4. Click **Test Forged `0x2f34b762` Seal** → live on-chain rejection **`Error(Contract, #0) InvalidProof`**.
5. Close on security discipline: `$0` total cost, zero mocks, Mainnet disabled pending independent audit of upstream `stellar-risc0-verifier`.
