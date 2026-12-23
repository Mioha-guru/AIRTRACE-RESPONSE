# AIRTRACE RESPONSE — Phase 0: Environment & Technical Feasibility Audit

**Audit Date:** 2026-12-23  
**Workspace:** `C:\Projects\AIRTRACE-RESPONSE`  
**Target Stack:** Rust · RISC Zero zkVM (Groth16 / BN254) · Stellar Soroban (Testnet → Mainnet) · React + TypeScript · PostgreSQL · Backend Proving Service  
**Overall Recommendation:** **CONDITIONAL GO** *(Viable architecture with remote/cloud Groth16 proving and mandatory upgrade of upstream verifier parameters to RISC Zero v3.2.0; **NO-GO for local Groth16 proving on the current workstation** and **NO-GO for deploying upstream default v3.0.0 parameters**.)*

---

## 1. Executive Summary

This audit evaluates whether the current workstation, installed developer tooling, and proposed cryptographic architecture (`Rust + RISC Zero zkVM + Groth16 + Stellar Soroban`) are technically and securely viable for **AIRTRACE RESPONSE** under a solo-developer hackathon timeline.

### Key Verified Findings

| Area | Status | Summary |
| :--- | :--- | :--- |
| **Workspace** | **Clean / Empty** | `C:\Projects\AIRTRACE-RESPONSE` is completely empty and is **not** yet initialized as a Git repository. No existing configuration needs preservation. |
| **Workstation Hardware** | **SEVERE BLOCKER (Local Proving)** | **Intel Core i5-3210M** (2012 Ivy Bridge, 2 cores / 4 threads, x86_64, **no AVX2**, no NVIDIA GPU) with **7.88 GB RAM** on Windows 10 Pro (`19045`). Capable of Rust/Soroban/Web development, but **incapable of reliable local RISC Zero Groth16 proving** (requires ≥ 16 GB RAM, Docker/WSL2, and commonly AVX2/ADX x86_64 instructions). |
| **Developer Tooling** | **Mostly Missing** | Only bundled `git` (`2.47.1`), `node` (`v20.18.1`), `npm` (`10.8.2`), and `winget` are present. **Rust, Cargo, rustup, Docker Desktop, WSL2, Stellar CLI, `rzup`, `cargo-risczero`, Python 3, MSVC Build Tools, and PostgreSQL are all missing.** |
| **Live Stellar Networks** | **Protocol 30 Active** | Verified live via Horizon and Soroban RPC: both **Stellar Testnet** (`stellar-core 30.1.0`, RPC `30.0.1`) and **Stellar Mainnet** (`stellar-core 30.0.0`) run **Protocol 30**. Native BN254 host functions (introduced in Protocol 25, CAP-0074) are available on-chain. |
| **Upstream Verifier (`NethermindEth/stellar-risc0-verifier`)** | **CRITICAL SECURITY & VERSION DRIFT** | Last commit `e8ff6ea2` (`2026-04-11`) is **unaudited**, pins `soroban-sdk = 25.1.0` (`25.3.0` locked), and embeds **RISC Zero `v3.0.0` Groth16 parameters (`selector 0x73c457ba`)**. RISC Zero `v3.0.0` (and `v3.1.0`) have **critical proof-forgery soundness vulnerabilities** (`GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`) and `0x73c457ba` is permanently **emergency-stopped** on Ethereum Mainnet. **RISC Zero `v3.2.0` (`selector 0x2f34b762`, released `2026-12-15`) is mandatory.** |
| **On-Chain Cost Feasibility** | **Viable (Needs P30 Verification)** | Upstream BN254-precompile benchmarks report `verify()` at **35,242,496 CPU instructions** (~8.8% of Stellar's 400M per-tx limit) and **209,473 bytes RAM** (~0.5% of 40 MiB limit). End-to-end Protocol 30 simulation through Router + EmergencyStop + Groth16Verifier remains **UNVERIFIED** until Phase 1. |

### Evidence Standard

Throughout this report:
- **VERIFIED** indicates a fact directly observed from live command output on this machine, live HTTP/RPC API responses, or direct inspection of upstream source files and official release notes.
- **UNVERIFIED** indicates a compatibility or runtime claim that has not yet been empirically compiled, executed, or observed in this workspace.
- **ASSUMPTION / INFERENCE** indicates an architectural deduction derived from documented requirements and hardware specs.

---

## 2. Machine Specifications

All hardware and OS metrics below were **VERIFIED** via PowerShell CIM/WMI and Win32 `kernel32.dll!IsProcessorFeaturePresent` queries on `2026-12-23`.

| Specification | Verified Value | Assessment for AIRTRACE RESPONSE |
| :--- | :--- | :--- |
| **Operating System** | Microsoft Windows 10 Pro, Version `10.0.19045` (Build `19045` / 22H2), 64-bit | Supported for WSL2 and Docker Desktop (Windows 10 build ≥ 19041 required). |
| **CPU Model** | `Intel(R) Core(TM) i5-3210M CPU @ 2.50GHz` (3rd Gen Ivy Bridge, 2012) | 64-bit x86_64 (`Architecture = 9`), **2 physical cores / 4 logical processors**. Very slow for Rust compilation and local ZK proving. |
| **CPU Instruction Sets** | `SSE2`, `SSE3`, `SSSE3`, `SSE4.1`, `SSE4.2`, `AVX` = `True`; **`AVX2 = False`**, **`AVX512F = False`** | **CRITICAL LIMITATION:** Lacks AVX2 (introduced in Haswell, 2013) and ADX/BMI2. Prebuilt Groth16 provers (`rapidsnark` / Docker image) frequently crash with `SIGILL (Illegal instruction)` on pre-AVX2 CPUs. |
| **Hardware Virtualization** | `VirtualizationFirmwareEnabled = True`, `SLAT = True`, `VMMonitorModeExtensions = True` | Hardware supports VT-x and SLAT, so WSL2 can technically be enabled, subject to RAM constraints. |
| **GPU** | `Intel(R) HD Graphics 4000` (integrated, driver `10.18.10.4252`) | **No NVIDIA CUDA GPU.** GPU-accelerated RISC Zero proving is unavailable locally. |
| **Installed RAM** | **7.88 GB** usable physical memory (8 GB installed) | **CRITICAL BLOCKER for local proving:** Windows 10 + WSL2 + Docker Desktop leaves < 4–5 GB free. RISC Zero recommends **≥ 16 GB RAM** and warns of OOM errors under **< 10 GB available RAM**. |
| **Disk Space (C:)** | **382.56 GB free** / 488.28 GB total (`105.73 GB` used) | Ample disk space for Rust toolchains, WSL2 virtual disk, Cargo caches, and Docker images. |
| **Disk Space (D:)** | **404.88 GB free** / 443.18 GB total (`38.30 GB` used) | Ample secondary storage. |
| **WSL2 Status** | **Not configured / No distros installed** (`wsl --status` returned usage help; `LxssManager` service absent) | Must be enabled and a Linux distro (Ubuntu 24.04 LTS) installed if using RISC Zero `rzup` and upstream Bash scripts locally. |
| **Docker Desktop** | **Not installed** (`docker` command absent; `C:\Program Files\Docker\...` absent; `com.docker.service` absent) | Linux containers are **not** currently supported or running on this machine. |
| **Windows User Profile Path** | `C:\Users\DEV-GURU#` (contains `#` character) | **Minor environment hazard:** `#` is valid in NTFS paths but can break tools/scripts that parse paths as URIs or unquoted shell strings. Developing inside WSL2 (`/home/<user>`) avoids this cleanly. |

### Network Connectivity (Verified 2026-12-23)

| Endpoint | Probe Method | Verified Result | Relevance |
| :--- | :--- | :--- | :--- |
| `https://github.com` | HTTP HEAD | `HTTP 200` | GitHub repos, `rzup`, OpenZeppelin git deps reachable |
| `https://crates.io/api/v1/crates/*` | HTTP GET (JSON) | `HTTP 200` (valid JSON) | Rust crate downloads reachable *(note: root HEAD returned 404, API GET succeeded)* |
| `https://registry.npmjs.org` | HTTP HEAD | `HTTP 200` | Frontend npm packages reachable |
| `https://soroban-testnet.stellar.org` | JSON-RPC POST (`getVersionInfo`, `getLatestLedger`) | `HTTP 200`, `protocolVersion: 30`, `version: 30.0.1` | Stellar Testnet Soroban RPC reachable |
| `https://horizon-testnet.stellar.org/` | HTTP GET | `HTTP 200`, `stellar-core 30.1.0`, `current_protocol_version: 30` | Stellar Testnet Horizon reachable |
| `https://horizon.stellar.org/` | HTTP GET | `HTTP 200`, `stellar-core 30.0.0`, `current_protocol_version: 30` | Stellar Mainnet Horizon reachable |

---

## 3. Installed Software and Versions

All checks below were executed on `2026-12-23` via official `--version` commands and filesystem inspection of standard Windows install locations (`%USERPROFILE%\.cargo\bin`, `%USERPROFILE%\.rustup`, `%USERPROFILE%\.risc0`, `%USERPROFILE%\.rzup`, `%USERPROFILE%\.stellar`, `C:\Program Files\Docker`, `C:\Program Files\PostgreSQL`, `vswhere.exe`).

| Tool / Component | Status | Verified Version / Output | Resolved Path / Notes |
| :--- | :--- | :--- | :--- |
| **Git** | **Installed and verified** *(bundled)* | `git version 2.47.1.windows.1` | `C:\Users\DEV-GURU#\.gemini\antigravity\bin\git.cmd` *(not installed in `C:\Program Files\Git`; may not be on user PATH outside this shell)* |
| **Node.js** | **Installed and verified** *(bundled)* | `v20.18.1` | `C:\Users\DEV-GURU#\.gemini\antigravity\bin\node.exe` *(LTS v20; compatible with Vite/React/TS)* |
| **npm** | **Installed and verified** *(bundled)* | `10.8.2` | `C:\Users\DEV-GURU#\.gemini\antigravity\bin\npm.cmd` |
| **winget** | **Installed and verified** | Present (Windows App Installer) | `C:\Users\DEV-GURU#\AppData\Local\Microsoft\WindowsApps\winget.exe` |
| **Rust (`rustc`)** | **Missing** | `NOT FOUND` | Absent from PATH and `%USERPROFILE%\.cargo\bin` |
| **Cargo** | **Missing** | `NOT FOUND` | Absent from PATH and `%USERPROFILE%\.cargo\bin` |
| **rustup** | **Missing** | `NOT FOUND` | Absent from PATH and `%USERPROFILE%\.rustup` |
| **Rust Targets (`wasm32v1-none`, `riscv32im-risc0-zkvm-elf`)** | **Missing** | `rustup NOT FOUND` | Cannot install targets until `rustup` and `rzup` are installed |
| **MSVC / Visual Studio C++ Build Tools** | **Missing** | `vswhere.exe NOT FOUND` | Required on native Windows for `x86_64-pc-windows-msvc` Rust linking (not needed if building inside WSL2 Linux) |
| **Docker / Docker Desktop** | **Missing** | `NOT FOUND` | Absent from PATH and `C:\Program Files\Docker` |
| **Docker Compose** | **Missing** | `NOT FOUND` | Absent |
| **WSL2 / Linux Distro** | **Missing** | `wsl --status` returned usage; `LxssManager` not running | Required for RISC Zero `rzup` on Windows and upstream Bash deployment scripts |
| **Stellar CLI (`stellar`)** | **Missing** | `NOT FOUND` | Absent from PATH and `%USERPROFILE%\.stellar` |
| **Soroban CLI (`soroban`)** | **Missing** | `NOT FOUND` | Legacy alias superseded by `stellar-cli` (`stellar contract ...`) |
| **RISC Zero `rzup`** | **Missing** | `NOT FOUND` | Absent from PATH and `%USERPROFILE%\.rzup` |
| **RISC Zero Toolchain (`cargo-risczero`, `r0vm`)** | **Missing** | `NOT FOUND` | Absent from PATH and `%USERPROFILE%\.risc0` |
| **Python 3** | **Missing** | Windows Store alias stub only (`Python was not found`) | Upstream `NethermindEth/stellar-risc0-verifier` `scripts/manage.sh` requires Python 3.11+ (`toml_helper.py`) |
| **PostgreSQL (`psql` / server)** | **Missing** | `NOT FOUND` | Absent from PATH and `C:\Program Files\PostgreSQL` |

---

## 4. Missing Dependencies

Grouped by priority and architectural role:

### Tier 1 — Mandatory for Phase 1 Core Build & Contract Verification
1. **WSL2 (Ubuntu 24.04 LTS)** — Officially recommended Windows host environment for RISC Zero (`rzup`, `cargo-risczero`, `r0vm`) and native execution of upstream Bash/Python scripts (`scripts/manage.sh`). Also sidesteps MSVC Build Tools overhead and the `#` character in `C:\Users\DEV-GURU#`.
2. **Rust + Cargo + `rustup`** (Rust stable `>= 1.91.0` recommended; `>= 1.85.0` minimum for Rust Edition 2024 & `wasm32v1-none`).
3. **Rust Target `wasm32v1-none`** — Mandatory compilation target for Soroban smart contracts (`wasm32-unknown-unknown` is unsupported on modern Rust toolchains due to incompatible Wasm proposals).
4. **Stellar CLI (`stellar-cli` `30.1.0`)** — Mandatory for building (`stellar contract build`), simulating, deploying, and invoking Soroban contracts on Protocol 30 Testnet/Mainnet.
5. **RISC Zero `rzup` (`0.6.1`), `cargo-risczero` (`3.2.0`), `r0vm` (`3.2.0`), and RISC Zero Rust guest toolchain (`risc0`)** — Mandatory for compiling deterministic Rust guest programs and generating/verifying real RISC Zero receipts.
6. **Remote / Cloud Proving Infrastructure (Recommended over local Docker proving)** — Because this workstation has only **7.88 GB RAM**, 2 cores, **no AVX2**, and **no NVIDIA GPU**, real Groth16 STARK-to-SNARK shrink-wrapping MUST be offloaded to either:
   - **Option A (Recommended for Hackathon):** A cloud x86_64 Linux VM (e.g., 4–8 vCPU, ≥ 16–32 GB RAM, AVX2-capable CPU or NVIDIA L4/T4/A10G GPU) running Docker + `risczero/risc0-groth16-prover:v2026-12-01.1` (or CUDA `risc0-groth16` `0.3.0`), **or**
   - **Option B:** **Boundless** (RISC Zero's decentralized proving network succeeding Bonsai) if it supports `risc0-zkvm 3.2.0` Groth16 requests (**UNVERIFIED** — must verify current Boundless 3.2.0 readiness/pricing before relying on it).

### Tier 2 — Required for Full-Stack Application (Phase 2+)
7. **PostgreSQL 16+** (local install inside WSL2 or managed cloud Postgres such as Neon/Supabase/RDS) — Required for application metadata and proof job tracking.
8. **Python 3.11+** (bundled in Ubuntu 24.04 WSL2) — Required if using `NethermindEth/stellar-risc0-verifier`'s `scripts/manage.sh` and `scripts/toml_helper.py`.
9. **System-wide Git & Node.js 20+ inside WSL2** (if developing inside WSL2 so all tools share one cohesive Linux environment).
10. **Docker Desktop** — Only needed locally if running local Stellar quickstart containers or local Postgres; **do not rely on local Docker on this 8 GB / non-AVX2 machine for Groth16 proving**.

---

## 5. Workspace Inspection

Verified via `Get-Location`, `Get-ChildItem -Force -Recurse`, and `git status` / `git log` / `git remote -v`:

| Check | Verified Finding |
| :--- | :--- |
| **Working Directory** | `C:\Projects\AIRTRACE-RESPONSE` |
| **Existing Files / Directories** | **None** (completely empty directory prior to creating `docs/PHASE_0_AUDIT.md`) |
| **Git Repository Status** | **Not a Git repository** (`fatal: not a git repository (or any of the parent directories): .git`) |
| **Workspace Cleanliness** | **Clean** — no untracked files, no modified files, no build artifacts |
| **Configuration to Preserve** | None (greenfield directory) |

---

## 6. Upstream Verifier Findings (`NethermindEth/stellar-risc0-verifier`)

All findings below were **VERIFIED** by directly inspecting the repository tree, commit history, `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, `contracts/*/src/*.rs`, `contracts/groth16-verifier/build.rs`, `contracts/groth16-verifier/parameters.json`, `tools/build-utils/src/lib.rs`, `docs/*.md`, `scripts/*`, and PR benchmark comments on branch `main` at commit `e8ff6ea2` (`2026-04-11`).

### 6.1 Repository Metadata & Maintenance Status
- **Repository:** `https://github.com/NethermindEth/stellar-risc0-verifier`
- **Default Branch / HEAD:** `main` at commit `e8ff6ea2` (`2026-04-11T08:49:38Z`: *"Add deployment management workflow and documentation (#21)"*)
- **License:** `Apache-2.0`
- **Releases:** `0` formal GitHub releases published
- **Audit Status:** `README.md` prominently warns: **`> [!IMPORTANT] This project has not been audited.`**
- **Open Issues / PRs:** 1 open Dependabot PR (`#17`, `time` bump). No PR yet for `soroban-sdk` 30 or RISC Zero `3.1.0`/`3.2.0` parameters.

### 6.2 Workspace & Toolchain Configuration
- **Workspace Members (`Cargo.toml`):**
  - `contracts/interface` (`risc0-interface`)
  - `contracts/groth16-verifier` (`groth16-verifier`)
  - `contracts/risc0-router` (`risc0-router`)
  - `contracts/mock-verifier` (`mock-verifier`)
  - `contracts/timelock` (`timelock`)
  - `contracts/emergency-stop` (`emergency-stop`)
  - `tools/build-utils` (`build-utils`)
- **Rust Edition & Resolver:** `edition = "2024"`, `resolver = "3"` → requires **Rust `>= 1.85.0`**.
- **Toolchain (`rust-toolchain.toml`):** `channel = "stable"`, components `["rustfmt", "clippy"]`.
- **Lint Hygiene:** Strict security-oriented workspace lints: `unsafe_code = "forbid"`, `missing_docs = "deny"`, `unwrap_used = "deny"`, `arithmetic_side_effects = "deny"`, `panicking_overflow_checks = "deny"`.
- **Release Profile:** `opt-level = "z"`, `overflow-checks = true`, `strip = "symbols"`, `panic = "abort"`, `codegen-units = 1`, `lto = true`.

### 6.3 Dependencies (`Cargo.toml` & `Cargo.lock`)
- **`soroban-sdk`:** Declared `"25.1.0"` in `Cargo.toml`; locked to **`25.3.0`** in `Cargo.lock` (`soroban-env-host = 25.0.1`, `stellar-xdr = 25.0.0`).
- **OpenZeppelin Stellar Contracts:** Pinned via Git commit rev `63167bb` (`https://github.com/OpenZeppelin/stellar-contracts`), resolved to `0.6.0` for `stellar-access`, `stellar-macros`, `stellar-governance`, `stellar-contract-utils`. *(Latest on crates.io is `0.8.0`.)*
- **Build-Time Crypto (`build-dependencies` only, NOT compiled into Wasm):** `ark-bn254 = 0.5.0`, `ark-ec = 0.5.0`, `ark-ff = 0.5.0`, `ark-serialize = 0.5.0`, `sha2 = 0.10.9`, `hex = 0.4.3`.
- **RISC Zero Rust Crate Dependencies:** **None** in the contract workspace! The contracts re-implement RISC Zero's `ReceiptClaim` / `Output` tagged SHA-256 hashing and Groth16 BN254 verification directly in `no_std` Soroban Rust. Off-chain host projects must use `risc0-zkvm` and `risc0-ethereum-contracts` (`encode_seal`).

### 6.4 Contract Architecture & Interfaces
Mirrors `risc0/risc0-ethereum`:

```text
TimelockController (owner)
        │
        ▼
RiscZeroVerifierRouter  ──(4-byte seal prefix selector lookup)──▶  EmergencyStop (guardian-owned, permanent pause)
                                                                           │
                                                                           ▼
                                                              RiscZeroGroth16Verifier (stateless, immutable)
```

- **`RiscZeroVerifierInterface` (`contracts/interface/src/lib.rs`):**
  - `verify(env: Env, seal: Bytes, image_id: BytesN<32>, journal: BytesN<32>) -> Result<(), VerifierError>`
  - `verify_integrity(env: Env, receipt: Receipt) -> Result<(), VerifierError>`
  - Generates `RiscZeroVerifierClient` and `RiscZeroVerifierRouterClient` for cross-contract Soroban integration.
- **Error Enum (`VerifierError`):** `InvalidProof = 0`, `MalformedPublicInputs = 1`, `MalformedSeal = 2`, `InvalidSelector = 3`, `AlreadyInitialized = 4`, `SelectorRemoved = 5`, `SelectorInUse = 6`, `SelectorUnknown = 7`.

### 6.5 Groth16 Implementation, Seal Format, Image ID & Journal Digest Handling
- **Compile-Time Parameter Embedding (`contracts/groth16-verifier/build.rs`):**
  - Reads `contracts/groth16-verifier/parameters.json` at compile time and generates `verification_key.rs`, `selector.rs`, `control_root_0.rs`, `control_root_1.rs`, `bn254_control_id.rs`, and `version.rs` into `$OUT_DIR`.
  - **Crucial G2 & Byte-Order Conventions Verified in `build.rs` and `tools/build-utils/src/lib.rs`:**
    - `parameters.json` G2 coordinates map `x1 -> x_im (c1)`, `x2 -> x_re (c0)`, `y1 -> y_im (c1)`, `y2 -> y_re (c0)` and serialize in big-endian Solidity/Soroban order `[x_im, x_re, y_im, y_re]`.
    - `control_root` is byte-reversed and split into `control_root_0` (upper 16 bytes) and `control_root_1` (lower 16 bytes), each left-zero-padded to 32 bytes as `Fr`.
    - `bn254_control_id` is stored verbatim in `parameters.json` (in Solidity byte order — opposite of `risc0` Rust repo) and reversed inside `compute_selector()` when computing the tagged hash `tagged_struct("risc0.Groth16ReceiptVerifierParameters", &[control_root, bn254_control_id_rev, vk_digest])`.
- **Proof Seal Format (`contracts/groth16-verifier/src/types.rs`):**
  - Exact fixed length **`260` bytes** (`SEAL_SIZE`):
    `| selector (4 B) | A (G1, 64 B) | B (G2, 128 B) | C (G1, 64 B) |`
  - Matches `risc0_ethereum_contracts::encode_seal(&receipt)`.
- **Image ID & Journal Digest Handling (`contracts/interface/src/types.rs`):**
  - `verify(seal, image_id, journal)` expects `journal` to be the **32-byte SHA-256 digest of the raw journal bytes** (`sha256(receipt.journal.bytes)`), **NOT** raw journal bytes.
  - Constructs standard `ReceiptClaim::new(&env, image_id, journal_digest)` assuming:
    - `input = [0u8; 32]`
    - `pre_state_digest = image_id`
    - `post_state_digest = 0xa3acc27117418996340b84e5a90f3ef4c49d22c79e44aad822ec9c313e1eb8e2` (halted state)
    - `exit_code = (SystemExitCode::Halted (0), user = [0u8; 8])`
    - `output = Output { journal_digest, assumptions_digest: [0u8; 32] }.digest(&env)` using tagged SHA-256 (`"risc0.Output"` and `"risc0.ReceiptClaim"`).
- **On-Chain Pairing Verification (`contracts/groth16-verifier/src/lib.rs`):**
  - Uses native Soroban host precompiles `env.crypto().bn254()`: `g1_mul`, `g1_add`, `pairing_check` over 5 public signals (`[control_root_0, control_root_1, claim_0, claim_1, bn254_control_id]`) and 6 IC points.
  - Checks `e(-A, B) * e(alpha, beta) * e(vk_x, gamma) * e(C, delta) == 1`.

### 6.6 Currently Embedded `parameters.json` (CRITICAL FINDING)
The upstream `contracts/groth16-verifier/parameters.json` currently embeds:
- **`version`:** `"3.0.0"`
- **`control_root`:** `a54dc85ac99f851c92d7c96d7318af41dbe7c0194edfcc37eb4d422a998c1f56`
- **`bn254_control_id`:** `04446e66d300eb7fb45c9726bb53c793dda407a62e9601618bb43c5c14657ac0`
- **Derived `SELECTOR` (confirmed in `test.rs` `TEST_SEAL[0..4]`):** `0x73c457ba` (`[115, 196, 87, 186]`)

**Why this cannot be used as-is:**
As verified directly in `risc0/risc0` release notes (`v3.1.0` on `2026-11-10` and `v3.2.0` on `2026-12-15`) and `risc0/risc0-ethereum/main/contracts/deployment.toml`:
1. **`v3.0.0` (`0x73c457ba`) is critically vulnerable** to proof-forgery soundness bugs (`GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2`, and the three `v3.2.0` advisories) and is marked **`stopped = true`** on Ethereum Mainnet.
2. **`v3.1.0` (`0x8b38038c`, `0xe71e6620`) is ALSO critically vulnerable** to three independent soundness bugs (`GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`) allowing arbitrary receipt forgery.
3. **`v3.2.0` (`selector 0x2f34b762`, trusted setup `2026-12-01.1`)** is the **only non-vulnerable production RISC Zero release** as of `2026-12-23`. Its exact parameters are published in `risc0/risc0-ethereum` tag `v3.2.0`:
   - `CONTROL_ROOT`: `361e9e5b78c94f38bce5bb51b4c8c0464ade2e6b1a57500bb857a33443d0d775`
   - `BN254_CONTROL_ID`: `069736019ab50c2bf9a78b88153699c17a334997fa665f1cfd9fc8853dcf901b`
   - New `Groth16Verifier.sol` verification key (`alpha`, `beta`, `gamma`, `delta`, `IC[0..5]`).

### 6.7 Deployment Scripts, Tests & Gas Benchmarks
- **Scripts:** `scripts/manage.sh` + `scripts/commands/*.sh` + `scripts/lib.sh` + `scripts/toml_helper.py` manage deploying Timelock + Router, Groth16Verifier + EmergencyStop, MockVerifier (blocked on mainnet), timelocked selector registration/removal, role management, and emergency-stop activation. Requires **Bash, `stellar` CLI, Python 3.11+**, and expects builds in `target/wasm32v1-none/release` via `stellar contract build --optimize`.
- **Tests & CI:** `.github/workflows/build-and-test.yml`, `linter.yml`, `dependency-audit.yml`, `ub-detection.yml`, `gas-benchmark.yml`.
- **Upstream Gas Benchmarks (Verified from PRs `#11`, `#12`, `#13` CI reports on `soroban-sdk` 25.x):**

| Benchmark (Direct Verifier Call) | CPU Instructions | Memory Bytes | % of Mainnet Limit (400M CPU / 40 MiB RAM) |
| :--- | ---: | ---: | :--- |
| `verify()` | `35,242,496` | `209,473` (~0.20 MiB) | ~8.8% CPU / ~0.5% RAM |
| `verify_integrity()` | `35,192,397` | `205,477` (~0.20 MiB) | ~8.8% CPU / ~0.5% RAM |
| `ReceiptClaim::digest()` | `91,149` | `7,467` | ~0.02% CPU |

*Note: Production calls traverse `AIRTRACE Incident Contract -> VerifierRouter -> EmergencyStop -> Groth16Verifier`, adding cross-contract invocation and persistent storage read/write overhead. Full end-to-end Protocol 30 Testnet resource usage is **UNVERIFIED** until Phase 1 simulation.*

---

## 7. Version Compatibility Matrix

All latest crate versions and Stellar protocol versions below were **VERIFIED** directly via `crates.io` API, GitHub Releases API, Stellar Horizon, and Soroban RPC on `2026-12-23`.

| Component | Upstream Verifier Repo (`e8ff6ea2`) | Latest Stable (`2026-12-23`) | Required Target for AIRTRACE | Verification Status | Notes / Constraints |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Stellar Testnet / Mainnet Protocol** | Built for Protocol 25 (BN254 CAP-0074) | **Protocol 30 ("Bell")** (`stellar-core 30.1.0` Testnet / `30.0.0` Mainnet) | **Protocol 30** | **VERIFIED (Live)** | Protocol 30 includes Protocol 25 BN254 host functions plus CAP-84/87/88. |
| **`soroban-sdk`** | `25.1.0` (`25.3.0` in `Cargo.lock`) | **`30.1.0`** (`2026-12-18`) | **`25.3.0` (verifier as-is) or `30.1.0` (AIRTRACE contracts)** | **UNVERIFIED** | Deploying SDK 25.3.0 verifier Wasm on Protocol 30 Testnet is expected to work via host backwards compatibility, OR upgrading the verifier workspace to SDK 30.1.0 + OZ `0.8.0` may be preferred. **Must be empirically compiled and tested in Phase 1 — do not upgrade blindly.** |
| **`stellar-cli`** | Unpinned (`cargo install stellar-cli --locked`) | **`30.1.0`** (`2026-12-16`) | **`30.1.0`** | **VERIFIED (Rule)** / **UNVERIFIED (Build)** | Official Stellar rule: `stellar-cli` major version **must be `>=` `soroban-sdk` major version**. `stellar-cli 30.1.0` satisfies both SDK 25 and SDK 30. |
| **OpenZeppelin Stellar Contracts** (`stellar-access`, `stellar-governance`, `stellar-macros`, `stellar-contract-utils`) | Git rev `63167bb` (`0.6.0`) | **`0.8.0`** (`2026-10-20`) | Match verifier `soroban-sdk` version | **UNVERIFIED** | If verifier stays on `soroban-sdk 25.3.0`, keep rev `63167bb`. If upgrading verifier to `soroban-sdk 30.1.0`, verify OZ `0.8.0` compatibility with SDK 30. |
| **Rust Toolchain (Host & Contracts)** | `stable` (`edition = "2024"`, `resolver = "3"`) | Rust stable (≥ `1.91+` for SDK 30) | **Rust stable `>= 1.91.0`** | **VERIFIED (Docs)** | Minimum `1.85.0` for Edition 2024; `1.84+` for `wasm32v1-none`; `1.91.0+` recommended for `soroban-sdk` v30. |
| **Soroban Wasm Target** | `wasm32v1-none` (in `scripts/lib.sh` & `scripts/README.md`) | `wasm32v1-none` | **`wasm32v1-none`** | **VERIFIED** | `wasm32-unknown-unknown` is deprecated/broken for Soroban on Rust ≥ 1.82 due to reference-types/multi-value Wasm proposals. |
| **RISC Zero Host & Guest SDK (`risc0-zkvm`)** | Docs say `"^3.0"`; `parameters.json` is **`3.0.0`** | **`3.2.0`** (`2026-12-15`) | **`3.2.0` (MANDATORY)** | **VERIFIED (Security)** / **UNVERIFIED (Soroban E2E)** | **Critical:** `<= 3.1.0` has proof-forgery bugs and will be yanked from crates.io. `3.2.0` changes `control_root`, `bn254_control_id`, trusted setup (`2026-12-01.1`), and selector (`0x2f34b762`). |
| **`risc0-groth16`** | N/A (not in contract workspace) | **`3.0.7`** (`2026-12-15`) | **`3.0.7`** (transitive via `risc0-zkvm 3.2.0`) | **VERIFIED (Release Notes)** | Uses trusted setup `2026-12-01.1`. |
| **`risc0-build`** | N/A | **`3.0.8`** (`2026-12-15`) *(ignore `5.0.0-rc.1`)* | **`3.0.8`** | **VERIFIED (Release Notes)** | Matches `risc0-zkvm 3.2.0`. |
| **`risc0-ethereum-contracts`** (for `encode_seal`) | Docs say `"^3.0"` | **`3.2.0`** (`2026-12-15`) | **`3.2.0`** | **VERIFIED (Release Notes)** | `Selector::groth16_latest()` returns `0x2f34b762`. |
| **RISC Zero CLI (`rzup`, `cargo-risczero`, `r0vm`)** | Unpinned | `rzup 0.6.1`, `cargo-risczero 3.2.0`, `r0vm 3.2.0` | **Exact `3.2.0` match** | **VERIFIED (Release Notes)** | **Warning:** An older `r0vm` proves with old circuits and fails `3.2.0` verification. |
| **Groth16 Prover Runtime (CPU vs CUDA)** | Docker on x86_64 | Docker: `risczero/risc0-groth16-prover:v2026-12-01.1` · CUDA: `rzup` `risc0-groth16 0.3.0` | **Remote x86_64 Linux VM (AVX2+, ≥ 16–32 GB RAM) or GPU** | **VERIFIED (Incompatibility on Local Host)** | **Incompatible with local 7.88 GB RAM / non-AVX2 i5-3210M.** Must offload proving. |
| **Groth16 Verifier Parameters (`parameters.json`)** | `3.0.0` (`0x73c457ba`) — **VULNERABLE** | `3.2.0` (`0x2f34b762`) in `risc0-ethereum v3.2.0` | **Custom-updated `parameters.json` for `3.2.0`** | **UNVERIFIED (Integration)** | Updating `parameters.json` + verifying derived selector == `0x2f34b762` + verifying real `3.2.0` proof on Soroban is a **Phase 1 Gate**. |

### Stellar Soroban Transaction Resource Limits (Mainnet Reference)
- **CPU Instructions:** `400,000,000` per transaction (`verify()` direct benchmark: ~35.2M = ~8.8%).
- **Memory (RAM):** `41,943,040` bytes (~40 MiB) per transaction (`verify()` direct benchmark: ~209 KB = ~0.5%).
- **Transaction Size:** `132,096` bytes max (260-byte Groth16 seal + 32-byte `image_id` + 32-byte `journal_digest` + incident payload is < 2 KB).
- **Disk Reads / Writes:** Max 200 read entries (200 KB), 200 write entries (132 KB), 400 footprint entries.
- **Contract Compilation Constraint:** Compiled Wasm must stay well below Soroban max contract size (64 KB–128 KB protocol limit depending on config; `groth16-verifier` with native BN254 host functions and `opt-level = "z"` + `stellar contract build --optimize` keeps Wasm compact; exact compiled size **UNVERIFIED** until built).

---

## 8. Technical Risks

| ID | Risk | Severity | Likelihood | Impact & Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | **Local Workstation Cannot Run Groth16 Proving** (7.88 GB RAM, 2-core 2012 i5-3210M, `AVX2=False`, no NVIDIA GPU) | **CRITICAL** | **Very High (Near Certain)** | Local Docker Groth16 shrink-wrapping will likely OOM or crash with `SIGILL` (`Illegal instruction`), or take prohibitively long. **Mitigation:** Provision an inexpensive cloud x86_64 Linux prover box (e.g., 8 vCPU / 16–32 GB RAM AVX2 CPU or 1x NVIDIA T4/L4 GPU) for the backend proving worker and PoC proving, OR evaluate Boundless `v3.2.0` remote proving. Keep local machine for Rust/Soroban coding, unit tests, and frontend/backend dev. |
| **R2** | **Upstream Verifier `parameters.json` Mismatch with `risc0-zkvm 3.2.0`** | **CRITICAL** | **Certain (Verified)** | Out-of-the-box `stellar-risc0-verifier` expects selector `0x73c457ba` (`v3.0.0`), while `risc0-zkvm 3.2.0` produces selector `0x2f34b762`. Verification will fail immediately with `InvalidSelector` (and `v3.0.0` is insecure). **Mitigation:** Update `parameters.json` from `risc0/risc0-ethereum` `v3.2.0` (`ControlID.sol` + `Groth16Verifier.sol`), verify `build.rs` outputs `SELECTOR: 2f34b762`, and validate with a real `3.2.0` receipt in Phase 1. |
| **R3** | **Soroban SDK 25.3.0 vs Protocol 30 / `stellar-cli 30.1.0` Friction** | **HIGH** | **Medium** | `stellar-risc0-verifier` uses `soroban-sdk 25.3.0` + OpenZeppelin git rev `63167bb`, while live Testnet/Mainnet run Protocol 30 and latest CLI is `30.1.0`. Build/deploy or cross-contract client crate (`risc0-interface`) version unification could hit breaking changes if AIRTRACE contracts use SDK 30. **Mitigation:** Test building/deploying verifier on Protocol 30 Testnet first in Phase 1; align `risc0-interface` / workspace SDK version explicitly before writing application contracts. |
| **R4** | **Groth16 Coordinate / Endianness Transcription Error When Updating `parameters.json`** | **HIGH** | **Medium** | `build.rs` uses specific G2 ordering (`x1 = im`, `x2 = re`) and Solidity byte order for `bn254_control_id`. A single swapped coordinate breaks verification or derives the wrong selector. **Mitigation:** Treat exact selector match (`0x2f34b762` matching `risc0/risc0-ethereum` `deployment.toml`) as a deterministic checksum of `parameters.json` correctness, followed by verifying a real `3.2.0` Groth16 proof. |
| **R5** | **Windows Native vs WSL2 Friction & `#` in `C:\Users\DEV-GURU#`** | **MEDIUM** | **High** | RISC Zero `rzup` is Linux/WSL2-first; `scripts/manage.sh` requires Bash + Python 3.11+; `#` in Windows home path can break tooling. **Mitigation:** Perform all Rust, RISC Zero, and Stellar CLI work inside WSL2 Ubuntu 24.04 (clean `/home/<user>` path, project located on Linux ext4 filesystem for fast Cargo I/O, or synced via Git). |
| **R6** | **Hackathon Timeline Compression vs Solo Developer Bandwidth** | **HIGH** | **High** | Installing WSL2 + Rust + Stellar + RISC Zero + updating verifier to 3.2.0 + standing up remote Groth16 proving + contracts + backend + Postgres + React UI is ambitious for a solo dev. **Mitigation:** Gate everything on the minimal Phase 1 PoC (Section 11) before touching UI/Postgres; use managed Postgres and a minimal single-prover cloud VM. |
| **R7** | **Soroban Persistent Storage TTL Expiration on Router Mappings** | **MEDIUM** | **Low (Hackathon) / High (Mainnet)** | `RiscZeroVerifierRouter` stores selector mappings in persistent storage with 90-day TTL extended only on read. Infrequently accessed selectors can archive if not kept alive. **Mitigation:** Include TTL monitoring / periodic keep-alive in Mainnet operations runbook. |
| **R8** | **Crate Yanking of Pre-3.2.0 RISC Zero Crates** | **MEDIUM** | **High** | RISC Zero `v3.2.0` release notes explicitly announce that earlier affected versions (`<= 3.1.0`) will be yanked from `crates.io`. **Mitigation:** Pin directly to `risc0-zkvm = "3.2.0"`, `risc0-groth16 = "3.0.7"`, `risc0-build = "3.0.8"`, `risc0-ethereum-contracts = "3.2.0"`. |

---

## 9. Security Concerns

| ID | Concern | Severity | Details & Required Safeguards |
| :--- | :--- | :--- | :--- |
| **S1** | **Critical Proof-Forgery Vulnerabilities in RISC Zero `<= 3.1.0`** | **CRITICAL** | Advisories `GHSA-g6qg-9j8p-7j87`, `GHSA-mm6c-35cm-g4x2` (fixed in `3.1.0`) and `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg` (fixed in `3.2.0`) allow an attacker to forge valid Groth16 receipts for arbitrary `image_id` and `journal`. **Safeguard:** Strictly forbid `<= 3.1.0` provers and verifiers. Deploy **only** `v3.2.0` (`selector 0x2f34b762`). |
| **S2** | **Upstream `stellar-risc0-verifier` Is Unaudited** | **HIGH** | Upstream `README.md` explicitly states: *"This project has not been audited."* **Safeguard:** Acceptable for Stellar Testnet and hackathon demo; **must undergo independent security review / audit before high-value Stellar Mainnet deployment**. Specifically audit BN254 point validation, `ReceiptClaim` digest hashing, `EmergencyStop`, and `TimelockController`. |
| **S3** | **Mock Verifier / `DEV_MODE=1` Contamination Risk** | **HIGH** | `RiscZeroMockVerifier` provides zero cryptographic security (accepts trivial `selector \|\| claim_digest` seals). **Safeguard:** Never deploy `mock-verifier` to Mainnet, never register its selector on a production router, and enforce CI/runtime checks that reject `RISC0_DEV_MODE=1` and non-`0x2f34b762` selectors. |
| **S4** | **Stateless Verifier Replay & Unpinned `image_id` Attacks** | **HIGH** | `RiscZeroGroth16Verifier` is stateless — the same valid `(seal, image_id, journal_digest)` verifies indefinitely, and any arbitrary guest program produces a valid proof for its own `image_id`. **Safeguard:** AIRTRACE's Soroban incident contract MUST (a) pin an explicit allowlisted `image_id` matching the audited environmental guest ELF, (b) validate/parse the committed journal digest against submitted incident metadata, and (c) enforce on-chain replay protection (unique `incident_id` / nullifier storage). |
| **S5** | **Timelock, Guardian & Deployer Key Compromise** | **HIGH** | On Mainnet, a single hot key controlling Timelock proposer/executor or EmergencyStop guardian creates a single point of failure (note: `estop()` and `remove_verifier()` are **irreversible**). **Safeguard:** Use `min_delay = 0` only on Testnet; enforce `min_delay = 604800` (7 days) on Mainnet, renounce Timelock bootstrap admin, separate guardian and timelock keys, and use hardware/multisig signers for Mainnet. |
| **S6** | **Deterministic Environmental Data Processing & Oracle/Input Trust** | **MEDIUM** | A zkVM proof proves *correct execution of the Rust computation on given inputs*, **not** that raw sensor/satellite input data was authentic unless the guest verifies input provenance (e.g., signed telemetry, Merkle inclusion, or committed dataset hashes). **Safeguard:** Explicitly document the input trust boundary and commit raw input hashes (and/or data source signatures) inside the guest journal. |
| **S7** | **Secret & Key Hygiene** | **MEDIUM** | Never commit `.env`, Stellar secret keys (`S...`), or Postgres credentials to Git; keep Testnet and Mainnet keys strictly separated. |

---

## 10. Exact Installation Commands for Missing Dependencies

> **NOTE:** Per Phase 0 rules, **none** of these commands have been executed yet. Review and approve before running in Phase 1.

### Path A (Recommended): WSL2 Ubuntu 24.04 Local Dev + Remote Cloud Groth16 Prover

#### Step 1 — Enable WSL2 & Install Ubuntu 24.04 (Run in **Elevated Windows PowerShell**)
```powershell
wsl --install -d Ubuntu-24.04
# Reboot Windows when prompted, then open Ubuntu-24.04 and create a Linux user (avoid '#' in username).
```

#### Step 2 — System Build Essentials & Python 3 (Run inside **WSL2 Ubuntu 24.04**)
```bash
sudo apt update && sudo apt install -y \
  build-essential pkg-config libssl-dev libudev-dev \
  curl git ca-certificates python3 python3-pip
```

#### Step 3 — Install Rust, `rustup`, and Soroban Wasm Target (Run inside **WSL2 Ubuntu 24.04**)
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustup target add wasm32v1-none
rustup component add rustfmt clippy
rustc --version && cargo --version && rustup target list --installed
```

#### Step 4 — Install Stellar CLI `v30.1.0` (Run inside **WSL2 Ubuntu 24.04**)
```bash
cargo install --locked stellar-cli --version 30.1.0
stellar --version
```

#### Step 5 — Install RISC Zero `rzup`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`, and Rust Guest Toolchain (Run inside **WSL2 Ubuntu 24.04**)
```bash
curl -L https://risczero.com/install | bash
export PATH="$HOME/.risc0/bin:$PATH"
# Also add `export PATH="$HOME/.risc0/bin:$PATH"` to ~/.bashrc
rzup install cargo-risczero 3.2.0
rzup install r0vm 3.2.0
rzup install rust
rzup show
cargo risczero --version
```

#### Step 6 — Install Node.js 20 LTS & PostgreSQL (Phase 2+, inside **WSL2 Ubuntu 24.04**)
```bash
# Node.js 20 LTS (or use nvm)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node --version && npm --version

# PostgreSQL (optional locally if not using managed cloud Postgres)
sudo apt install -y postgresql postgresql-contrib
psql --version
```

#### Step 7 — Remote Cloud Prover Setup (On an **x86_64 AVX2+ Linux VM with ≥ 16–32 GB RAM**, or NVIDIA CUDA GPU)
```bash
# 1. Install Docker Engine on Ubuntu 24.04 VM:
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"

# 2. Pre-pull the RISC Zero v3.2.0 Groth16 prover image (CPU / non-CUDA):
docker pull risczero/risc0-groth16-prover:v2026-12-01.1

# 3. Install Rust + rzup + cargo-risczero 3.2.0 + r0vm 3.2.0 (same as Steps 3 & 5 above).
# (If the cloud VM has an NVIDIA CUDA GPU, also run: rzup install risc0-groth16)
```

### Optional Native Windows Path (Only if NOT using WSL2 for Stellar/Node — NOT recommended for RISC Zero `rzup`)
```powershell
# Only needed if running Rust/Stellar natively on Windows:
winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install --id Rustlang.Rustup
winget install --id Git.Git
winget install --id OpenJS.NodeJS.LTS
winget install --id Docker.DockerDesktop
```
*(Reminder: Installing Docker Desktop on this 7.88 GB / non-AVX2 Windows host will still **not** make local Groth16 proving viable.)*

---

## 11. Proof-of-Concept Readiness & Exact Next Steps

Per Phase 0 rules, **no PoC code has been implemented yet**. The smallest practical Phase 1 Proof-of-Concept required to prove end-to-end cryptographic and on-chain feasibility consists of 7 sequential gates (using **real** `v3.2.0` Groth16 proofs only — **zero** mock proofs or `RISC0_DEV_MODE=1`):

### Minimal Phase 1 PoC Scope (7 Gates)

| Gate | Deliverable | Acceptance Criterion |
| :--- | :--- | :--- |
| **1. Minimal Rust Guest Program** | Standalone `no_std`/`std` RISC Zero guest compiled with `risc0-zkvm = "3.2.0"` and `risc0-build = "3.0.8"` | Deterministic ELF builds cleanly and outputs a fixed 32-byte `IMAGE_ID`. |
| **2. Deterministic Computation** | Fixed-point (integer, zero floating-point non-determinism) environmental threshold check (e.g., input `{sensor_id, timestamp, pm25_ug_m3_x100, threshold_x100}` → commits canonical `IncidentSummary` struct + input SHA-256 hash to journal) | Identical inputs produce identical `journal` bytes and `journal_digest = sha256(journal)` across runs. |
| **3. Real RISC Zero Receipt** | Execute guest via `r0vm 3.2.0` on remote x86_64 prover VM (or upgraded machine) with `RISC0_DEV_MODE` unset/0 | Produces a genuine composite/succinct STARK receipt verifiable off-chain via `receipt.verify(IMAGE_ID)`. |
| **4. Real Groth16 Proof Generation** | Run `default_prover().prove_with_opts(env, ELF, &ProverOpts::groth16())` using `risczero/risc0-groth16-prover:v2026-12-01.1` (or CUDA `risc0-groth16 0.3.0`) and encode with `risc0_ethereum_contracts::encode_seal(&receipt)` (`v3.2.0`) | Produces a 260-byte `seal` whose first 4 bytes equal **`0x2f34b762`**. |
| **5. Local Off-Chain Verification** | Verify Groth16 receipt locally via `receipt.verify(IMAGE_ID)` in Rust host binary | Returns `Ok(())` without `DEV_MODE`. |
| **6. Soroban Contract Verification (Local Unit Test)** | Fork/vendor `NethermindEth/stellar-risc0-verifier`, update `contracts/groth16-verifier/parameters.json` to RISC Zero `v3.2.0` (`CONTROL_ROOT`, `BN254_CONTROL_ID`, `2026-12-01.1` VK), compile for `wasm32v1-none`, confirm `build.rs` emits `SELECTOR: 2f34b762`, and run `cargo test` with the real PoC `(seal, image_id, journal_digest)` | `RiscZeroGroth16Verifier::verify()` and `RiscZeroVerifierRouter::verify()` return `Ok(())` for the real proof and reject tampered `journal_digest`, tampered `image_id`, and tampered `seal` bytes. Record actual CPU instructions and RAM bytes. |
| **7. Live Stellar Protocol 30 Testnet Transaction** | Deploy `Groth16Verifier` (+ `EmergencyStop` + `VerifierRouter` + `TimelockController` with `min_delay=0`) to Stellar Testnet using `stellar-cli 30.1.0`, register selector `2f34b762`, and submit an actual signed Testnet transaction invoking `verify(seal, image_id, journal_digest)` | On-chain Testnet transaction succeeds (confirmed ledger + tx hash), confirming Protocol 30 compatibility, Wasm validity, and fee/resource budget headroom. |

### Exact Ordered Next Steps (Pending Explicit User Approval to Enter Phase 1)
1. **Decide Proving Strategy:** Confirm whether to provision a cloud x86_64 Linux VM (≥ 16–32 GB RAM, AVX2 or NVIDIA GPU) for the Groth16 proving worker, or switch to a higher-spec local workstation.
2. **Initialize Git & Environment:** Initialize Git in `C:\Projects\AIRTRACE-RESPONSE`, install WSL2 Ubuntu 24.04, Rust stable (`>= 1.91.0` + `wasm32v1-none`), `stellar-cli 30.1.0`, and RISC Zero `3.2.0` (`rzup`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`).
3. **Execute Phase 1 PoC (Gates 1–7):** Update `stellar-risc0-verifier` `parameters.json` to `v3.2.0` (`0x2f34b762`), verify `soroban-sdk` 25.3.0 vs 30.1.0 build/deploy compatibility on Protocol 30 Testnet, generate one real `3.2.0` Groth16 proof, and submit one real Testnet verification transaction.
4. **Only After Gate 7 Passes:** Proceed to Phase 2 (AIRTRACE Soroban incident contract, backend proving job queue + PostgreSQL, and React + TypeScript frontend).

---

## 12. Go / Conditional Go / No-Go Recommendation

### Verdict: **CONDITIONAL GO**

- **Proposed Cryptographic & On-Chain Stack (`Rust + RISC Zero v3.2.0 Groth16 + Stellar Soroban Protocol 30`):** **VIABLE (GO)**, provided all three conditions below are satisfied.
- **Local Groth16 Proving on Current Hardware (`i5-3210M / 7.88 GB RAM / AVX2=False / no GPU`):** **NO-GO.**
- **Deploying Upstream `NethermindEth/stellar-risc0-verifier` Default Parameters (`v3.0.0` / `0x73c457ba`):** **HARD NO-GO** (critically vulnerable to proof forgery and incompatible with `risc0-zkvm 3.2.0`).

### Mandatory Conditions to Proceed (Phase 1 Entry Criteria)
1. **Offload Groth16 Proving:** Use a remote x86_64 AVX2+ Linux VM (≥ 16–32 GB RAM or CUDA GPU) — or verify Boundless `3.2.0` support — for all real Groth16 proof generation.
2. **Upgrade Verifier Parameters to RISC Zero `v3.2.0` (`0x2f34b762`):** Update `parameters.json` from `risc0/risc0-ethereum` `v3.2.0` and pin all host/guest/CLI tooling to `3.2.0` (`risc0-zkvm 3.2.0`, `risc0-groth16 3.0.7`, `risc0-build 3.0.8`, `risc0-ethereum-contracts 3.2.0`, `r0vm 3.2.0`).
3. **Pass the 7-Gate Phase 1 PoC Before Building Application Layers:** Empirically compile and verify a real `v3.2.0` Groth16 proof through the Soroban verifier on live **Stellar Protocol 30 Testnet** before starting backend API, PostgreSQL schema, or React frontend development.
4. **Mainnet Security Gate (Pre-Production):** Because `NethermindEth/stellar-risc0-verifier` is **unaudited**, Mainnet deployment must remain gated behind a security review/audit of both the customized `v3.2.0` verifier and AIRTRACE's application contract (including `image_id` pinning, replay protection, and 7-day Timelock + multisig governance).
