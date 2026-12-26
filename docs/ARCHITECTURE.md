# AIRTRACE RESPONSE — System Architecture

**Version:** 0.1.0 (Phase 1 Baseline)  
**Target Protocol:** Stellar Protocol 30 (Soroban) · RISC Zero zkVM `3.2.0` (Groth16 / BN254)

---

## 1. High-Level Architecture

```mermaid
flowchart LR
    subgraph Ingestion["1. Off-Chain Data & App Layer"]
        UI["React + TypeScript<br/>Responder Dashboard"]
        API["Backend API & Job Orchestrator"]
        PG[("PostgreSQL<br/>Metadata & Job Queue")]
    end

    subgraph Proving["2. Remote Linux x86_64 AVX2+ Prover (16-32 GB RAM)"]
        Host["RISC Zero Host Runner<br/>(risc0-zkvm 3.2.0)"]
        Guest["Deterministic Rust Guest ELF<br/>(Fixed-Point Environmental Eval)"]
        G16["Groth16 Shrink-Wrapper<br/>(Docker v2026-12-01.1 / CUDA 0.3.0)"]
    end

    subgraph Stellar["3. Stellar Soroban (Protocol 30)"]
        Incident["AIRTRACE Incident Registry<br/>(image_id allowlist + replay guard)"]
        Router["RiscZeroVerifierRouter<br/>(4-byte selector dispatch)"]
        Estop["EmergencyStop Proxy<br/>(Guardian permanent pause)"]
        Verifier["RiscZeroGroth16Verifier<br/>(Stateless BN254, v3.2.0 / 0x2f34b762)"]
        Timelock["TimelockController<br/>(Router governance)"]
    end

    UI <--> API
    API <--> PG
    API -->|"Dispatch dataset job"| Host
    Host --> Guest
    Guest -->|"STARK Receipt + Journal"| G16
    G16 -->|"260B Groth16 Seal + journal_digest"| API
    API -->|"Submit Soroban Tx"| Incident
    Incident -->|"verify(seal, image_id, journal_digest)"| Router
    Router -->|"selector 0x2f34b762"| Estop
    Estop --> Verifier
    Timelock -.->|"Owns / Delayed Updates"| Router
```

---

## 2. Cryptographic Verification Flow

1. **Deterministic Guest Execution:**
   - Guest reads canonicalized environmental telemetry batch via `env::read`.
   - Computes `input_digest = sha256(canonical_input_bytes)`.
   - Evaluates deterministic integer/fixed-point hazard classification rules.
   - Commits canonical `IncidentJournal` via `env::commit_slice`.
2. **STARK → Groth16 Compression (Remote Linux `x86_64` Prover):**
   - `r0vm 3.2.0` executes and proves the guest trace using `risc0-circuit-rv32im 4.2.0` and `risc0-circuit-recursion 4.2.0`.
   - `ProverOpts::groth16()` invokes the Groth16 shrink-wrapper (`risczero/risc0-groth16-prover:v2026-12-01.1` on CPU or `risc0-groth16 0.3.0` on CUDA) using trusted setup `2026-12-01.1`.
   - `risc0_ethereum_contracts::encode_seal(&receipt)` (`v3.2.0`) prepends the 4-byte selector `0x2f34b762` to the 256-byte BN254 Groth16 proof `(A, B, C)` → 260-byte `seal`.
3. **On-Chain Soroban Verification:**
   - `AIRTRACE Incident Registry` verifies that `image_id` is in its governance-approved allowlist and that `incident_id` / `journal_digest` has not already been recorded (replay protection).
   - Calls `RiscZeroVerifierRouterClient::verify(&seal, &image_id, &journal_digest)`.
   - `VerifierRouter` extracts `seal[0..4]` (`0x2f34b762`), looks up the active `EmergencyStop` contract address, and forwards `verify()`.
   - `EmergencyStop` checks `when_not_paused` and forwards to immutable `RiscZeroGroth16Verifier`.
   - `RiscZeroGroth16Verifier`:
     1. Constructs `ReceiptClaim::new(&env, image_id, journal_digest)` (zero input digest, `SystemExitCode::Halted`, user exit code 0, zero assumptions digest, halted post-state digest `0xa3acc271...`).
     2. Computes tagged SHA-256 `claim_digest` (`"risc0.Output"` → `"risc0.ReceiptClaim"`).
     3. Splits `claim_digest` (reversed) into `(claim_0, claim_1)` and builds 5 BN254 `Fr` public signals `[control_root_0, control_root_1, claim_0, claim_1, bn254_control_id]`.
     4. Executes `vk_x = IC[0] + sum(pub_signals[i] * IC[i+1])` via `env.crypto().bn254().g1_mul/g1_add` and checks `e(-A, B) * e(alpha, beta) * e(vk_x, gamma) * e(C, delta) == 1` via `env.crypto().bn254().pairing_check`.

---

## 3. Security & Trust Boundaries

| Boundary | Trusted Guarantee | What Is NOT Guaranteed Automatically | Required Mitigation |
| :--- | :--- | :--- | :--- |
| **zkVM Guest Execution** | Output `journal_digest` was produced by exact execution of `image_id` ELF on some private input | Authenticity of raw external sensor data | Commit `input_digest` in journal; verify signed sensor/agency attestations inside guest when available |
| **Groth16 Verifier (`v3.2.0`)** | Cryptographic soundness of `rv32im 4.2.0`, `recursion 4.2.0`, and `2026-12-01.1` Groth16 circuit | Does not prevent replaying the same valid proof or proving an unauthorized guest | Pin approved `image_id` and store unique nullifier/incident key in AIRTRACE Incident Registry |
| **Upstream Verifier Code** | Clean `no_std`, `unsafe_code = "forbid"`, strict Clippy lints | **Upstream `NethermindEth/stellar-risc0-verifier` is unaudited** | Conduct independent audit before Mainnet; maintain `EmergencyStop` guardian & 7-day `TimelockController` |
| **Local vs Remote Environments** | Local workstation handles code/contracts/tests; remote Linux VM handles Groth16 proving | Local 7.88 GB / non-AVX2 host cannot run Groth16 prover | Strict separation: no Stellar signing keys on remote prover VM; prover returns unsigned `(seal, journal)` artifacts only |

---

## 4. Storage & State Lifecycles

- **On-Chain (Stellar Soroban):** Only compact cryptographic commitments (`incident_id`, `image_id`, `journal_digest`, `input_digest`, severity code, timestamp, submitter) and router selector mappings are stored on-chain to keep ledger footprint and rent fees minimal. Note that `RiscZeroVerifierRouter` persistent selector entries use a 90-day TTL extended on read; production ops must include periodic TTL keep-alive.
- **Off-Chain (PostgreSQL + Object/Blob Store):** Full raw telemetry datasets, human-readable incident reports, full `journal` bytes, Groth16 `seal` hex, proving latency metrics, and Stellar ledger/tx metadata.
