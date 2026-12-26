# AIRTRACE RESPONSE — Render Free-Tier ($0) Public Deployment Guide

This guide deploys the full **AIRTRACE RESPONSE** web application (React frontend + Express TypeScript backend + native Linux Rust `airtrace-eval` binary + `stellar-cli 30.1.0`) on **Render's Free Web Service tier (`$0/month`)** using our multi-stage [Dockerfile](../Dockerfile) and [render.yaml](../render.yaml).

---

## 1. Architecture & Free-Tier Resource Discipline

- **Multi-Stage Minimal Docker Image (`Dockerfile`):**
  1. `rust-builder` (`rust:1-slim-bookworm`): Compiles **only** `prover/core` + `prover/cli` (`airtrace-eval`). **RISC Zero `3.2.0` / Groth16 proving is intentionally excluded** so the web container never attempts heavy STARK-to-SNARK proving inside Render's 512 MB RAM / 0.1 CPU free tier.
  2. `frontend-builder` (`node:20-slim`): Compiles React + TypeScript via Vite into static assets (`frontend/dist`).
  3. `backend-builder` (`node:20-slim`): Compiles Express + TypeScript into plain JS (`backend/dist`) and prunes dev dependencies for minimal runtime memory.
  4. `runtime` (`node:20-slim`, non-root `node` user): Installs official `stellar-cli 30.1.0` Linux `x86_64` binary, binds to Render's injected `$PORT`, exposes `/api/health`, and runs `node dist/server.js`.
- **Mainnet Lockout:** `STELLAR_NETWORK` is hard-locked to `testnet` in `backend/src/config.ts`; starting with `mainnet` throws a fatal error.
- **Ephemeral Storage Honesty:** Render's free filesystem (`/tmp/airtrace-data/store.json`) is ephemeral and resets on container sleep or redeploy. Anchored incidents persist **permanently on Stellar Protocol 30 Testnet** inside `AirtraceIncidentRegistry` (`CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO`) and automatically re-hydrate into the UI via `GET /api/incidents`. Optional PostgreSQL DDL is provided in `backend/db/schema.sql`.

---

## 2. Exact Render Dashboard Deployment Steps ($0)

### Option A — One-Click Blueprint (`render.yaml`)
1. Sign in to [https://dashboard.render.com](https://dashboard.render.com) (free account, no paid plan required).
2. Click **New + → Blueprint**.
3. Connect GitHub and select **`Mioha-guru/AIRTRACE-RESPONSE`** (branch `main`).
4. Render reads `render.yaml` automatically (`plan: free`, `runtime: docker`, `healthCheckPath: /api/health`, all 5 live Stellar Protocol 30 Testnet contract IDs pre-populated).
5. **Security Decision for Env Vars:**
   - **Recommended Safest Mode (Zero Secrets):** Leave `STELLAR_SECRET_KEY` and `AIRTRACE_WRITE_TOKEN` **blank**. The public app launches immediately in **Read-Only & Live Simulation Mode**: visitors can run real deterministic Rust evaluations, inspect live Testnet contracts (`0x2f34b762` / `3.2.0`), view on-chain `AirtraceIncidentRegistry` records, and execute live negative proof/selector rejection simulations against Stellar Testnet RPC with **zero private keys mounted**.
   - **Optional Authenticated Write Mode (Testnet Demo Only):** Set:
     - `STELLAR_SECRET_KEY` = an **ephemeral Testnet-only** `S...` seed funded via Friendbot (NEVER a Mainnet key!).
     - `AIRTRACE_WRITE_TOKEN` = a strong random passphrase (e.g., 32+ chars) you enter in the UI's *Authorized Write Token* field during judge demos. All signed write endpoints remain protected by timing-safe token verification and a 10 tx/hour/IP sliding-window rate limit.
6. Click **Apply**. Wait for Docker build (~4–6 min) and confirm `GET https://<your-service>.onrender.com/api/health` returns HTTP `200` with `"protocolVersion": 30`.

### Option B — Manual Web Service Setup
1. Click **New + → Web Service** → connect `Mioha-guru/AIRTRACE-RESPONSE` (`main`).
2. **Runtime:** `Docker` · **Dockerfile Path:** `./Dockerfile` · **Instance Type:** `Free`.
3. **Health Check Path:** `/api/health`.
4. Add environment variables `NODE_ENV=production` and `STELLAR_NETWORK=testnet` (all 5 Testnet contract IDs default cleanly in `backend/src/config.ts`).
5. Click **Create Web Service**.

---

## 3. Post-Deploy Verification Checklist
1. Visit `https://<your-service>.onrender.com/api/health` → confirm `"status":"ok"`, `"mainnet_disabled":true`, `"protocolVersion":30`.
2. Visit `https://<your-service>.onrender.com` → run **Evaluate Deterministically (Rust)** on Tab 1, inspect live on-chain Testnet records on Tab 2, and run **Query Live On-Chain** + **Test Vulnerable Selector `0x73c457ba`** on Tab 3.
3. Confirm unauthorized `POST /api/incidents` (`anchorOnTestnet: true`) returns HTTP `403 READ_ONLY_MODE` (when no key is set) or HTTP `401 UNAUTHORIZED_WRITE` (when `AIRTRACE_WRITE_TOKEN` is set).
