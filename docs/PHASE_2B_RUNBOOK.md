# AIRTRACE RESPONSE — Phase 2B Runbook: Real RISC Zero 3.2.0 Groth16 Proof & Stellar Protocol 30 Testnet Validation

**Stage:** Phase 2B — Stage A Preparation Complete (**NO cloud server provisioned, NO cost incurred, NO Testnet/Mainnet deployments executed**)  
**Branch:** `phase-2a/verifier-and-proof-pipeline`  
**Cryptographic Baseline:** RISC Zero **`3.2.0`** · Trusted Setup **`2026-12-01.1`** · Selector **`0x2f34b762`**  
**Target Blockchain:** **Stellar Protocol 30 Testnet ONLY** *(Mainnet strictly prohibited until audit and explicit authorization)*

> [!IMPORTANT]
> **STAGE B EXECUTION GATE:** Do **NOT** execute Sections 4–7 (cloud VM provisioning, remote proving, or Stellar Testnet deployment) until the user explicitly authorizes Stage B.

---

## 1. End-to-End Pipeline & Cryptographic Parity Verification (Stage A Audit)

Every link between the RISC Zero `3.2.0` guest, host exporter, and Stellar Soroban Protocol 30 verifier was directly inspected and cross-verified against official source code (`risc0/risc0@v3.2.0`, `risc0/risc0-ethereum@v3.2.0`, and our compiled `verifier/` Wasm binaries):

### 1.1 Exact Pinned Dependency & Toolchain Matrix

| Layer | Component | Pinned Version | Verification Status |
| :--- | :--- | :--- | :--- |
| **Remote Prover OS** | Ubuntu 24.04 LTS (`x86_64`, `avx2` required) | `24.04` + `build-essential` (`gcc`) + Docker Engine CE | Verified requirement (`gcc` needed by transitive `ring v0.17.14`) |
| **RISC Zero CLI** | `rzup` / `cargo-risczero` / `r0vm` | **`0.6.1`** / **`3.2.0`** / **`3.2.0`** | Verified from `risc0/risc0@v3.2.0` release notes |
| **RISC Zero Guest** | `risc0-zkvm` (`prover/methods/guest/Cargo.lock`) | **`=3.2.0`** (`default-features = false`; bump-pointer `alloc` included on `target_os = "zkvm"`) | Verified in `risc0/zkvm/Cargo.toml@v3.2.0` |
| **RISC Zero Build** | `risc0-build` (`prover/Cargo.lock`) | **`=3.0.8`** (generates `AIRTRACE_PM25_GUEST_ELF` & `AIRTRACE_PM25_GUEST_ID`) | Verified in `risc0/build/src/lib.rs@v3.2.0` |
| **RISC Zero Host** | `risc0-zkvm` (`prover/host/Cargo.toml`) | **`=3.2.0`** with **`features = ["disable-dev-mode"]`** | Compile-time + runtime `RISC0_DEV_MODE` block verified |
| **Seal Encoder** | `risc0-ethereum-contracts` (`prover/Cargo.lock`) | **`=3.2.0`** (`encode_seal(&receipt)`) | Verified in `risc0/risc0-ethereum@v3.2.0/contracts/src/lib.rs` |
| **Groth16 Prover** | `risc0-groth16` crate / Docker image / CUDA rzup | crate **`3.0.7`** · Docker **`risczero/risc0-groth16-prover:v2026-12-01.1`** · CUDA **`0.3.0`** | Verified from `risc0/risc0@v3.2.0` |
| **Circuits** | `risc0-circuit-{rv32im,recursion,keccak}` | **`4.2.0`** (patched against `GHSA-2hwm-f3w3-mqh4`, `GHSA-ch2h-hq7p-7w22`, `GHSA-q269-jqj2-29mg`) | Verified in both `prover/Cargo.lock` & `guest/Cargo.lock` |
| **Soroban Contracts** | `soroban-sdk` / `stellar-cli` / OZ `stellar-contracts` | **`30.1.0`** / **`30.1.0`** / rev **`bb10b0a5`** (`0.8.0`) | Verified compiled (`wasm32v1-none`) & 77/77 active unit tests passing |

### 1.2 Host Output ↔ Soroban Verifier Contract Format Parity Check

| Value | Produced by `prover/host/src/main.rs` | Expected by `RiscZeroVerifierRouter` & `RiscZeroGroth16Verifier` | Parity Status |
| :--- | :--- | :--- | :--- |
| **`seal`** (`Bytes`, `260` bytes) | `encode_seal(&receipt)` = `receipt.verifier_parameters.as_bytes()[..4]` (`2f34b762`) `\|\|` `receipt.seal` (`256B`: `A` G1 64B, `B` G2 128B, `C` G1 64B) | `Groth16Seal::try_from`: `SEAL_SIZE = 260`; `seal[0..4]` == `SELECTOR` (`2f34b762`, derived by `build.rs` from `parameters.json`); `seal[4..68]` → `Bn254G1Affine`, `seal[68..196]` → `Bn254G2Affine`, `seal[196..260]` → `Bn254G1Affine` | **VERIFIED PARITY** |
| **`image_id`** (`BytesN<32>`, `32` bytes) | `image_id_to_bytes(AIRTRACE_PM25_GUEST_ID)` (little-endian `u32` words → matches `Digest::from(ID).as_bytes()` via `bytemuck::cast_slice` on `x86_64`) | `pre_state_digest: BytesN<32>` in `ReceiptClaim::new(&env, image_id, journal)` | **VERIFIED PARITY** |
| **`journal`** (`BytesN<32>`, `32` bytes) | `Sha256::digest(&receipt.journal.bytes)` over the exact 123-byte canonical `IncidentJournal` committed via `env::commit_slice(&canonical_bytes)` | `journal_digest: BytesN<32>` in `Output { journal_digest, assumptions_digest: [0; 32] }` → `ReceiptClaim::digest()` | **VERIFIED PARITY** |
| **Public Signals (`5 × Bn254Fr`)** | Generated inside Groth16 wrapper `2026-12-01.1` (`CONTROL_ROOT = 361e9e5b...`, `BN254_CONTROL_ID = 06973601...`) | `[CONTROL_ROOT_0 (46c0c8b4...), CONTROL_ROOT_1 (75d7d043...), claim_0, claim_1, BN254_CONTROL_ID (06973601...)]` | **VERIFIED PARITY** (`build.rs` independently derived `SELECTOR: 2f34b762`) |
| **Standard Exit Claim Assumptions** | Guest exits cleanly from `main()` with no committed `input` and no `env::verify()` assumptions | `input = [0; 32]`, `post_state_digest = 0xa3acc271...`, `exit_code = (Halted, 0)`, `assumptions_digest = [0; 32]` | **VERIFIED PARITY** |

*Unverified until Stage B:* Live acceptance of a real `risc0-zkvm 3.2.0` Groth16 proof byte stream by `groth16_verifier.wasm` on `soroban-env-host 30.0.1` and live Stellar Protocol 30 Testnet RPC.

---

## 2. Remote Prover Requirements, Hardening & Cost Estimate

### 2.1 Approved Temporary Machine Specification
- **Recommended Tier (Best Cost/Performance):** **Hetzner Cloud CCX33** — 8 dedicated AMD EPYC vCPUs (`x86_64`, AVX2), **32 GB RAM**, 240 GB NVMe SSD, Ubuntu 24.04 LTS (~`€0.189/hr`).
- **Alternative Hyperscaler Tier:** **AWS EC2 `m7i.2xlarge`** — 8 Intel 4th Gen Xeon vCPUs (`x86_64`, AVX2 + AVX-512), **32 GB RAM**, 100 GB gp3 EBS, Ubuntu 24.04 LTS (~`$0.40/hr` + `~$0.011/hr` EBS).
- **Minimum Acceptable Floor:** `x86_64` Linux with verified `avx2` flag, **≥ 16 GB RAM** (32 GB strongly preferred), **≥ 80 GB free NVMe disk** (OS + Rust + `rzup 3.2.0` + `risczero/risc0-groth16-prover:v2026-12-01.1` Docker image + Cargo build cache ≈ 25–40 GB).

### 2.2 Security Hardening Requirements
1. **Zero Stellar Keys on Prover:** Never copy Stellar secret keys (`S...`), `.stellar/`, or deployer wallets onto the remote VM. The VM produces only unsigned `proof-bundle.json`.
2. **SSH & Firewall:** Ed25519 SSH key authentication only (`PasswordAuthentication no`, `PermitRootLogin prohibit-password`); restrict inbound TCP `22` to the developer's current IP via cloud firewall + `ufw`; deny all other inbound ports; do not expose Docker TCP socket.
3. **Environment Variable Discipline:** Explicitly `unset RISC0_DEV_MODE` before every proving run (`airtrace-host` also enforces `disable-dev-mode` at compile time and checks `RISC0_DEV_MODE` at runtime).
4. **Immediate Teardown:** Destroy the VM (and any attached EBS volume / floating IP) immediately after copying `proof-bundle.json` back to the local workstation.

### 2.3 Estimated Total Stage B Cost

| Provider & Tier | Estimated Active Duration | Estimated Stage B Total Cost | Billing Warning |
| :--- | :--- | :--- | :--- |
| **Hetzner Cloud CCX33** (`8 vCPU / 32 GB`) | ~`1.5–3.0 hours` (setup + compile + 1–2 real Groth16 proofs + `scp` + destroy) | **~`€0.30–€0.60`** *(~$0.33–$0.66)* | Powering off still bills; must **Delete** server in Hetzner Console / `hcloud server delete`. |
| **AWS EC2 `m7i.2xlarge`** (`8 vCPU / 32 GB` + `100 GB gp3`) | ~`1.5–3.0 hours` | **~`$0.65–$1.25`** | Stopping still bills EBS; must **Terminate** instance AND confirm `DeleteOnTermination` removed the EBS volume. |
| **Stellar Testnet Fees** | Friendbot test XLM (free) | **`$0.00`** | Never use Mainnet funds or keys. |

---

## 3. Pre-Flight Checklist (Local Workstation — Before Provisioning)

Run locally in `C:\Projects\AIRTRACE-RESPONSE` before starting Stage B:

```powershell
# 1. Confirm branch and clean git tree
git status --short --branch
git log -n 3 --oneline

# 2. Confirm all 4 production verifier Wasm binaries are present & match Phase 2A hashes
Get-FileHash verifier\target\wasm32v1-none\release\groth16_verifier.wasm, `
             verifier\target\wasm32v1-none\release\emergency_stop.wasm, `
             verifier\target\wasm32v1-none\release\risc0_router.wasm, `
             verifier\target\wasm32v1-none\release\timelock.wasm -Algorithm SHA256
```

**Expected Wasm SHA-256 hashes (verified in Phase 2A):**
- `groth16_verifier.wasm` (`10,872 B`): `b4214b31b8b03f837191b57021a1743fb5f878169753d2d9f3e6806b283f2f9f`
- `emergency_stop.wasm` (`12,224 B`): `e0c7630c18900dba6cf69b95348a746317a15a22fb024fe24c1b208a9fe16bc1`
- `risc0_router.wasm` (`13,934 B`): `859018e5f711ee8fe5fa0bc278850b05a265c0084e61025ca30ee58fe2f57a5a`
- `timelock.wasm` (`39,336 B`): `a6d2f5c524c04223279cedb7bb0473fd7b242585e31f9ebfef7aa15a73a7c3ca`

---

## 4. Stage B — Remote Prover Execution Commands (Execute ONLY After Explicit Authorization)

### Step 4.1 — Verify Hardware & Harden OS (Over SSH on Remote Ubuntu 24.04 VM)
```bash
# Hardware checks (must show x86_64, avx2, >=16-32G RAM, >=80G free disk)
uname -m
grep -m1 -oE 'avx2|adx|bmi2' /proc/cpuinfo | sort -u
free -h
df -h /

# Base build dependencies (gcc required for ring v0.17.14) + UFW firewall
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y build-essential pkg-config libssl-dev curl git ca-certificates ufw

sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw --force enable

# Install Docker Engine CE (required for CPU Groth16 shrink-wrap container)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
newgrp docker
docker --version && docker run --rm hello-world
```

### Step 4.2 — Install Rust & Pinned RISC Zero `3.2.0` Toolchain
```bash
# Install Rust stable
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
rustc --version && cargo --version

# Install rzup (0.6.1) and exact RISC Zero 3.2.0 components
curl -L https://risczero.com/install | bash
export PATH="$HOME/.risc0/bin:$PATH"
echo 'export PATH="$HOME/.risc0/bin:$PATH"' >> ~/.bashrc

rzup --version
rzup install cargo-risczero 3.2.0
rzup install r0vm 3.2.0
rzup install rust
rzup show

# Verify exact versions (MUST be 3.2.0!)
cargo risczero --version
r0vm --version

# Pre-pull official RISC Zero 3.2.0 Groth16 trusted setup Docker image (2026-12-01.1)
docker pull risczero/risc0-groth16-prover:v2026-12-01.1
docker images --digests risczero/risc0-groth16-prover
```

**Expected Verification Outputs:**
- `rzup --version` → `0.6.1` (or newer compatible)
- `cargo risczero --version` → `3.2.0`
- `r0vm --version` → `3.2.0`
- `rustup toolchain list` → includes `risc0`
- `docker images` → `risczero/risc0-groth16-prover:v2026-12-01.1` present with recorded `sha256:...` digest

### Step 4.3 — Transfer `prover/` Source (Read-Only), Build ELF Guest + Host, Generate Real Groth16 Proof
```bash
# Option A (clone pushed branch) OR Option B (scp only prover/ directory from local workstation):
# Local workstation: scp -r C:\Projects\AIRTRACE-RESPONSE\prover user@<PROVER_IP>:~/airtrace-prover
cd ~/airtrace-prover

# Verify dev mode is explicitly disabled
unset RISC0_DEV_MODE

# 1. Run core deterministic tests on Linux
cargo test -p airtrace-core --locked

# 2. Build guest ELF (riscv32im-risc0-zkvm-elf) + host binary in release mode
cargo build --release --locked -p airtrace-host

# 3. Generate genuine RISC Zero 3.2.0 Groth16 proof for sample_pm25_incident.json
#    (Locally verifies receipt against AIRTRACE_PM25_GUEST_ID, encodes 260B seal,
#     and asserts selector == 0x2f34b762 and canonical journal SHA-256 consistency)
time cargo run --release --locked -p airtrace-host -- \
  fixtures/sample_pm25_incident.json \
  proof-bundle.json
```

**Expected Output:**
```text
Generating real RISC Zero 3.2.0 Groth16 proof (trusted setup 2026-12-01.1) for 6 readings...
SUCCESS: Verified real RISC Zero 3.2.0 Groth16 receipt (selector 0x2f34b762, 260 bytes). Saved to proof-bundle.json
```

**Inspect `proof-bundle.json` before transferring back:**
- `risc0_version`: `"3.2.0"`
- `trusted_setup`: `"2026-12-01.1"`
- `selector_hex`: `"2f34b762"` (8 hex chars = 4 bytes)
- `seal_hex`: 520 hex chars (`260` bytes), starts with `"2f34b762"`
- `image_id_hex`: 64 hex chars (`32` bytes)
- `journal_hex`: 246 hex chars (`123` bytes), starts with `"41544a524e4c5631"` (`"ATJRNLV1"`)
- `journal_digest_hex`: 64 hex chars (`32` bytes) = `sha256(bytes.fromhex(journal_hex))`
- `journal.severity`: `"Warning"`, `journal.incident_triggered`: `true`, `journal.reading_count`: `6`, `journal.policy_version`: `1`

### Step 4.4 — Transfer Proof Artifact Back & Immediately Destroy Remote VM
```powershell
# On local Windows workstation: copy ONLY the unsigned proof-bundle.json back
scp user@<PROVER_IP>:~/airtrace-prover/proof-bundle.json C:\Projects\AIRTRACE-RESPONSE\proof-bundle.json
```
Then **immediately destroy the remote VM** (Section 7) before proceeding to Testnet deployment — do not leave the VM running idle!

---

## 5. Stage B — Local Soroban Host Verification Gate (Before Testnet Deploy)

Before spending even Testnet transactions, verify the real `proof-bundle.json` inside `soroban-env-host 30.0.1`:
1. Populate `test_verify_real_risc0_3_2_0_groth16_receipt` in `verifier/contracts/groth16-verifier/src/test.rs` with the real `seal`, `image_id`, and `journal_digest` from `proof-bundle.json` (plus sub-assertions that flipping 1 bit of `seal`, 1 bit of `journal_digest`, or 1 bit of `image_id` returns `VerifierError::InvalidProof`, and replacing `seal[0..4]` with `0x73c457ba` returns `VerifierError::InvalidSelector`).
2. Run:
   ```powershell
   cd C:\Projects\AIRTRACE-RESPONSE\verifier
   cargo test -p groth16-verifier -- --nocapture
   ```
3. **Expected Outcome:** `test_verify_real_risc0_3_2_0_groth16_receipt ... ok` with measured `verify()` CPU ≈ `32.26M` instructions and RAM ≈ `216 KB`.

---

## 6. Stage B — Stellar Protocol 30 Testnet Deployment & Live Proof Verification Plan

> **Network:** `testnet` ONLY (`https://soroban-testnet.stellar.org`, Protocol 30). **NEVER Mainnet.**

### Step 6.1 — Create & Fund Ephemeral Testnet Deployer Identity (Local Machine Only)
```powershell
# Generate Testnet-only keypair (stored in user's local ~/.config/stellar, NEVER committed to Git)
stellar keys generate airtrace-testnet-deployer --network testnet --fund
$DEPLOYER = (stellar keys address airtrace-testnet-deployer).Trim()
Write-Output "Testnet Deployer Public Address: $DEPLOYER"
```

### Step 6.2 — Deploy Full Governed Verifier Stack to Stellar Testnet
Deploy all 4 production contracts from `verifier/target/wasm32v1-none/release/` (**never** deploy `mock_verifier.wasm`):

```powershell
cd C:\Projects\AIRTRACE-RESPONSE\verifier

# 1. Deploy TimelockController (min_delay = 0 ledgers for Testnet validation ONLY; Mainnet requires 120960 ledgers)
$TIMELOCK_ID = (stellar contract deploy `
  --wasm target\wasm32v1-none\release\timelock.wasm `
  --source airtrace-testnet-deployer `
  --network testnet `
  -- `
  --min_delay 0 `
  --proposers "[`"$DEPLOYER`"]" `
  --executors "[`"$DEPLOYER`"]" `
  --admin "`"$DEPLOYER`"") | Select-Object -Last 1

# 2. Deploy RiscZeroVerifierRouter (owned by TimelockController)
$ROUTER_ID = (stellar contract deploy `
  --wasm target\wasm32v1-none\release\risc0_router.wasm `
  --source airtrace-testnet-deployer `
  --network testnet `
  -- `
  --owner $TIMELOCK_ID) | Select-Object -Last 1

# 3. Deploy stateless RiscZeroGroth16Verifier (RISC Zero 3.2.0 / 0x2f34b762)
$VERIFIER_ID = (stellar contract deploy `
  --wasm target\wasm32v1-none\release\groth16_verifier.wasm `
  --source airtrace-testnet-deployer `
  --network testnet) | Select-Object -Last 1

# Confirm on-chain derived selector & version
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer --id $VERIFIER_ID -- selector
# Expected: "2f34b762"
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer --id $VERIFIER_ID -- version
# Expected: "3.2.0"

# 4. Deploy EmergencyStop wrapper (guardian = Testnet deployer, separate from timelock)
$ESTOP_ID = (stellar contract deploy `
  --wasm target\wasm32v1-none\release\emergency_stop.wasm `
  --source airtrace-testnet-deployer `
  --network testnet `
  -- `
  --verifier $VERIFIER_ID `
  --owner $DEPLOYER) | Select-Object -Last 1
```

### Step 6.3 — Register Selector `2f34b762` in Router Through Timelock
Note: Use a 64-char hex `--salt` containing hex letters (`a-f`) so `stellar-cli` parses it as `BytesN<32>` rather than an integer!

```powershell
$ZERO32 = "0000000000000000000000000000000000000000000000000000000000000000"
$SALT   = "a1b2c3d4e5f60000000000000000000000000000000000000000000020261224"
$ARGS_ADD = "[{`"bytes`":`"2f34b762`"},{`"address`":`"$ESTOP_ID`"}]"

# 1. Schedule add_verifier(0x2f34b762, $ESTOP_ID) via Timelock
stellar contract invoke `
  --network testnet `
  --source airtrace-testnet-deployer `
  --id $TIMELOCK_ID `
  -- `
  schedule_op `
  --target $ROUTER_ID `
  --function add_verifier `
  --args $ARGS_ADD `
  --predecessor $ZERO32 `
  --salt $SALT `
  --delay 0 `
  --proposer $DEPLOYER

# 2. Execute add_verifier via Timelock
stellar contract invoke `
  --network testnet `
  --source airtrace-testnet-deployer `
  --id $TIMELOCK_ID `
  -- `
  execute_op `
  --target $ROUTER_ID `
  --function add_verifier `
  --args $ARGS_ADD `
  --predecessor $ZERO32 `
  --salt $SALT `
  --executor $DEPLOYER

# 3. Confirm router resolves 0x2f34b762 -> $ESTOP_ID
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer --id $ROUTER_ID -- get_verifier_by_selector --selector 2f34b762
# Expected: "$ESTOP_ID"
```

### Step 6.4 — Live Testnet Verification Matrix (1 Positive Signed Tx + 3 Negative Tests)
Load `seal_hex`, `image_id_hex`, and `journal_digest_hex` from `proof-bundle.json`:

1. **Test 1 — Valid Real Proof Acceptance (SIGNED ON-CHAIN TESTNET TRANSACTION):**
   ```powershell
   # First simulate with resource details, then submit real signed tx (--send=yes)
   stellar contract invoke `
     --network testnet `
     --source airtrace-testnet-deployer `
     --id $ROUTER_ID `
     --send=yes `
     -- `
     verify `
     --seal $SEAL_HEX `
     --image_id $IMAGE_ID_HEX `
     --journal $JOURNAL_DIGEST_HEX
   ```
   - **Expected:** Transaction succeeds on Stellar Protocol 30 Testnet (`Ok(())`), returning a verifiable **Testnet transaction hash** and **ledger sequence number** (record both plus exact CPU/memory/fee in `docs/TESTNET_DEPLOYMENT.md`).
2. **Test 2 — Tampered Proof Rejection (Simulation / On-Chain Error):**
   - Flip 1 byte in the proof body (`seal[4..260]`, keeping `2f34b762` prefix) and invoke `verify`.
   - **Expected:** Reverts with `Error(Contract, #0)` (`VerifierError::InvalidProof`) or BN254 off-curve host trap.
3. **Test 3 — Incorrect Journal Digest Rejection:**
   - Flip 1 byte in `$JOURNAL_DIGEST_HEX` and invoke `verify` with the valid `$SEAL_HEX` and `$IMAGE_ID_HEX`.
   - **Expected:** Reverts with `Error(Contract, #0)` (`VerifierError::InvalidProof`).
4. **Test 4 — Vulnerable Old Selector (`0x73c457ba`) Rejection:**
   - Replace `seal[0..4]` with `73c457ba` and invoke `verify` through `$ROUTER_ID` (and directly on `$VERIFIER_ID`).
   - **Expected:** Router reverts with `Error(Contract, #7)` (`VerifierError::SelectorUnknown`); direct verifier reverts with `Error(Contract, #3)` (`VerifierError::InvalidSelector`).

---

## 7. Resource Limits, Potential Failure Points & Mitigations

| Risk / Failure Point | Relevant Limit / Mechanism | Mitigation |
| :--- | :--- | :--- |
| **Remote Prover OOM During Groth16 Shrink-Wrap** | RISC Zero warns of OOM below 10 GB free RAM; Groth16 witness generation peaks significantly | Provision **32 GB RAM** (CCX33 / `m7i.2xlarge`), not bare 16 GB, and monitor `free -h` / `dmesg` during proving. |
| **Docker Permissions or Image Version Drift** | `r0vm 3.2.0` invokes `risczero/risc0-groth16-prover:v2026-12-01.1` | Pre-pull exact image tag before running `airtrace-host`; verify `docker run --rm hello-world` works without `sudo`. |
| **Older `r0vm` Binary Producing Wrong Selector** | `r0vm <= 3.1.0` proves old circuits (`0x73c457ba` / `0xe71e6620`) | Verify `r0vm --version == 3.2.0`; `airtrace-host` hard-asserts `seal[0..4] == 0x2f34b762` and aborts otherwise. |
| **Guest Build Memory / Slow First Compile** | First `cargo build --release` compiles 531 crates + guest ELF | Use 8 dedicated vCPUs; expect ~5–12 min initial compile, then seconds on incremental builds. |
| **Soroban Transaction CPU/Memory Headroom** | Protocol 30 Mainnet/Testnet limits: `400,000,000` CPU instructions, `41,943,040` B RAM (`40 MiB`), `132,096` B tx size | Direct `verify()` measured at `32.26M` CPU (8.07%) and `216 KB` RAM (0.52%). Router + EmergencyStop cross-contract hops add modest overhead well inside 400M; verify exact simulated count before `--send=yes`. |
| **`stellar-cli 30.1.0` Numeric-Only Hex Parsing** | All-digit 64-char hex (`0000...`) can be misparsed as integer | Use a `--salt` with hex letters (`a-f`) and verify quoting in PowerShell (`"[{\"bytes\":\"...\"}]"`). |
| **Timelock Ledger vs Second Delay Confusion** | OpenZeppelin `bb10b0a5` uses **ledgers** (~5s/ledger), not seconds | Use `--min_delay 0` for Testnet PoC (`schedule_op` ready immediately at current ledger); use `120960` ledgers (~7 days) for future Mainnet. |
| **Idle Cloud VM Left Running** | Hourly billing continues even if VM is powered off (Hetzner) or stopped (AWS EBS) | Follow Section 8 immediately after `scp` of `proof-bundle.json`, BEFORE starting Testnet deployment. |

---

## 8. Mandatory Shutdown & Destroy Procedure (Execute Immediately After Proof Transfer)

1. Confirm `C:\Projects\AIRTRACE-RESPONSE\proof-bundle.json` exists locally and has valid JSON (`selector_hex == "2f34b762"`, `seal_hex.Length == 520`).
2. Destroy the remote VM immediately:
   - **Hetzner Cloud:** `hcloud server delete <SERVER_NAME>` (or Cloud Console → Server → Delete), and confirm **0 servers**, **0 volumes**, **0 floating IPs** remain.
   - **AWS EC2:** `aws ec2 terminate-instances --instance-ids <INSTANCE_ID>`, wait for state `terminated`, and confirm **0 running/stopped instances**, **0 EBS volumes**, and **0 Elastic IPs** remain.
3. Record exact provisioning timestamp, destruction timestamp, elapsed hours, and final billing verification in `docs/PHASE_2B_REPORT.md`.

---

## 9. Stage A Exit Gate — Awaiting Explicit Stage B Authorization

Stage A preparation is complete with **$0.00 spent**. To authorize **Stage B**, please confirm:
1. Which temporary remote Linux `x86_64` AVX2+ prover option you authorize (**Hetzner CCX33 ~`€0.30–€0.60`**, **AWS `m7i.2xlarge` ~`$0.65–$1.25`**, or an existing remote Linux `x86_64` AVX2+ host you provide SSH access to).
2. Explicit authorization to proceed with Stage B (remote proving + Stellar Protocol 30 **Testnet-only** verifier deployment and live proof verification).
