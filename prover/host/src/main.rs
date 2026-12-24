//! AIRTRACE RESPONSE — RISC Zero 3.2.0 Host Prover & Stellar Proof Artifact Exporter
//!
//! Designed to execute on the dedicated remote Linux x86_64 AVX2+ proving machine
//! (16-32 GB RAM, Docker `risczero/risc0-groth16-prover:v2026-12-01.1` or CUDA
//! `risc0-groth16 0.3.0`).
//!
//! # Security Controls
//! - Refuses to run if `RISC0_DEV_MODE` is enabled (zero fake/dev-mode receipts).
//! - Validates dataset and threshold policy via `airtrace_core::evaluate_dataset`
//!   before invoking the prover.
//! - Generates a real BN254 Groth16 receipt via `ProverOpts::groth16()`.
//! - Verifies the receipt locally against `AIRTRACE_PM25_GUEST_ID`.
//! - Encodes the 260-byte seal via `risc0_ethereum_contracts::encode_seal` (`3.2.0`)
//!   and asserts that its 4-byte selector prefix equals `0x2f34b762` (RISC Zero 3.2.0).

use std::env;
use std::fs;
use std::path::PathBuf;

use airtrace_core::{evaluate_dataset, EvaluationInput, IncidentJournal};
use airtrace_methods::{AIRTRACE_PM25_GUEST_ELF, AIRTRACE_PM25_GUEST_ID};
use anyhow::{bail, Context, Result};
use risc0_ethereum_contracts::encode_seal;
use risc0_zkvm::{default_prover, ExecutorEnv, ProverOpts};
use serde::Serialize;
use sha2::{Digest, Sha256};

/// Mandatory RISC Zero 3.2.0 Groth16 selector (trusted setup `2026-12-01.1`).
/// Must match the selector independently derived by `verifier/contracts/groth16-verifier/build.rs`.
const EXPECTED_RISC0_3_2_0_SELECTOR: [u8; 4] = [0x2f, 0x34, 0xb7, 0x62];

/// Exact byte length of a BN254 Groth16 seal (`4B selector || 256B proof`).
const EXPECTED_GROTH16_SEAL_LEN: usize = 260;

/// Portable JSON bundle exported by the remote prover for local / Stellar Testnet verification.
/// Contains NO private keys or signing credentials.
#[derive(Serialize)]
struct ProofBundle {
    risc0_version: &'static str,
    trusted_setup: &'static str,
    selector_hex: String,
    image_id_hex: String,
    journal_hex: String,
    journal_digest_hex: String,
    seal_hex: String,
    journal: IncidentJournal,
}

fn ensure_dev_mode_disabled() -> Result<()> {
    if let Ok(val) = env::var("RISC0_DEV_MODE") {
        let trimmed = val.trim().to_ascii_lowercase();
        if !trimmed.is_empty() && trimmed != "0" && trimmed != "false" {
            bail!(
                "Refusing to run with RISC0_DEV_MODE={val:?}. Mock/dev-mode receipts are strictly prohibited by AGENTS.md."
            );
        }
    }
    Ok(())
}

/// Converts RISC Zero's `[u32; 8]` image ID into the 32-byte little-endian byte
/// representation expected by `RiscZeroGroth16Verifier::verify()`.
fn image_id_to_bytes(words: [u32; 8]) -> [u8; 32] {
    let mut out = [0u8; 32];
    for (i, word) in words.iter().enumerate() {
        out[i * 4..(i + 1) * 4].copy_from_slice(&word.to_le_bytes());
    }
    out
}

fn main() -> Result<()> {
    ensure_dev_mode_disabled()?;

    let args: Vec<String> = env::args().collect();
    let input_path = args
        .get(1)
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("fixtures/sample_pm25_incident.json"));
    let output_path = args
        .get(2)
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("proof-bundle.json"));

    let raw_json = fs::read_to_string(&input_path)
        .with_context(|| format!("Failed to read input dataset JSON from {}", input_path.display()))?;
    let input: EvaluationInput =
        serde_json::from_str(&raw_json).context("Failed to parse EvaluationInput JSON")?;

    // Pre-validate deterministically before paying proving compute cost.
    let expected_journal = evaluate_dataset(&input)
        .map_err(|e| anyhow::anyhow!("Input validation failed before proving: {e:?}"))?;

    let env = ExecutorEnv::builder()
        .write(&input)
        .context("Failed to serialize EvaluationInput into RISC Zero ExecutorEnv")?
        .build()
        .context("Failed to build RISC Zero ExecutorEnv")?;

    let prover = default_prover();
    let opts = ProverOpts::groth16();

    eprintln!(
        "Generating real RISC Zero 3.2.0 Groth16 proof (trusted setup 2026-12-01.1) for {} readings...",
        expected_journal.reading_count
    );
    let prove_info = prover
        .prove_with_opts(env, AIRTRACE_PM25_GUEST_ELF, &opts)
        .context("RISC Zero 3.2.0 Groth16 proving failed")?;
    let receipt = prove_info.receipt;

    // 1. Local cryptographic verification against the compiled guest image ID.
    receipt
        .verify(AIRTRACE_PM25_GUEST_ID)
        .context("Local RISC Zero 3.2.0 Groth16 receipt verification failed")?;

    // 2. Encode the 260-byte seal and enforce the exact RISC Zero 3.2.0 selector.
    let seal = encode_seal(&receipt).context("Failed to encode Groth16 seal")?;
    if seal.len() != EXPECTED_GROTH16_SEAL_LEN {
        bail!(
            "Unexpected Groth16 seal length: got {} bytes, expected {}",
            seal.len(),
            EXPECTED_GROTH16_SEAL_LEN
        );
    }
    if seal[0..4] != EXPECTED_RISC0_3_2_0_SELECTOR {
        bail!(
            "Unexpected verifier selector 0x{} (expected 0x2f34b762 for RISC Zero 3.2.0). Verify r0vm == 3.2.0 and trusted setup == 2026-12-01.1.",
            hex::encode(&seal[0..4])
        );
    }

    // 3. Cross-check guest-committed canonical journal bytes & SHA-256 digest.
    let decoded_journal = IncidentJournal::from_canonical_bytes(&receipt.journal.bytes)
        .map_err(|e| anyhow::anyhow!("Failed to decode guest canonical journal: {e:?}"))?;
    if decoded_journal != expected_journal {
        bail!("Guest-committed IncidentJournal does not match local airtrace-core evaluation");
    }

    let journal_digest: [u8; 32] = Sha256::digest(&receipt.journal.bytes).into();
    if journal_digest != expected_journal.journal_digest() {
        bail!("Computed journal SHA-256 digest mismatch");
    }

    let image_id_bytes = image_id_to_bytes(AIRTRACE_PM25_GUEST_ID);

    let bundle = ProofBundle {
        risc0_version: "3.2.0",
        trusted_setup: "2026-12-01.1",
        selector_hex: hex::encode(&seal[0..4]),
        image_id_hex: hex::encode(image_id_bytes),
        journal_hex: hex::encode(&receipt.journal.bytes),
        journal_digest_hex: hex::encode(journal_digest),
        seal_hex: hex::encode(&seal),
        journal: decoded_journal,
    };

    let out_json = serde_json::to_string_pretty(&bundle)?;
    fs::write(&output_path, &out_json)
        .with_context(|| format!("Failed to write proof bundle to {}", output_path.display()))?;

    eprintln!(
        "SUCCESS: Verified real RISC Zero 3.2.0 Groth16 receipt (selector 0x{}, {} bytes). Saved to {}",
        bundle.selector_hex,
        seal.len(),
        output_path.display()
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_image_id_little_endian_conversion() {
        let words = [0x0403_0201u32, 0, 0, 0, 0, 0, 0, 0x8070_6050u32];
        let bytes = image_id_to_bytes(words);
        assert_eq!(&bytes[0..4], &[0x01, 0x02, 0x03, 0x04]);
        assert_eq!(&bytes[28..32], &[0x50, 0x60, 0x70, 0x80]);
    }
}
