//! RISC Zero 3.2.0 deterministic PM2.5 environmental evaluation guest.
//!
//! Reads an [`EvaluationInput`] from the host, validates its structure and bounds,
//! applies the versioned deterministic threshold policy, and commits the exact
//! 123-byte canonical [`IncidentJournal`] to the zkVM journal via `env::commit_slice`.
//!
//! Because `env::commit_slice` writes raw canonical bytes directly, the SHA-256
//! digest of `receipt.journal.bytes` equals `journal.journal_digest()`, matching
//! the `journal` digest argument of Stellar Soroban's `RiscZeroGroth16Verifier`.

#![no_main]
#![no_std]

extern crate alloc;

use airtrace_core::{evaluate_dataset, EvaluationInput};
use risc0_zkvm::guest::env;

risc0_zkvm::guest::entry!(main);

fn main() {
    let input: EvaluationInput = env::read();
    let journal = evaluate_dataset(&input).expect("AIRTRACE PM2.5 input validation failed");
    let canonical_bytes = journal.to_canonical_bytes();
    env::commit_slice(&canonical_bytes);
}
