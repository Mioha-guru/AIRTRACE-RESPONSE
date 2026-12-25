//! Native deterministic PM2.5 evaluator CLI for AIRTRACE RESPONSE.
//!
//! Executes the exact same `#![no_std]` fixed-point `airtrace-core` evaluation
//! logic compiled into the RISC Zero `3.2.0` guest ELF, outputting the canonical
//! 123-byte `ATJRNLV1` journal, SHA-256 commitments, and deterministic `incident_id`.
//!
//! IMPORTANT: This binary performs deterministic evaluation ONLY and NEVER produces
//! or claims cryptographic Groth16 proofs.

use std::env;
use std::fs;
use std::io::{self, Read};
use std::process;

use airtrace_core::{EvaluationInput, IncidentJournal, evaluate_dataset};
use serde::Serialize;
use sha2::{Digest, Sha256};

const INCIDENT_ID_DOMAIN_TAG: &[u8] = b"AIRTRACE.INCIDENT.ID.V1";

#[derive(Serialize)]
struct EvalResponse {
    ok: bool,
    mode: &'static str,
    cryptographically_proven: bool,
    incident_id_hex: String,
    dataset_commitment_hex: String,
    policy_commitment_hex: String,
    canonical_journal_hex: String,
    canonical_journal_len: usize,
    journal_digest_hex: String,
    journal: IncidentJournal,
}

#[derive(Serialize)]
struct EvalErrorResponse {
    ok: bool,
    error_code: String,
    message: String,
}

fn compute_incident_id(journal_digest: &[u8; 32], dataset_commitment: &[u8; 32]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(INCIDENT_ID_DOMAIN_TAG);
    hasher.update(journal_digest);
    hasher.update(dataset_commitment);
    hasher.finalize().into()
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let raw_input = if args.len() >= 2 && args[1] != "-" {
        match fs::read_to_string(&args[1]) {
            Ok(s) => s,
            Err(e) => {
                let err = EvalErrorResponse {
                    ok: false,
                    error_code: "IO_ERROR".to_string(),
                    message: format!("Failed to read input file '{}': {e}", args[1]),
                };
                println!("{}", serde_json::to_string(&err).unwrap_or_default());
                process::exit(1);
            }
        }
    } else {
        let mut buf = String::new();
        if let Err(e) = io::stdin().read_to_string(&mut buf) {
            let err = EvalErrorResponse {
                ok: false,
                error_code: "IO_ERROR".to_string(),
                message: format!("Failed to read stdin: {e}"),
            };
            println!("{}", serde_json::to_string(&err).unwrap_or_default());
            process::exit(1);
        }
        buf
    };

    let input: EvaluationInput = match serde_json::from_str(&raw_input) {
        Ok(parsed) => parsed,
        Err(e) => {
            let err = EvalErrorResponse {
                ok: false,
                error_code: "INVALID_JSON".to_string(),
                message: format!("Malformed EvaluationInput JSON: {e}"),
            };
            println!("{}", serde_json::to_string(&err).unwrap_or_default());
            process::exit(2);
        }
    };

    let journal = match evaluate_dataset(&input) {
        Ok(j) => j,
        Err(e) => {
            let err = EvalErrorResponse {
                ok: false,
                error_code: format!("{e:?}"),
                message: format!("Deterministic validation failed: {e:?}"),
            };
            println!("{}", serde_json::to_string(&err).unwrap_or_default());
            process::exit(3);
        }
    };

    let canonical_bytes = journal.to_canonical_bytes();
    let journal_digest = journal.journal_digest();
    let incident_id = compute_incident_id(&journal_digest, &journal.dataset_commitment);

    let resp = EvalResponse {
        ok: true,
        mode: "DETERMINISTIC_RUST_CORE_UNPROVEN",
        cryptographically_proven: false,
        incident_id_hex: hex::encode(incident_id),
        dataset_commitment_hex: hex::encode(journal.dataset_commitment),
        policy_commitment_hex: hex::encode(journal.policy_commitment),
        canonical_journal_hex: hex::encode(&canonical_bytes),
        canonical_journal_len: canonical_bytes.len(),
        journal_digest_hex: hex::encode(journal_digest),
        journal,
    };

    println!(
        "{}",
        serde_json::to_string_pretty(&resp).expect("EvalResponse serialization cannot fail")
    );
}
