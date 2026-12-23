# AIRTRACE RESPONSE — Project Specification

**Version:** 0.1.0 (Phase 1 Baseline)  
**Target Networks:** Stellar Testnet (Development) → Stellar Mainnet (Post-Audit Production)

---

## 1. Problem Statement

Environmental incident reporting (air quality spikes, particulate/PM2.5/PM10 plumes, toxic gas emissions, industrial threshold breaches) frequently suffers from opaque off-chain analytics, unverifiable threshold calculations, and mutable records. Responders, regulators, and affected communities need a tamper-evident mechanism to verify that a specific environmental alert was deterministically derived from committed telemetry under an audited, open-source rule set.

## 2. Solution Overview

**AIRTRACE RESPONSE** pairs deterministic Rust environmental analysis inside **RISC Zero zkVM (`v3.2.0`)** with on-chain **BN254 Groth16 proof verification** on **Stellar Soroban (Protocol 30)**:

1. **Deterministic Ingestion & Evaluation:** Environmental telemetry batches are canonicalized and evaluated using deterministic fixed-point integer arithmetic (no IEEE-754 floating-point non-determinism) inside a compiled RISC Zero guest ELF.
2. **Cryptographic Proof Generation:** A remote Linux `x86_64` AVX2+ proving worker executes the guest on `r0vm 3.2.0` and compresses the STARK receipt into a 260-byte BN254 Groth16 seal (`risc0-zkvm 3.2.0`, trusted setup `2026-12-01.1`, selector `0x2f34b762`).
3. **On-Chain Verification & Immutable Record:** A Stellar Soroban incident contract calls the verified `RiscZeroVerifierRouter` → `EmergencyStop` → `RiscZeroGroth16Verifier` stack, enforces pinned `image_id` membership and replay protection, and records the verified incident summary and `journal_digest` on-chain.
4. **Operational Visibility:** A PostgreSQL-backed API service indexes submitted datasets, proof job states, and confirmed Stellar ledger transactions for a React + TypeScript responder dashboard.

---

## 3. Core Functional Requirements

### 3.1 Deterministic Environmental Compute (Guest)
- Pure deterministic integer / fixed-point arithmetic (e.g., scaled µg/m³ × 100, ppm × 1000, integer timestamps, integer micro-degree coordinates).
- Computes canonical SHA-256 commitment over the raw input telemetry payload (`input_digest`) so any verifier can tie the proof to the exact underlying dataset.
- Evaluates deterministic threshold rules (severity tier, exceedance count, spatial/temporal window summary).
- Commits a canonical, fixed-schema `IncidentJournal` to the RISC Zero journal; on-chain contracts receive `journal_digest = sha256(journal_bytes)`.

### 3.2 Cryptographic Proof System
- **Mandatory Version:** RISC Zero `3.2.0` (`risc0-zkvm 3.2.0`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`, `risc0-groth16` crate `3.0.7`, trusted setup `2026-12-01.1`).
- **Seal Format:** 260-byte `Groth16Seal` (`4-byte selector 0x2f34b762 || 256-byte BN254 proof A,B,C`) produced by `risc0-ethereum-contracts 3.2.0` `encode_seal()`.
- **No Mock Proofs:** Real Groth16 proofs only for all verification milestones and production paths.

### 3.3 Stellar Soroban Contracts
- **Verifier Stack:** Adapted from `NethermindEth/stellar-risc0-verifier` with `parameters.json` updated to RISC Zero `3.2.0` (`selector 0x2f34b762` derived by `build.rs`), using Stellar Protocol 30 native BN254 host functions.
- **AIRTRACE Incident Registry Contract *(Phase 2+)*:**
  - Stores admin-governed allowlist of approved guest `image_id` values.
  - Verifies `(seal, image_id, journal_digest)` through the `VerifierRouter`.
  - Rejects duplicate `incident_id` / `journal_digest` replay submissions.
  - Emits structured Soroban events and stores compact incident commitments on-chain.

### 3.4 Backend Proving & Indexing Service *(Phase 2+)*
- Accepts environmental dataset batches and dispatches proving jobs asynchronously to the remote Linux `x86_64` AVX2+ prover worker.
- Stores job status, raw/canonicalized dataset references, receipt artifacts (off-chain), and Stellar transaction hashes in PostgreSQL.
- Exposes read/write REST APIs for the frontend.

### 3.5 Responder Frontend *(Phase 2+)*
- React + TypeScript application displaying verified environmental incidents, Stellar transaction links, proof verification status (`selector`, `image_id`, `journal_digest`), and incident response workflows.

---

## 4. Non-Goals & Explicit Boundaries

- **No Token Creation:** AIRTRACE RESPONSE does not issue a speculative token or ICO/IDO contract.
- **No Local Proving on Constrained Dev Hardware:** Groth16 proving is explicitly architected for a remote Linux `x86_64` AVX2+ server (≥ 16–32 GB RAM).
- **Explicit Oracle/Sensor Trust Boundary:** The zkVM proof attests to *correct execution of the deterministic Rust rule set on the committed input payload* (`input_digest`). Authenticating raw physical sensors (hardware signing / signed agency feeds) is modeled as an input provenance layer that can be verified inside the guest when signed telemetry is available.

---

## 5. Phased Delivery Plan

| Phase | Objective | Gate |
| :--- | :--- | :--- |
| **Phase 0** | Environment & Technical Feasibility Audit | `docs/PHASE_0_AUDIT.md` (Done) |
| **Phase 1** | Secure Toolchain Init, RISC Zero `3.2.0` Baseline, Stellar Verifier Compatibility, Remote Prover Spec | `docs/PHASE_1_REPORT.md`, `docs/PROOF_COMPATIBILITY.md`, `docs/REMOTE_PROVER_PLAN.md` (Current) |
| **Phase 2** | Minimal End-to-End Real Groth16 PoC (`v3.2.0` proof generated on remote prover → verified on Stellar Protocol 30 Testnet) | Confirmed Testnet tx hash with real `0x2f34b762` proof |
| **Phase 3** | AIRTRACE Incident Contract, Backend Job Service + PostgreSQL, React + TypeScript Dashboard | End-to-end Testnet demo |
| **Phase 4** | Security Review, Hardening, Timelock/Multisig Governance Setup, Mainnet Readiness | Audit sign-off before any Mainnet deploy |
