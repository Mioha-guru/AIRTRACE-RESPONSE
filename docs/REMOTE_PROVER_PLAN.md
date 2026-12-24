# AIRTRACE RESPONSE — Remote Proving Infrastructure Plan

**Phase:** Phase 1 (Planning Only — **NO servers provisioned, NO accounts created, NO costs incurred**)  
**Target Proving Stack:** RISC Zero `3.2.0` (`risc0-zkvm 3.2.0`, `r0vm 3.2.0`, `cargo-risczero 3.2.0`, `risc0-groth16` crate `3.0.7` / CUDA component `0.3.0`, Docker prover `risczero/risc0-groth16-prover:v2026-12-01.1`)

---

## 1. Why Remote Proving Is Mandatory

Phase 0 hardware verification established that the local development workstation cannot reliably execute RISC Zero Groth16 proving:

| Local Workstation Metric | Verified Value | RISC Zero `3.2.0` Groth16 Requirement | Status |
| :--- | :--- | :--- | :--- |
| **CPU** | Intel Core i5-3210M (2 cores / 4 threads, 2012 Ivy Bridge) | Modern `x86_64` multi-core CPU (4–16+ vCPU) | **Insufficient** |
| **CPU ISA Extensions** | `AVX = True`, **`AVX2 = False`**, `AVX512F = False` (no ADX/BMI2) | `x86_64` with **AVX2** (and ADX recommended for `rapidsnark`) | **Incompatible (`SIGILL` risk)** |
| **RAM** | **7.88 GB** physical (Windows 10 leaves ~3–4 GB free) | **≥ 16 GB minimum**, **32 GB recommended** (OOM risk < 10 GB) | **Hard Blocker** |
| **GPU** | Intel HD Graphics 4000 (no CUDA) | Optional NVIDIA CUDA GPU (accelerates STARK + Groth16 dramatically) | **Unavailable** |
| **Container Runtime** | Docker Desktop absent; WSL2 not yet enabled | Linux Docker Engine (for CPU Groth16 image) or native CUDA (`risc0-groth16 0.3.0`) | **Unavailable locally** |

---

## 2. Minimum & Recommended Remote Prover Specification

| Parameter | Minimum Viable (CPU Docker Prover) | Recommended (Fast Hackathon CPU) | Optional Accelerated (CUDA GPU) |
| :--- | :--- | :--- | :--- |
| **OS** | Ubuntu 24.04 LTS (`x86_64`) | Ubuntu 24.04 LTS (`x86_64`) | Ubuntu 24.04 LTS (`x86_64`) + NVIDIA Drivers / CUDA 12.x |
| **CPU Architecture** | `x86_64` (**AMD EPYC** or **Intel Xeon 4th Gen+**, verified `avx2`) | 8+ dedicated `x86_64` vCPUs (**AMD EPYC Milan/Genoa** or **Intel Xeon Sapphire Rapids**, verified `avx2`) | 4–8 `x86_64` vCPUs (`avx2`) + 1× NVIDIA L4 / T4 / RTX 4090 / A10G (≥ 16–24 GB VRAM) |
| **RAM** | **16 GB** (minimum; tighter segment limits required) | **32 GB** (comfortable headroom for STARK + Groth16 shrink-wrap + Docker + Rust builds) | **32 GB** system RAM |
| **Disk (NVMe SSD)** | **≥ 80 GB** free (OS + Rust + Cargo cache + `risc0-groth16` Docker image + zkey/proving artifacts ~25–40 GB) | **160–240 GB** NVMe SSD | **100–200 GB** NVMe SSD |
| **Docker** | Docker Engine CE (native Linux, no Desktop GUI overhead) | Docker Engine CE | Optional (`rzup install risc0-groth16` `0.3.0` runs natively on CUDA) |
| **Network** | Public IPv4/IPv6, outbound HTTPS (GitHub, crates.io, Docker Hub); inbound SSH (key-only) | Same + firewall restricting SSH to developer IP | Same |

---

## 3. Cloud Provider Comparison (CPU `x86_64` AVX2+ On-Demand Instances)

Pricing and specs below were researched via web search on `2026-12-23`. **Verify live regional pricing on the provider console prior to provisioning** (regional VAT, IPv4 add-ons, and egress fees vary).

| Provider | Instance Tier | vCPU / Architecture | RAM | Storage | AVX2 Support | Approx. Hourly Cost | Monthly Cap / 730h Est. | Docker & Linux Support | Security & Termination |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Hetzner Cloud** *(Top Pick — Dedicated CPU)* | **CCX23** | 4 Dedicated AMD EPYC | 16 GB | 160 GB NVMe | **Yes** (AMD EPYC Milan/Genoa) | ~`€0.118/hr` (~`$0.13/hr`) | ~`€73.49/mo` cap | Native Ubuntu 24.04 + Docker | Cloud Firewall, SSH keys, instant CLI/UI delete (`hcloud server delete`), hourly billing |
| **Hetzner Cloud** *(Recommended — 32 GB)* | **CCX33** | 8 Dedicated AMD EPYC | 32 GB | 240 GB NVMe | **Yes** (AMD EPYC Milan/Genoa) | ~`€0.189/hr` (~`$0.21/hr`) | ~`€117.99/mo` cap | Native Ubuntu 24.04 + Docker | Same; best price-to-performance for dedicated 32 GB RAM + 8 vCPU |
| **Linode / Akamai** | **Shared 16 GB / 32 GB** | 6–8 Shared `x86_64` | 16 GB / 32 GB | 320 / 640 GB SSD | **Yes** (modern AMD EPYC / Xeon; verify via `/proc/cpuinfo` after boot) | `$0.144/hr` (16 GB) / `$0.288/hr` (32 GB) | `$96/mo` / `$192/mo` cap | Native Ubuntu 24.04 + Docker | Cloud Firewall, SSH keys, instant destroy via CLI/UI |
| **Vultr** | **Optimized Dedicated 16 / 32 GB** | 4 / 8 Dedicated AMD/Intel | 16 GB / 32 GB | Bundled NVMe | **Yes** (modern Xeon/EPYC) | ~`$0.164–$0.18/hr` (16 GB) / ~`$0.33–$0.36/hr` (32 GB) | ~`$120/mo` / ~`$240/mo` cap | Native Ubuntu 24.04 + Docker | Firewall groups, SSH keys, instant destroy |
| **DigitalOcean** | **General Purpose Dedicated** | 4 / 8 Dedicated `x86_64` | 16 GB / 32 GB | 128–160+ GB NVMe | **Yes** (verify `/proc/cpuinfo`) | ~`$0.188/hr` (16 GB) / ~`$0.375/hr` (32 GB) | `$126/mo` / `$252/mo` cap | Native Ubuntu 24.04 + Docker | Cloud Firewalls, SSH keys, instant Droplet destroy |
| **AWS EC2** | **`m7i.xlarge` / `m7i.2xlarge` / `c7i.4xlarge`** | 4 / 8 / 16 Intel 4th Gen Xeon (Sapphire Rapids) | 16 GB / 32 GB | EBS billed separately | **Yes** (AVX2 + AVX-512 + ADX guaranteed) | `$0.20/hr` (`m7i.xlarge`) / `$0.40/hr` (`m7i.2xlarge`) / `$0.70/hr` (`c7i.4xlarge`) | ~$147–$500/mo (+ EBS/egress) | Native Ubuntu 24.04 + Docker | IAM, Security Groups, per-second billing (60s min), instant terminate (`aws ec2 terminate-instances`) |

### Cost Control Estimate for Hackathon / PoC (Updated in Phase 2A)
- **Measured Pipeline Footprint (Phase 2A Lockfiles):**
  - `prover/Cargo.lock`: `531` Rust crates (`risc0-zkvm 3.2.0`, `risc0-groth16 3.0.7`, `risc0-build 3.0.8`, `risc0-ethereum-contracts 3.2.0`, `4.2.0` circuits) + `prover/methods/guest/Cargo.lock`: `160` crates.
  - Expected disk usage on remote prover: ~`25–40 GB` total (Ubuntu 24.04 + `build-essential` + Rust + `rzup 0.6.1` / `r0vm 3.2.0` / `cargo-risczero 3.2.0` + `risczero/risc0-groth16-prover:v2026-12-01.1` Docker image + Cargo build cache).
- **Phase 2B Ephemeral Session Estimate (Real PoC Proof Generation):**
  - **Hetzner Cloud CCX33** (8 dedicated AMD EPYC vCPU, 32 GB RAM, 240 GB NVMe, ~`€0.189/hr`):
    - Initial setup + compiling `airtrace-pm25-guest` & `airtrace-host` + generating 2–5 real `3.2.0` Groth16 proofs: ~**2–4 hours** ≈ **`€0.38–€0.76`** (`~$0.42–$0.85`).
    - Full hackathon testing across multiple short sessions (10–20 hours total): **~`€2–€4` total** (`~$2.20–$4.50`).
  - **AWS EC2 `m7i.2xlarge`** (8 vCPU Intel 4th Gen Xeon, 32 GB RAM, ~`$0.40/hr` + 100 GB gp3 EBS ~`$0.011/hr`):
    - Phase 2B PoC session (2–4 hours): **~`$0.85–$1.65`**; 10–20 hours total: **~`$4.20–$8.50`**.
- **Exact Phase 2B Proving Command (Run on Remote Linux Prover After Step 4):**
  ```bash
  git clone <repo-url> airtrace-response && cd airtrace-response/prover
  git checkout phase-2a/verifier-and-proof-pipeline
  unset RISC0_DEV_MODE
  cargo run --release -p airtrace-host -- fixtures/sample_pm25_incident.json proof-bundle.json
  # Copy ONLY proof-bundle.json back to local workstation via scp, then destroy VM!
  ```
- **Note on Billing Traps:** Stopping/powering off a VM on Hetzner, DigitalOcean, Vultr, and Linode **still bills for reserved compute/storage** until the instance is **deleted/destroyed**. On AWS EC2, stopped instances stop compute billing but **EBS volumes continue billing** until deleted. Always **delete/terminate** both instance and unattached volumes when finished.

---

## 4. Security Architecture for the Remote Prover

1. **Zero Signing Keys on the Prover:**
   - **NEVER** place Stellar secret keys (`S...`), deployer wallets, or Mainnet credentials on the remote prover VM.
   - The prover ONLY receives canonicalized environmental inputs and returns unsigned `(seal, image_id, journal, journal_digest)`. All Stellar transaction signing happens separately on the local workstation or isolated signer.
2. **Network Hardening:**
   - Disable SSH password authentication (`PasswordAuthentication no`) and root password login; use Ed25519 SSH keys only.
   - Apply provider firewall / `ufw`: allow inbound TCP `22` strictly from your current IP address (or WireGuard/Tailscale private mesh); deny all other inbound ports.
   - Do not expose the Docker daemon over TCP.
3. **Artifact & Image Integrity:**
   - Pin exact versions: `rzup 0.6.1`, `cargo-risczero 3.2.0`, `r0vm 3.2.0`, `risc0-zkvm 3.2.0`, `risc0-groth16 3.0.7`, `risc0-ethereum-contracts 3.2.0`.
   - Pre-pull and record the immutable `sha256` digest of `risczero/risc0-groth16-prover:v2026-12-01.1`.
   - Verify `RISC0_DEV_MODE` is **unset / `0`** before every proving run.
4. **Teardown Hygiene:**
   - Shred any temporary private datasets before destroying the VM.
   - Confirm zero remaining instances, volumes, or floating IPs in the provider dashboard after teardown.

---

## 5. Exact Provisioning & Verification Runbook (For Later Execution After Explicit Approval)

> **DO NOT EXECUTE** until the user explicitly approves creating a cloud instance.

### Step 1 — Provision VM
- Image: **Ubuntu 24.04 LTS (`x86_64`)**
- Recommended Tier: **Hetzner CCX33** (8 dedicated vCPU, 32 GB RAM, 240 GB NVMe) or **AWS `m7i.2xlarge`** (8 vCPU, 32 GB RAM, 100 GB gp3 EBS)
- Auth: Ed25519 SSH public key only; Firewall inbound TCP `22` restricted to developer IP.

### Step 2 — Verify Hardware Compatibility Immediately After SSH Login
```bash
# 1. Confirm x86_64 architecture
uname -m
# Expected: x86_64

# 2. Confirm AVX2 (and ADX) CPU instruction support
grep -m1 -oE 'avx2|adx|bmi2' /proc/cpuinfo | sort -u
# Expected: must include avx2

# 3. Confirm RAM >= 16 GB (32 GB preferred) and Disk >= 80 GB free
free -h
df -h /
```

### Step 3 — Harden OS & Install Build Dependencies + Docker Engine
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y build-essential pkg-config libssl-dev curl git ca-certificates ufw

# Host firewall (SSH only)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw --force enable

# Official Docker Engine install
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
# Log out and log back in (or run `newgrp docker`), then verify:
docker --version && docker run --rm hello-world
```

### Step 4 — Install Rust + RISC Zero `3.2.0` Toolchain + Pull Groth16 Prover Image
```bash
# Rust stable
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustc --version && cargo --version

# RISC Zero rzup + exact 3.2.0 components
curl -L https://risczero.com/install | bash
export PATH="$HOME/.risc0/bin:$PATH"
echo 'export PATH="$HOME/.risc0/bin:$PATH"' >> ~/.bashrc

rzup --version
rzup install cargo-risczero 3.2.0
rzup install r0vm 3.2.0
rzup install rust
rzup show

# Pre-pull official v3.2.0 CPU Groth16 Docker prover image (trusted setup 2026-12-01.1)
docker pull risczero/risc0-groth16-prover:v2026-12-01.1
docker images --digests risczero/risc0-groth16-prover

# (ONLY if provisioning a CUDA GPU VM instead of CPU Docker):
# rzup install risc0-groth16
```

### Step 5 — Teardown Checklist (Run Immediately After Proving Session)
1. Copy generated `(seal, image_id, journal, journal_digest)` test vectors back via `scp`.
2. Delete the VM via provider CLI/console (e.g., `hcloud server delete airtrace-prover` or `aws ec2 terminate-instances --instance-ids <id>`).
3. Verify zero active instances, zero unattached volumes, and zero floating IP billing items remain.
