<div align="center">

# AIRTRACE RESPONSE

**Zero-Knowledge Environmental Incident Intelligence & Cryptographic Verification Protocol on Stellar Protocol 30**

[![Live App](https://img.shields.io/badge/Live_Demo-airtrace--response.onrender.com-10b981?style=for-the-badge)](https://airtrace-response.onrender.com)
[![CI & Security](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/workflows/ci.yml/badge.svg)](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/workflows/ci.yml)
[![Stellar Protocol 30](https://img.shields.io/badge/Stellar_Soroban-Protocol_30_Testnet-0ea5e9?style=for-the-badge)](https://stellar.expert/explorer/testnet/contract/CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO)
[![RISC Zero 3.2.0](https://img.shields.io/badge/RISC_Zero-3.2.0_%7C_0x2f34b762-6366f1?style=for-the-badge)](docs/evidence/sample_pm25_groth16_proof_3_2_0.json)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-10b981?style=for-the-badge)](LICENSE)

[**Launch Live Platform**](https://airtrace-response.onrender.com) · [**Watch 3-Min Demo Video**](https://youtu.be/q4gGn9fMx4c) · [**Judge's Guide (PDF)**](docs/AIRTRACE_RESPONSE_JUDGES_GUIDE.pdf) · [**Interactive Truth Challenge**](https://airtrace-response.onrender.com/challenge) · [**Live Health API**](https://airtrace-response.onrender.com/api/health) · [**Verified Proof Artifact**](docs/evidence/sample_pm25_groth16_proof_3_2_0.json)

</div>

---

## Table of Contents

1. [Executive Overview](#1-executive-overview)
2. [System Architecture](#2-system-architecture)
3. [Cryptographic Security Baseline](#3-cryptographic-security-baseline)
4. [Verified Genuine RISC Zero 3.2.0 Groth16 Proof on Live Stellar Testnet](#4-verified-genuine-risc-zero-320-groth16-proof-on-live-stellar-testnet)
5. [Deployed Stellar Protocol 30 Testnet Contracts](#5-deployed-stellar-protocol-30-testnet-contracts)
6. [Platform Modules (9 Navigable Routes)](#6-platform-modules-9-navigable-routes)
7. [Repository Structure](#7-repository-structure)
8. [HTTP API Reference & Runtime Security](#8-http-api-reference--runtime-security)
9. [Test & Verification Matrix](#9-test--verification-matrix)
10. [Local Development & Deployment](#10-local-development--deployment)
11. [Trust Boundaries & Known Limitations](#11-trust-boundaries--known-limitations)
12. [Documentation Index](#12-documentation-index)
13. [License, Copyright & Trademark Notice](#13-license-copyright--trademark-notice)

---

## 1. Executive Overview

Environmental hazard disclosures (such as PM2.5 wildfire smoke or industrial air-quality alerts) typically depend on opaque, off-chain spreadsheets and post-hoc reports. Regulators, responders, and affected communities have no cryptographic assurance that a published severity classification was computed faithfully from the underlying telemetry under the declared threshold policy—or that readings were not altered after the fact.

**AIRTRACE RESPONSE** solves computation and policy integrity end-to-end:

1. **Deterministic Fixed-Point Rust Core (`airtrace-core`, `#![no_std]`):** Validates PM2.5 telemetry batches, enforces strict bounds, computes deterministic SHA-256 `dataset_commitment` and `policy_commitment` digests, classifies incident severity (`Normal` / `Advisory` / `Warning` / `Critical`), and emits a canonical 123-byte `ATJRNLV1` binary journal.
2. **Genuine RISC Zero `3.2.0` BN254 Groth16 Proofs:** Executes `airtrace-core` inside the RISC Zero `3.2.0` zkVM (`trusted setup 2026-12-01.1`, selector `0x2f34b762`, dev mode strictly disabled) to compress execution into a 260-byte Groth16 seal.
3. **On-Chain Stellar Protocol 30 Verification & Governance:** Verifies the 260-byte seal directly on Stellar Soroban using native BN254 host functions through a governed five-contract stack (`TimelockController` → `RiscZeroVerifierRouter` → `RiscZeroVerifierEmergencyStop` → `RiscZeroGroth16Verifier` + `AirtraceIncidentRegistry`), enforcing `image_id` allowlisting, replay protection, and honest proof state transitions (`AwaitingGroth16Proof (0)` → `VerifiedGroth16 (1)`).

> **Total Infrastructure Cost:** **`$0.00`** — genuine Groth16 proving ran on GitHub Actions free `ubuntu-latest` (`x86_64` AVX2+), contracts run on Stellar Protocol 30 Testnet, and the public full-stack console is hosted on Render's Free Docker tier.

---

## 2. System Architecture

```mermaid
flowchart LR
    subgraph Client["React 18 + TypeScript Scientific Console (9 Routes)"]
        UI["Landing · Truth Challenge · Intelligence Map<br/>Telemetry Lab · Policy Simulator · Explorer<br/>Proof Centre · Security Command · Architecture"]
    end

    subgraph WebServer["Render Free-Tier Docker Container (Read-Only / Zero Secrets Default)"]
        API["Express + TypeScript API<br/>Rate Limits · Zod Validation · Mainnet Lockout"]
        EVAL["Native Linux Rust Binary<br/>airtrace-eval (airtrace-core no_std)"]
        CLI["stellar-cli 30.1.0<br/>Live RPC Reads & BN254 Simulations"]
    end

    subgraph OffServerProver["Off-Server Prover (GitHub Actions ubuntu-latest x86_64 AVX2+)"]
        ZK["RISC Zero 3.2.0 zkVM + Groth16 Prover<br/>Trusted Setup 2026-12-01.1 · disable-dev-mode"]
    end

    subgraph Stellar["Stellar Protocol 30 Testnet (5 Live Soroban Contracts)"]
        TL["TimelockController<br/>Governance"]
        REG["AirtraceIncidentRegistry<br/>ATJRNLV1 · Allowlist · Replay Guard"]
        RTR["RiscZeroVerifierRouter<br/>Selector Dispatch (0x2f34b762)"]
        ES["RiscZeroVerifierEmergencyStop<br/>Circuit Breaker"]
        VRF["RiscZeroGroth16Verifier<br/>Native BN254 Pairing Check"]
    end

    UI <--> API
    API --> EVAL
    API --> CLI
    ZK -.->|"260-byte Groth16 Seal + 123B ATJRNLV1 Journal"| REG
    CLI <--> REG
    CLI <--> RTR
    TL --> RTR
    REG --> RTR
    RTR --> ES
    ES --> VRF
```

---

## 3. Cryptographic Security Baseline

All cryptographic versions are pinned deterministically and audited against upstream soundness advisories (see [AGENTS.md](AGENTS.md) and [docs/PROOF_COMPATIBILITY.md](docs/PROOF_COMPATIBILITY.md)):

| Component | Pinned Version / Artifact | Security Requirement |
| :--- | :--- | :--- |
| **`risc0-zkvm`** | `3.2.0` (`disable-dev-mode`) | Mandatory minimum; remediates `<= 3.1.0` soundness advisories (`GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`) |
| **Groth16 Trusted Setup** | `2026-12-01.1` (`risc0-groth16 3.0.7` / `0.3.0`) | Official RISC Zero `3.2.0` BN254 circuit parameters |
| **Verifier Selector** | `0x2f34b762` | Derived at compile time by `groth16-verifier/build.rs` from provenance-verified `parameters.json` (never hardcoded from Ethereum) |
| **Rejected Obsolete Selectors** | `0x73c457ba` (`3.0.0`), `0x8b38038c` / `0xe71e6620` (`3.1.0`) | Unregistered on `RiscZeroVerifierRouter` (`Error(Contract, #7)`) and rejected directly (`Error(Contract, #3)`) |
| **Soroban Target & Tooling** | Stellar Protocol `30` · `soroban-sdk 30.1.0` · `stellar-cli 30.1.0` · `wasm32v1-none` | Native BN254 pairing host functions (`~8.07%` CPU / `~0.52%` RAM of Soroban transaction budget) |
| **Mock / Dev-Mode Policy** | **Strictly Prohibited** | Zero mock verifiers deployed; `RISC0_DEV_MODE=1` blocked at compile time and runtime in `prover/host` |

---

## 4. Verified Genuine RISC Zero `3.2.0` Groth16 Proof on Live Stellar Testnet

A **real, non-mock, non-dev-mode RISC Zero `3.2.0` BN254 Groth16 proof** of the committed Bay Area PM2.5 fixture (`prover/fixtures/sample_pm25_incident.json`) was generated on GitHub Actions free `ubuntu-latest` (`x86_64`, AVX2 + `sha_ni`, 15 GiB RAM + 12 GiB swap, `11m54s`, **Workflow Run [`51934505275`](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/runs/51934505275)**) and verified live against the deployed Stellar Protocol 30 Testnet contracts:

| Verification Milestone | Verified Cryptographic & On-Chain Evidence |
| :--- | :--- |
| **Compiled Guest `image_id`** | `a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d` |
| **Incident ID (`SHA-256` nullifier)** | `02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561` |
| **Dataset Commitment (`SHA-256`)** | `dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a76` |
| **Canonical Journal Digest (`SHA-256`)** | `9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210` (`123 B` `ATJRNLV1`, `Warning`, peak `51.20 ug/m3`) |
| **260-Byte Groth16 Seal Selector** | `0x2f34b762` (`RISC Zero 3.2.0`, trusted setup `2026-12-01.1`) |
| **Incident Anchored (Ledger `6432163`)** | Tx [`1bd1d060...8803072f`](https://stellar.expert/explorer/testnet/tx/1bd1d0607230d186651743a0b38c184bcc81a649dad2d698710569268803072f) (`proof_status: 0` → `AwaitingGroth16Proof`) |
| **Case A1 — Live `RiscZeroVerifierRouter.verify()`** | **ACCEPTED (`Ok(())`)** — Tx [`7dad585b...cd374b80`](https://stellar.expert/explorer/testnet/tx/7dad585bc8670c44611058725c899bf37015bfa729266db3d7e8b66cdd374b80) |
| **Guest `image_id` Allowlisted on Registry** | Tx [`3b93347a...cd1332a6`](https://stellar.expert/explorer/testnet/tx/3b93347acad7e36215309c73e861ec6d1b5a84c493bcf679ec9c4302cd1332a6) (`ImageIdAllowlistUpdated`) |
| **Case A2 — Live `attach_verified_proof()`** | **ACCEPTED (`proof_status: 1` `VerifiedGroth16`)** — Tx [`d35daf5e...139e3966`](https://stellar.expert/explorer/testnet/tx/d35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966) |
| **Case B — Tampered Real Seal (1 nibble flipped)** | **REJECTED** by Router: `HostError: Error(Crypto, InvalidInput): bn254 G1: point not on curve` |
| **Case C — Tampered Journal Digest (`9cc7` → `0cc7`)** | **REJECTED** by Router: `HostError: Error(Contract, #0)` (`VerifierError::InvalidProof`) |
| **Case D — Obsolete Selector (`0x73c457ba`)** | **REJECTED** — Router: `Error(Contract, #7)` (`SelectorUnknown`) · Direct Verifier: `Error(Contract, #3)` (`InvalidSelector`) |

Portable public proof artifact (zero secrets): [`docs/evidence/sample_pm25_groth16_proof_3_2_0.json`](docs/evidence/sample_pm25_groth16_proof_3_2_0.json).

---

## 5. Deployed Stellar Protocol 30 Testnet Contracts

All five production-architecture Soroban contracts are live on **Stellar Testnet** (`https://soroban-testnet.stellar.org`). Zero mock verifier contracts are deployed.

| Contract | Live Stellar Testnet Contract ID | Role & Governance |
| :--- | :--- | :--- |
| **`TimelockController`** | [`CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4`](https://stellar.expert/explorer/testnet/contract/CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4) | Governs verifier router registrations (`min_delay=0` on Testnet; `120960` ledgers required for Mainnet) |
| **`RiscZeroVerifierRouter`** | [`CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6`](https://stellar.expert/explorer/testnet/contract/CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6) | Owned by Timelock; routes `0x2f34b762` → `EmergencyStop` via governance tx [`c6c47bdb...`](https://stellar.expert/explorer/testnet/tx/c6c47bdb259319185f8d706fd6ab40fbbed8a83ddd7994de7c71e4260e24b92f) |
| **`RiscZeroVerifierEmergencyStop`** | [`CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2`](https://stellar.expert/explorer/testnet/contract/CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2) | Guardian circuit-breaker proxy wrapping `RiscZeroGroth16Verifier` (`paused() == false`) |
| **`RiscZeroGroth16Verifier`** | [`CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK`](https://stellar.expert/explorer/testnet/contract/CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK) | Stateless BN254 Groth16 verifier (`selector() == "2f34b762"`, `version() == "3.2.0"`) |
| **`AirtraceIncidentRegistry`** | [`CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO`](https://stellar.expert/explorer/testnet/contract/CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO) | Canonical `ATJRNLV1` parser, `image_id` allowlist, replay protection, honest `ProofStatus` (`0` → `1`) |

Full Wasm hashes, upload/deploy transactions, and CLI verification commands are documented in [docs/TESTNET_DEPLOYMENT.md](docs/TESTNET_DEPLOYMENT.md).

---

## 6. Platform Modules (9 Navigable Routes)

Live at **https://airtrace-response.onrender.com** (React 18 + TypeScript + Vite SPA with direct deep-link support):

| Route | Module | Functionality |
| :--- | :--- | :--- |
| [`/`](https://airtrace-response.onrender.com/) | **Platform Overview** | Live Stellar Protocol 30 telemetry bar, verified Groth16 milestone banner, 3-stage protocol flow |
| [`/challenge`](https://airtrace-response.onrender.com/challenge) | **The Environmental Truth Challenge** | Interactive 6-step guided experiment: native Rust evaluation → `+0.01 ug/m3` covert tamper avalanche → Policy v1 vs v2 delta → live Stellar `VerifiedGroth16` readback → live BN254 Groth16 acceptance → live tamper & `0x73c457ba` rejections |
| [`/intelligence`](https://airtrace-response.onrender.com/intelligence) | **Global Intelligence Centre** | Interactive SVG geospatial coordinate map (`US-CA-BAY`, `NG-LA`, `NG-ABJ`) plotting recorded Testnet & demonstration datasets with explicit non-live-network provenance notice |
| [`/telemetry`](https://airtrace-response.onrender.com/telemetry) | **Telemetry Laboratory** | Interactive PM2.5 sensor batch editor, live threshold chart, native Rust `airtrace-eval`, and Testnet anchoring |
| [`/policy`](https://airtrace-response.onrender.com/policy) | **Policy Simulator** | Side-by-side Policy A vs Policy B comparison proving bit-identical `dataset_commitment` with distinct `policy_commitment` and `journal_digest` |
| [`/incidents`](https://airtrace-response.onrender.com/incidents) | **Incident Explorer** | Filterable registry table with direct `/incidents/:id` deep links and live on-chain `get_incident` Soroban readback |
| [`/verify`](https://airtrace-response.onrender.com/verify) | **Proof Verification Centre** | 1-click loader for the genuine Run `51934505275` proof (`GET /api/evidence/verified-proof`), live BN254 router/verifier simulation console, and trust-boundary matrix |
| [`/security`](https://airtrace-response.onrender.com/security) | **Security Command Centre** | Live 5-contract governance inspector (`Timelock → Router → EmergencyStop → Groth16Verifier` + `Registry`) and 5-attack Red-Team Rejection Suite |
| [`/architecture`](https://airtrace-response.onrender.com/architecture) | **Global Impact & Architecture** | Accountability problem statement, Soroban BN254 resource budget, and explicit cryptographic trust boundaries |

---

## 7. Repository Structure

```text
AIRTRACE-RESPONSE/
├── prover/
│   ├── core/                         # Deterministic #![no_std] fixed-point Rust PM2.5 evaluator & ATJRNLV1 codec
│   ├── cli/                          # Native Linux/Windows airtrace-eval CLI binary (zero C dependencies)
│   ├── methods/guest/                # RISC Zero 3.2.0 guest program compiling airtrace-core to RISC-V ELF
│   ├── host/                         # RISC Zero 3.2.0 Groth16 host prover (disable-dev-mode enforced)
│   └── fixtures/                     # Committed deterministic PM2.5 incident fixture
├── verifier/
│   ├── contracts/
│   │   ├── incident-registry/        # Original AIRTRACE Soroban contract (ATJRNLV1 parser, allowlist, replay guard)
│   │   ├── groth16-verifier/         # Adapted Nethermind BN254 Groth16 verifier (RISC Zero 3.2.0 / 0x2f34b762)
│   │   ├── risc0-router/             # Adapted selector-based verifier router
│   │   ├── emergency-stop/           # Adapted guardian circuit-breaker proxy
│   │   └── timelock/                 # Adapted OpenZeppelin TimelockController for Soroban SDK 30.1.0
│   ├── LICENSE                       # Preserved upstream Apache-2.0 license for Nethermind verifier stack
│   └── UPSTREAM_NOTICE.md            # Preserved upstream attribution & modification log
├── backend/                          # Express + TypeScript API, Zod schemas, rate limiting, live Stellar CLI adapter
│   ├── src/                          # Routes, Rust runner, Stellar read/verify/sync client, security middleware
│   ├── tests/                        # Node test runner API & security regression suite (7/7 passing)
│   └── db/schema.sql                 # Optional PostgreSQL DDL schema
├── frontend/                         # React 18 + TypeScript + Vite 9-route scientific intelligence UI
├── .github/workflows/
│   ├── ci.yml                        # Automated CI: Rust tests, Backend/Frontend builds, npm audit & security invariants
│   └── prover-groth16.yml            # Off-server RISC Zero 3.2.0 Groth16 workflow (free ubuntu-latest AVX2+)
├── docs/                             # Judge's Guide PDF, audit, architecture, deployment, runbook & proof artifact
├── Dockerfile                        # Minimal 4-stage non-root production image (Rust eval + Node + React + stellar-cli)
├── render.yaml                       # Zero-secret Render Free-Tier Blueprint
├── LICENSE                           # Apache License 2.0 (Copyright 2026 Mioha-guru / AIRTRACE RESPONSE)
├── NOTICE                            # Mandatory Apache-2.0 Section 4(d) attribution & trademark notice
├── THIRD_PARTY_NOTICES.md            # Complete upstream open-source attribution registry
└── AGENTS.md                         # Mandatory cryptographic, Soroban & operational security rules
```

---

## 8. HTTP API Reference & Runtime Security

| Method & Endpoint | Purpose | Security Posture |
| :--- | :--- | :--- |
| `GET /api/health` | Live Stellar Protocol 30 RPC status, contract IDs, security flags | Public read-only |
| `GET /api/presets` | Curated PM2.5 demonstration datasets & policy presets | Public read-only |
| `POST /api/evaluate` | Executes native Rust `airtrace-eval` (`airtrace-core`) deterministically | Zod-validated, rate-limited |
| `POST /api/compare-policies` | Compares Policy A vs Policy B on identical telemetry | Zod-validated, rate-limited |
| `GET /api/incidents?sync=true` | Lists local + live re-hydrated Stellar Testnet `AirtraceIncidentRegistry` records | Public read-only (`--send=no`) |
| `GET /api/incidents/:id?sync=true` | Direct incident detail + live on-chain readback | Public read-only (`--send=no`) |
| `GET /api/evidence/verified-proof` | Serves verified RISC Zero `3.2.0` Run `51934505275` proof artifact | Public read-only (zero secrets) |
| `POST /api/verify-proof` | Live BN254 verification against `Router` / `Groth16Verifier` (`send_transaction: false` default) | Simulation open; live signed tx gated |
| `POST /api/incidents` (`anchorOnTestnet: true`) | Signed Testnet write (`anchor_unverified_commitment`) | Blocked (`403 READ_ONLY_MODE`) on public Render; requires timing-safe `X-Airtrace-Write-Token` (`401`) + `10 tx/hr/IP` (`429`) when enabled |

**Hard Runtime & CI Security Controls:**
- **Mainnet Hard-Lockout:** Setting `STELLAR_NETWORK` to anything other than `testnet` terminates server startup immediately (`exit 1`)—verified automatically on every push in CI.
- **Zero-Secret Public Default:** Public Render runs with zero private keys mounted (`signing_configured: false`); all live reads and BN254 simulations use only the public Testnet `G...` address with `--send=no`.
- **Zero Production Dependency Vulnerabilities:** Backend (`express 4.22.3`, `zod 4.6.7`) and Frontend (`react-router-dom 7.18.8`, `vite 6.4.6`) pass `npm audit --omit=dev --audit-level=moderate` with **0 vulnerabilities** in CI.
- **Off-Server Proving Isolation:** Expensive STARK-to-SNARK proving is completely excluded from the web container and Docker image.
- **Automated Secret & Pin Invariants:** CI enforces zero committed `.env` files or Stellar `S...` seeds, pinned `risc0-zkvm = "=3.2.0"`, and `disable-dev-mode`.

---

## 9. Test & Verification Matrix

| Layer | Command / Environment | Verified Result |
| :--- | :--- | :--- |
| **Genuine RISC Zero `3.2.0` Prover** | GitHub Actions Run [`51934505275`](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/runs/51934505275) (`ubuntu-latest` AVX2+, no dev mode) | **PASS** (`11m54s`, `0x2f34b762`, `260 B` seal) |
| **Live Testnet Groth16 Verification** | Cases A1 (Router accept), A2 (Registry `VerifiedGroth16`), B (tampered seal), C (tampered digest), D (`0x73c457ba`) | **5/5 PASS** on live Stellar Protocol 30 Testnet |
| **Soroban `groth16-verifier` Tests** | `cargo test -p groth16-verifier` (includes un-ignored genuine `3.2.0` proof test) | **7 passed, 0 failed, 0 ignored** |
| **Soroban `incident-registry` Tests** | `cargo test -p incident-registry` | **4 passed, 0 failed** |
| **Soroban Governance & Router Stack** | `timelock` (31), `risc0-router` (25), `emergency-stop` (8), `mock-verifier` (4), `build-utils` (3) | **71 passed, 0 failed** |
| **Deterministic Core (`airtrace-core`)** | `cargo test -p airtrace-core --locked` | **7 passed, 0 failed** |
| **Backend API & Security Suite** | `cd backend && npm run build && npm test && npm audit --omit=dev` | **7 passed, 0 failed · 0 production vulnerabilities** (Express `4.22.3`, Zod `4.6.7`; Rust eval, policy compare, proof loader, security headers, `401`, `403`, `429`) |
| **Frontend Production Build & Audit** | `cd frontend && npm run build && npm audit` | **PASS · 0 vulnerabilities** (React Router `7.18.8`, Vite `6.4.6`; `282.63 kB` JS / `84.31 kB` gzip) |
| **Live Public Render E2E** | `https://airtrace-response.onrender.com` (Oregon Docker Free Tier) | **PASS** — `10/10` routes `HTTP 200`, native Linux Rust eval, live Testnet sync (`VERIFIED_GROTH16`), live BN254 accept (`2f34b762`), all 5 Red-Team attacks rejected (`#7`, `#3`, `InvalidInput`, `#0`, `#102`), public writes blocked (`403`) |

---

## 10. Local Development & Deployment

### Prerequisites
- **Rust** (`1.85+`) & **Cargo**
- **Node.js** (`20+`) & **npm**
- **Stellar CLI** `30.1.0` (required for live Testnet reads/simulations)

### Local Quick Start
```powershell
# 1. Build the deterministic Rust evaluator (no C compiler or GPU required)
cd prover
cargo build --release -p airtrace-eval

# 2. Build and test the Express + TypeScript backend
cd ..\backend
npm ci
npm run build
npm test

# 3. Build the React + TypeScript frontend bundle
cd ..\frontend
npm ci
npm run build

# 4. Launch the complete application at http://localhost:4000
cd ..\backend
npm start
```

### Public Deployment on Render Free Tier (`$0`)
Deploy directly from [Dockerfile](Dockerfile) and [render.yaml](render.yaml) — see [docs/RENDER_DEPLOYMENT.md](docs/RENDER_DEPLOYMENT.md) for step-by-step instructions. Note that Render Free Tier suspends idle containers after 15 minutes (~30–50s cold start on first request).

---

## 11. Trust Boundaries & Known Limitations

1. **Physical Sensor Provenance:** Zero-knowledge proofs cryptographically bind the output severity and journal to `dataset_commitment` under `policy_commitment`, proving faithful execution of `airtrace-core`. They do **not** prove physical sensor calibration or prevent spoofed hardware inputs; physical provenance requires signed hardware attestations upstream.
2. **Off-Server Proof Latency:** Generating a fresh Groth16 proof on a free 4-vCPU runner takes ~12 minutes. Incidents newly anchored via the web UI start honestly at `ProofStatus::AwaitingGroth16Proof (0)` and transition to `ProofStatus::VerifiedGroth16 (1)` only after a genuine 260-byte seal passes `attach_verified_proof` on-chain.
3. **Ephemeral Render Filesystem vs. Permanent On-Chain Registry:** Render Free Tier resets `/tmp/airtrace-data/store.json` on container restart; anchored records persist permanently on Stellar Testnet and re-hydrate automatically (`GET /api/incidents?sync=true`). Optional PostgreSQL DDL is provided in [backend/db/schema.sql](backend/db/schema.sql) for dedicated database deployments.
4. **Mainnet Security Gate:** Upstream `NethermindEth/stellar-risc0-verifier` is **unaudited**. Mainnet deployment is hard-disabled in code and must not be enabled until an independent cryptographic/smart-contract audit is completed and multi-sig Timelock governance (`120960` ledgers) is configured.

---

## 12. Documentation Index

| Document | Contents |
| :--- | :--- |
| [docs/AIRTRACE_RESPONSE_JUDGES_GUIDE.pdf](docs/AIRTRACE_RESPONSE_JUDGES_GUIDE.pdf) | **Complete 5-page Beginner Judge's Evaluation & Operations Handbook (PDF)** |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | 3-minute hackathon live demonstration script |
| [docs/RENDER_DEPLOYMENT.md](docs/RENDER_DEPLOYMENT.md) | Render Free-Tier (`$0`) multi-stage Docker deployment guide |
| [docs/TESTNET_DEPLOYMENT.md](docs/TESTNET_DEPLOYMENT.md) | All 5 live Stellar Testnet contracts, Wasm hashes, governance & Groth16 tx hashes |
| [docs/PHASE_2B_REPORT.md](docs/PHASE_2B_REPORT.md) & [docs/PHASE_2B_RESULTS.md](docs/PHASE_2B_RESULTS.md) | Complete execution report, live verification logs & test matrix |
| [docs/PHASE_2B_RUNBOOK.md](docs/PHASE_2B_RUNBOOK.md) | Reproducible off-server Groth16 proving & Testnet verification runbook |
| [docs/VERIFIER_ADAPTATION.md](docs/VERIFIER_ADAPTATION.md) | Upstream verifier adaptations for RISC Zero `3.2.0` & Soroban SDK `30.1.0` |
| [docs/PROOF_PIPELINE.md](docs/PROOF_PIPELINE.md) & [docs/PROOF_COMPATIBILITY.md](docs/PROOF_COMPATIBILITY.md) | Binary `ATJRNLV1` specification, selector derivation & security advisory audit |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) & [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) | End-to-end architectural design & specification |
| [AGENTS.md](AGENTS.md) | Mandatory engineering & cryptographic security rules |

---

## 13. License, Copyright & Trademark Notice

**Copyright © 2026 Mioha-guru (AIRTRACE RESPONSE).**

AIRTRACE RESPONSE is open-source software licensed under the **Apache License, Version 2.0** — fully compatible with Stellar Hacks: Full Orbit 2026, Stellar Soroban SDK, RISC Zero `3.2.0`, and `NethermindEth/stellar-risc0-verifier`.

- **License Text:** See [LICENSE](LICENSE).
- **Mandatory Attribution (`NOTICE`):** Under Section 4(d) of the Apache License 2.0, any redistribution or derivative work must preserve the copyright and attribution notice in [NOTICE](NOTICE).
- **Trademark & Brand Reservation:** Under Section 6 of the Apache License 2.0, this license does **not** grant permission to use the **AIRTRACE RESPONSE** trade name, trademark, or product identity without prior written approval from the Copyright Holder.
- **Upstream Attribution:** All third-party open-source licenses (`NethermindEth/stellar-risc0-verifier` Apache-2.0, `risc0/risc0` Apache-2.0, `OpenZeppelin/stellar-contracts` MIT) are preserved intact in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [verifier/LICENSE](verifier/LICENSE), and [verifier/UPSTREAM_NOTICE.md](verifier/UPSTREAM_NOTICE.md).
