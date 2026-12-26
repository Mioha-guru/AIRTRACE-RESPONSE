# AIRTRACE RESPONSE — Hackathon Live Demo Script (3 Minutes)

## 0. Launch (Live Public Render URL or Local Single Command)

- **Live Public App (Render Free Tier):** **https://airtrace-response.onrender.com** (note: free-tier container wakes in ~30–50s after 15 min idle — open 1 minute before presenting).
- **Or Locally:** `cd backend && npm start` → open **`http://localhost:4000`**.

---

## 1. Platform Overview & Verified Milestone (`/`, 30 seconds)
- Point to the live top telemetry bar (**Stellar Testnet P30**, live ledger `#643xxxx`, **Verifier `0x2f34b762`**, **Rust `airtrace-core #![no_std]`**) and the emerald banner showing our genuine RISC Zero `3.2.0` Groth16 proof verified on Stellar Testnet (tx [`d35daf5e...`](https://stellar.expert/explorer/testnet/tx/d35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966), `$0.00` total cost).
- Click **Start Environmental Truth Challenge** (`/challenge`).

## 2. Signature Experience — The Environmental Truth Challenge (`/challenge`, 90 seconds)
1. **Step 1 (Evaluate Plume):** Run native Rust `airtrace-eval` on the committed Bay Area PM2.5 fixture → `WARNING`, `dataset_commitment=dfdc6b64...`, `journal_digest=9cc78c0d...`.
2. **Step 2 (Tamper +0.01 ug/m3):** Mutate reading #1 from `14.20` to `14.21 ug/m3` → watch `dataset_commitment` completely avalanche, proving covert data editing is cryptographically detectable.
3. **Step 3 (Compare Policy v1 vs v2):** Prove `dataset_commitment` stays bit-identical while `policy_commitment` and `journal_digest` change.
4. **Step 4 (Read Stellar):** Fetch live `AirtraceIncidentRegistry.get_incident(02a25470...)` directly from Stellar Testnet → **`proof_status: 1` (`VerifiedGroth16`)**, `verified_selector: "2f34b762"`.
5. **Step 5 (Verify Groth16 Live):** Run live BN254 verification of our genuine 260-byte seal on `RiscZeroVerifierRouter` → **`ACCEPTED (Ok(()))`**.
6. **Step 6 (Attack Rejections):** Execute both live attacks → Tampered Journal Digest rejected with `Error(Contract, #0) InvalidProof`, Obsolete `0x73c457ba` rejected with `Error(Contract, #7) SelectorUnknown`.

## 3. Geospatial & Security Deep Dive (`/intelligence` → `/security`, 60 seconds)
- Open **Global Intelligence Centre** (`/intelligence`) to show the geospatial coordinate map and PM2.5 threshold chart (explicitly noting recorded Testnet & demonstration datasets, never fabricating live global sensors).
- Open **Security Command Centre** (`/security`) to display all 5 live Stellar Protocol 30 Testnet contracts (`Timelock → Router → EmergencyStop → Groth16Verifier` + `Registry`), Mainnet lockout, write-token/rate-limit protection, and explicit trust boundaries (sensor provenance & Mainnet audit gate).
