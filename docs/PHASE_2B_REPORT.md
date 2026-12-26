# AIRTRACE RESPONSE — Final Submission & Phase 2B Evidence Report

**Date:** `2026-12-26`  
**Branch:** `main` · **Repository:** https://github.com/Mioha-guru/AIRTRACE-RESPONSE  
**Total Cost:** **`$0.00`** *(zero paid VMs, zero paid APIs, zero Mainnet spend)*  
**Target Blockchain:** **Stellar Protocol 30 Testnet ONLY** *(Mainnet hard-disabled pending audit)*

---

## 1. Executive Summary

AIRTRACE RESPONSE has achieved **full end-to-end cryptographic proof generation and live on-chain BN254 Groth16 verification on Stellar Protocol 30 Testnet** within a strict **`$0.00` budget**:

1. **Genuine RISC Zero `3.2.0` Groth16 Proof Generated on Free GitHub Actions Runner (`$0.00`):**
   - Workflow run [`51934505275`](https://github.com/Mioha-guru/AIRTRACE-RESPONSE/actions/runs/51934505275) on GitHub's free public-repo `ubuntu-latest` runner (`x86_64`, 4 vCPUs, `avx2` + `adx` + `bmi2` + `sha_ni`, 15 GiB RAM + 12 GiB swapfile, least-privilege `permissions: contents: read`) installed pinned `cargo-risczero 3.2.0` + `r0vm 3.2.0` + `risczero/risc0-groth16-prover:v2026-12-01.1`, built `airtrace-pm25-guest` & `airtrace-host` (`disable-dev-mode`), and produced a genuine 260-byte BN254 Groth16 seal (`0x2f34b762`) in **11m54s**.
   - Compiled guest `image_id`: `a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d`.
   - Canonical journal digest (`9cc78c0d...`) matched our local native Rust evaluator (`airtrace-eval`) bit-for-bit.
   - Artifact uploaded and archived in [docs/evidence/sample_pm25_groth16_proof_3_2_0.json](evidence/sample_pm25_groth16_proof_3_2_0.json).
2. **All 4 Live End-to-End Verification Cases PASSED on Stellar Protocol 30 Testnet:**
   - **Case A1 (Valid Real Proof → Router):** Tx [`7dad585b...cd374b80`](https://stellar.expert/explorer/testnet/tx/7dad585bc8670c44611058725c899bf37015bfa729266db3d7e8b66cdd374b80) succeeded (`Ok(())`).
   - **Case A2 (Registry Upgrade → `VerifiedGroth16`):** Allowlisted `a06a9a01...` (tx [`3b93347a...cd1332a6`](https://stellar.expert/explorer/testnet/tx/3b93347acad7e36215309c73e861ec6d1b5a84c493bcf679ec9c4302cd1332a6)), then executed `attach_verified_proof` (tx [`d35daf5e...139e3966`](https://stellar.expert/explorer/testnet/tx/d35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966)), upgrading incident `02a25470...` on-chain to **`proof_status: 1` (`VerifiedGroth16`)** with `verified_selector: "2f34b762"`.
   - **Case B (Tampered Real Seal):** Live Router rejected with `HostError: Error(Crypto, InvalidInput): bn254 G1: point not on curve`.
   - **Case C (Tampered Journal Digest with Valid Real Seal):** Live Router rejected with `HostError: Error(Contract, #0)` (`VerifierError::InvalidProof`).
   - **Case D (Real Seal Body with Obsolete Vulnerable Selector `0x73c457ba`):** Live Router rejected with `Error(Contract, #7)` (`SelectorUnknown`); direct `Groth16Verifier` rejected with `Error(Contract, #3)` (`InvalidSelector`).
3. **Render Free-Tier Multi-Stage Deployment & Security Hardening Ready:**
   - Added 4-stage [Dockerfile](../Dockerfile), [.dockerignore](../.dockerignore), [render.yaml](../render.yaml), and [docs/RENDER_DEPLOYMENT.md](RENDER_DEPLOYMENT.md) (`node:20-slim` non-root runtime, native Linux Rust `airtrace-eval`, compiled `backend/dist`, built React `frontend/dist`, official `stellar-cli 30.1.0` Linux binary; zero Groth16 proving inside the web container).
   - Hardened backend: fatal `STELLAR_NETWORK=testnet` Mainnet lockout, `READ_ONLY_MODE` default with zero secret keys mounted, timing-safe `X-Airtrace-Write-Token` write gate, sliding-window per-IP rate limiting (`90/min` API, `10/hr` signed tx), HTTP security headers, secret redaction, and live on-chain `AirtraceIncidentRegistry` re-hydration across ephemeral container restarts.

---

## 2. GitHub Actions Free Runner Preflight Findings

| Metric | Measured on `ubuntu-latest` (Runs `51934107868` / `51934505275`) |
| :--- | :--- |
| **OS / Kernel / Arch** | Ubuntu `x86_64` (`7.0.0-1021-aws`), **4 vCPUs** |
| **CPU ISA Flags** | `avx2`, `adx`, `bmi2`, `sha_ni` (all required extensions verified) |
| **Physical RAM + Swap** | `15 GiB` physical (`14 GiB` available) + `12 GiB` swapfile = `27 GiB` virtual memory |
| **Disk Cleanup** | Reclaimed `/usr/share/dotnet`, `/opt/ghc`, `/usr/local/lib/android`, `CodeQL`, `boost` |
| **Toolchain & Prover** | `rzup` (with built-in read-only `GITHUB_TOKEN` to avoid unauthenticated API `403`), `cargo-risczero 3.2.0`, `r0vm 3.2.0`, `risczero/risc0-groth16-prover:v2026-12-01.1` |
| **Total Wall-Clock Runtime** | **11m54s** (cold build + guest ELF + STARK + Groth16 shrink-wrap + local verify + artifact upload) |

---

## 3. Known Limitations & Explicit Trust Boundaries

1. **Off-Server Proving Latency:** New arbitrary user datasets cannot be Groth16-proven synchronously inside a 512 MB Render web server; newly submitted datasets are deterministically evaluated immediately and labeled `AwaitingGroth16Proof` until proven off-server via `.github/workflows/prover-groth16.yml` or a remote prover.
2. **Ephemeral Render Disk:** Render free-tier containers reset `/tmp/airtrace-data/store.json` on sleep/redeploy. Permanent incident commitments persist on Stellar Testnet and re-hydrate automatically into the UI; optional PostgreSQL DDL is provided in `backend/db/schema.sql`.
3. **Physical Sensor Provenance:** ZK proofs establish deterministic execution of `airtrace-core` over `dataset_commitment` under `policy_commitment`; hardware sensor authenticity is an orthogonal signed-telemetry layer.
4. **Mainnet Audit Gate:** Upstream `NethermindEth/stellar-risc0-verifier` (Apache-2.0) is **unaudited**. Mainnet deployment remains hard-disabled until an independent audit and multi-sig Timelock (`120960` ledgers) setup complete.
