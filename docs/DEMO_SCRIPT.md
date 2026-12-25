# AIRTRACE RESPONSE — Hackathon Live Demo Script (3–4 Minutes)

## 0. Launch Locally (1 Command)

From `C:\Projects\AIRTRACE-RESPONSE`:

```powershell
cd backend
npm start
```

Open **`http://localhost:4000`** in Chrome/Edge. *(The backend serves the built React production UI directly at `/` and proxies live Rust `airtrace-eval` + Stellar Protocol 30 Testnet calls under `/api/*`.)*

---

## 1. Problem & Architecture Framing (30 seconds)

- **Problem:** When environmental monitoring systems issue air-quality hazard alerts (e.g., PM2.5 plumes), responders and communities cannot independently verify whether alerts came from deterministic threshold rules on unaltered telemetry or arbitrary off-chain scripts.
- **Solution:** **AIRTRACE RESPONSE** combines:
  1. A `#![no_std]` fixed-point **Rust deterministic evaluation core** (`airtrace-core`, zero floating-point drift) compiled for **RISC Zero `3.2.0`**,
  2. A **BN254 Groth16 verifier stack** adapted for **Stellar Protocol 30** (native BN254 host functions, selector **`0x2f34b762`**, patched against `<= 3.1.0` proof-forgery advisories, governed by an OpenZeppelin **TimelockController** + **EmergencyStop**),
  3. An on-chain **`AirtraceIncidentRegistry`** enforcing canonical `ATJRNLV1` journal structure, `image_id` allowlisting, replay protection, and strict separation between unverified commitments and Groth16-verified incidents.

---

## 2. Live Demo Walkthrough (2.5 minutes)

### Step A — Deterministic Rust Evaluation & Policy Commitment Sensitivity (Tab 1: *Telemetry & Policy Lab*)
1. Select **"Committed Fixture — Bay Area PM2.5 Plume (Policy v1 → Warning)"** and click **Evaluate Deterministically (Rust)**.
   - Show the deterministic Rust output: **Severity `WARNING`**, Mean `33.28 ug/m3`, Peak `51.20 ug/m3`, SHA-256 `dataset_commitment` (`dfdc6b64...`), `policy_commitment` (`86dea5a9...`), `journal_digest` (`9cc78c0d...`), and exact 123-byte `ATJRNLV1` hex.
2. Click **Policy v2** and re-evaluate:
   - Point out that **`dataset_commitment` stays bit-identical** while **`policy_commitment` and `journal_digest` change deterministically**.
3. Select **"Invalid Telemetry Rejection Demo (Non-Monotonic Timestamp)"** and click **Evaluate Deterministically (Rust)**:
   - Show the real Rust rejection: `ValidationError::TimestampsNotMonotonic(1)`.

### Step B — Live Stellar Protocol 30 Testnet Anchoring & Replay Protection (Tab 1 → Tab 2)
1. Select **"Industrial Critical Spike (Policy v2 → Critical)"** (or edit a sensor reading) and click **Anchor Commitment on Stellar Testnet**.
2. Show the **real signed Stellar Testnet transaction hash** and open the clickable **Stellar Expert** link.
3. Click **Anchor Commitment on Stellar Testnet** a second time on the exact same payload:
   - Show live on-chain **replay protection** firing (`RegistryError::IncidentAlreadyExists #100`).
4. Open **Tab 2 (*Incident Registry*)**, click the anchored incident row, and show the live **`AirtraceIncidentRegistry.get_incident`** JSON returned directly from Stellar Protocol 30 Testnet — explicitly labeled **`Awaiting Groth16 Proof`** (zero fake proofs!).

### Step C — Live On-Chain Security Rejection Proofs (Tab 3: *Live Testnet Verifier & Security Console*)
1. Click **Query Live On-Chain** to display live RPC responses directly from our deployed Testnet contracts:
   - `Groth16Verifier.selector()` = **`0x2f34b762`**
   - `Groth16Verifier.version()` = **`3.2.0`**
   - `Router.get_verifier_by_selector(0x2f34b762)` = `CBIRBJ5O...` (`EmergencyStop`)
2. Click **Test Vulnerable Selector `0x73c457ba` (Router)**:
   - Show live on-chain rejection: **`Error(Contract, #7) — VerifierError::SelectorUnknown`** (proving vulnerable RISC Zero `<= 3.1.0` receipts cannot pass).
3. Click **Test Forged `0x2f34b762` Seal (InvalidProof)**:
   - Show live on-chain BN254 pairing rejection: **`Error(Contract, #0) — VerifierError::InvalidProof`**.

---

## 3. Honest Judge Q&A (30 seconds)

- **"Did you generate a real Groth16 proof on this laptop?"**
  - *"No — and we intentionally refused to fake one with dev mode or mock verifiers. RISC Zero `3.2.0` Groth16 shrink-wrapping requires an `x86_64` AVX2+ Linux machine with 16–32 GB RAM, while this dev machine is a 7.88 GB non-AVX2 laptop and we kept hackathon spend at `$0`. Instead, we adapted and deployed the real `3.2.0` BN254 verifier (`0x2f34b762`) and Incident Registry live on Stellar Protocol 30 Testnet, locked `disable-dev-mode` into the Rust prover, explicitly tag anchored incidents as `AwaitingGroth16Proof` on-chain, and prepared a pinned remote prover runbook and GitHub Actions workflow so a genuine seal can be attached to any anchored incident with one transaction."*
- **"Does ZK prove the physical PM2.5 sensor wasn't lying?"**
  - *"No — ZK proves deterministic execution of the audited threshold policy over the committed dataset (`dataset_commitment`). Physical sensor authenticity is a separate input-provenance layer (signed sensor feeds), explicitly documented in our trust-boundary model."*
