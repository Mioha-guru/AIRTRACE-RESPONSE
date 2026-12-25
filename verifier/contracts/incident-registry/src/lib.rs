//! # AIRTRACE RESPONSE — On-Chain Environmental Incident Registry
//!
//! Soroban smart contract for anchoring deterministic PM2.5 environmental
//! incident commitments and verifying genuine **RISC Zero `3.2.0` Groth16**
//! proofs through the deployed `RiscZeroVerifierRouter` stack.
//!
//! ## Cryptographic Honesty Guarantee
//!
//! This contract enforces a strict, immutable separation between:
//!
//! - [`ProofStatus::VerifiedGroth16`]: Set **ONLY** after
//!   `RiscZeroVerifierRouter::verify(seal, image_id, sha256(journal_bytes))`
//!   succeeds against an owner-allowlisted `image_id` (selector `0x2f34b762`).
//! - [`ProofStatus::AwaitingGroth16Proof`]: Explicitly marks a deterministic
//!   canonical 123-byte `ATJRNLV1` environmental commitment anchored on-chain
//!   before a remote RISC Zero `3.2.0` Groth16 proof is attached via
//!   [`AirtraceIncidentRegistry::attach_verified_proof`].
//!
//! Mock proofs and dev-mode receipts are **NEVER** accepted.

#![no_std]

use risc0_interface::RiscZeroVerifierClient;
use soroban_sdk::{
    Address, Bytes, BytesN, Env, Vec, contract, contracterror, contractevent, contractimpl,
    contracttype,
};
use stellar_access::ownable::{Ownable, set_owner};
use stellar_macros::only_owner;

#[cfg(test)]
mod test;

/// Canonical AIRTRACE journal byte length (`ATJRNLV1` fixed layout).
pub const CANONICAL_JOURNAL_LEN: u32 = 123;

/// Expected 8-byte ASCII magic header (`ATJRNLV1`).
const JOURNAL_MAGIC: [u8; 8] = *b"ATJRNLV1";

/// Supported canonical journal schema version.
const JOURNAL_SCHEMA_VERSION: u16 = 1;

/// Approximate ledgers per day (~5s close time).
const DAY_IN_LEDGERS: u32 = 17_280;

/// Persistent storage TTL extension (90 days).
const RECORD_EXTEND_AMOUNT: u32 = 90 * DAY_IN_LEDGERS;

/// Persistent storage TTL renewal threshold (89 days).
const RECORD_TTL_THRESHOLD: u32 = RECORD_EXTEND_AMOUNT - DAY_IN_LEDGERS;

/// Cryptographic proof verification status of an on-chain incident record.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ProofStatus {
    /// Deterministic commitment anchored on-chain; no Groth16 proof verified yet.
    AwaitingGroth16Proof = 0,
    /// Cryptographically verified by `RiscZeroVerifierRouter` (RISC Zero 3.2.0 / BN254 Groth16).
    VerifiedGroth16 = 1,
}

/// Decoded deterministic PM2.5 incident record stored on Stellar Soroban.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IncidentRecord {
    /// Unique 32-byte incident identifier (replay protection key).
    pub incident_id: BytesN<32>,
    /// Address that submitted the incident record.
    pub submitter: Address,
    /// Ledger sequence number when the record was created.
    pub recorded_ledger: u32,
    /// Ledger timestamp (UNIX seconds) when the record was created.
    pub recorded_at_sec: u64,
    /// SHA-256 digest of the canonical 123-byte `ATJRNLV1` journal.
    pub journal_digest: BytesN<32>,
    /// Domain-separated SHA-256 commitment of the evaluated PM2.5 dataset.
    pub dataset_commitment: BytesN<32>,
    /// Domain-separated SHA-256 commitment of the applied threshold policy.
    pub policy_commitment: BytesN<32>,
    /// Monotonic version of the applied threshold policy.
    pub policy_version: u32,
    /// Count of validated PM2.5 sensor readings in the dataset.
    pub reading_count: u32,
    /// Deterministic integer floor mean PM2.5 (`ug/m3 * 100`).
    pub mean_pm25_x100: u32,
    /// Deterministic peak PM2.5 (`ug/m3 * 100`).
    pub max_pm25_x100: u32,
    /// Readings meeting/exceeding Advisory threshold.
    pub advisory_exceedances: u32,
    /// Readings meeting/exceeding Warning threshold.
    pub warning_exceedances: u32,
    /// Readings meeting/exceeding Critical threshold.
    pub critical_exceedances: u32,
    /// Earliest sensor timestamp in the dataset (UNIX seconds).
    pub window_start_sec: u64,
    /// Latest sensor timestamp in the dataset (UNIX seconds).
    pub window_end_sec: u64,
    /// Severity code (`0=Normal`, `1=Advisory`, `2=Warning`, `3=Critical`).
    pub severity: u32,
    /// `true` iff `severity != 0`.
    pub incident_triggered: bool,
    /// Honest cryptographic proof status.
    pub proof_status: ProofStatus,
    /// Guest `image_id` verified by Groth16 (only populated when `VerifiedGroth16`).
    pub verified_image_id: Option<BytesN<32>>,
    /// First 4 bytes of the verified Groth16 seal (`0x2f34b762` when verified).
    pub verified_selector: Option<BytesN<4>>,
}

/// Errors returned by [`AirtraceIncidentRegistry`].
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum RegistryError {
    /// An incident with this `incident_id` already exists (replay blocked).
    IncidentAlreadyExists = 100,
    /// No incident exists for the supplied `incident_id`.
    IncidentNotFound = 101,
    /// This incident already has a verified Groth16 proof attached.
    AlreadyVerified = 102,
    /// The supplied guest `image_id` is not in the governance allowlist.
    ImageIdNotAllowed = 103,
    /// The supplied canonical journal bytes failed strict `ATJRNLV1` validation.
    InvalidJournalFormat = 104,
    /// The seal is shorter than 4 bytes and cannot carry a selector.
    MalformedSeal = 105,
    /// The live `RiscZeroVerifierRouter` rejected the Groth16 proof or selector.
    ProofVerificationFailed = 106,
    /// A verified proof with this exact `journal_digest` was already consumed.
    JournalDigestAlreadyVerified = 107,
}

/// Persistent and instance storage keys for [`AirtraceIncidentRegistry`].
#[contracttype]
#[derive(Clone)]
enum DataKey {
    /// Address of the `RiscZeroVerifierRouter` contract.
    Router,
    /// Allowlisted guest ELF `image_id`s.
    AllowedImageId(BytesN<32>),
    /// Stored incident record keyed by unique `incident_id`.
    Incident(BytesN<32>),
    /// Replay-protection set of cryptographically verified `journal_digest`s.
    VerifiedDigest(BytesN<32>),
    /// Ordered list of recorded `incident_id`s for history pagination.
    IncidentIndex,
}

/// Event emitted when a deterministic commitment is anchored awaiting Groth16 proving.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IncidentAnchoredUnverified {
    /// Unique incident ID.
    #[topic]
    pub incident_id: BytesN<32>,
    /// Submitter address.
    #[topic]
    pub submitter: Address,
    /// SHA-256 digest of the canonical 123-byte journal.
    pub journal_digest: BytesN<32>,
    /// Deterministic severity (`0..=3`).
    pub severity: u32,
}

/// Event emitted when an incident is cryptographically verified via `RiscZeroVerifierRouter`.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IncidentProofVerified {
    /// Unique incident ID.
    #[topic]
    pub incident_id: BytesN<32>,
    /// Verified RISC Zero guest `image_id`.
    #[topic]
    pub image_id: BytesN<32>,
    /// Verified 4-byte Groth16 selector (`0x2f34b762`).
    pub selector: BytesN<4>,
    /// SHA-256 digest of the canonical 123-byte journal.
    pub journal_digest: BytesN<32>,
}

/// Event emitted when an approved guest `image_id` is added or revoked.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ImageIdAllowlistUpdated {
    /// Guest `image_id`.
    #[topic]
    pub image_id: BytesN<32>,
    /// Whether the `image_id` is now allowed.
    pub allowed: bool,
}

/// Decoded fields from a canonical 123-byte `ATJRNLV1` journal payload.
struct ParsedJournal {
    dataset_commitment: BytesN<32>,
    policy_commitment: BytesN<32>,
    policy_version: u32,
    reading_count: u32,
    mean_pm25_x100: u32,
    max_pm25_x100: u32,
    advisory_exceedances: u32,
    warning_exceedances: u32,
    critical_exceedances: u32,
    window_start_sec: u64,
    window_end_sec: u64,
    severity: u32,
    incident_triggered: bool,
}

/// Parses and validates a canonical 123-byte `ATJRNLV1` journal.
fn parse_canonical_journal(env: &Env, journal_bytes: &Bytes) -> Result<ParsedJournal, RegistryError> {
    if journal_bytes.len() != CANONICAL_JOURNAL_LEN {
        return Err(RegistryError::InvalidJournalFormat);
    }

    let mut buf = [0u8; 123];
    journal_bytes.copy_into_slice(&mut buf);

    if buf[0..8] != JOURNAL_MAGIC {
        return Err(RegistryError::InvalidJournalFormat);
    }

    let schema_version = u16::from_be_bytes([buf[8], buf[9]]);
    if schema_version != JOURNAL_SCHEMA_VERSION {
        return Err(RegistryError::InvalidJournalFormat);
    }

    // Reserved trailing 3 bytes must be zero in schema v1.
    if buf[120] != 0 || buf[121] != 0 || buf[122] != 0 {
        return Err(RegistryError::InvalidJournalFormat);
    }

    let mut dataset_arr = [0u8; 32];
    dataset_arr.copy_from_slice(&buf[10..42]);

    let mut policy_arr = [0u8; 32];
    policy_arr.copy_from_slice(&buf[42..74]);

    let policy_version = u32::from_be_bytes([buf[74], buf[75], buf[76], buf[77]]);
    let reading_count = u32::from_be_bytes([buf[78], buf[79], buf[80], buf[81]]);
    let mean_pm25_x100 = u32::from_be_bytes([buf[82], buf[83], buf[84], buf[85]]);
    let max_pm25_x100 = u32::from_be_bytes([buf[86], buf[87], buf[88], buf[89]]);
    let advisory_exceedances = u32::from_be_bytes([buf[90], buf[91], buf[92], buf[93]]);
    let warning_exceedances = u32::from_be_bytes([buf[94], buf[95], buf[96], buf[97]]);
    let critical_exceedances = u32::from_be_bytes([buf[98], buf[99], buf[100], buf[101]]);

    let window_start_sec = u64::from_be_bytes([
        buf[102], buf[103], buf[104], buf[105], buf[106], buf[107], buf[108], buf[109],
    ]);
    let window_end_sec = u64::from_be_bytes([
        buf[110], buf[111], buf[112], buf[113], buf[114], buf[115], buf[116], buf[117],
    ]);

    if policy_version == 0 || reading_count == 0 || window_end_sec < window_start_sec {
        return Err(RegistryError::InvalidJournalFormat);
    }

    let severity_byte = buf[118];
    if severity_byte > 3 {
        return Err(RegistryError::InvalidJournalFormat);
    }
    let severity = u32::from(severity_byte);

    let incident_triggered = match buf[119] {
        0 => false,
        1 => true,
        _ => return Err(RegistryError::InvalidJournalFormat),
    };

    if incident_triggered != (severity != 0) {
        return Err(RegistryError::InvalidJournalFormat);
    }

    Ok(ParsedJournal {
        dataset_commitment: BytesN::from_array(env, &dataset_arr),
        policy_commitment: BytesN::from_array(env, &policy_arr),
        policy_version,
        reading_count,
        mean_pm25_x100,
        max_pm25_x100,
        advisory_exceedances,
        warning_exceedances,
        critical_exceedances,
        window_start_sec,
        window_end_sec,
        severity,
        incident_triggered,
    })
}

/// Extracts the leading 4-byte Groth16 selector from `seal`.
fn extract_selector(env: &Env, seal: &Bytes) -> Result<BytesN<4>, RegistryError> {
    if seal.len() < 4 {
        return Err(RegistryError::MalformedSeal);
    }
    let mut sel = [0u8; 4];
    seal.slice(0..4).copy_into_slice(&mut sel);
    Ok(BytesN::from_array(env, &sel))
}

/// AIRTRACE RESPONSE on-chain incident registry contract.
#[contract]
pub struct AirtraceIncidentRegistry;

#[contractimpl]
impl AirtraceIncidentRegistry {
    /// Initializes the registry with governance `owner`, live `RiscZeroVerifierRouter`,
    /// and an optional initial allowlisted guest `image_id`.
    pub fn __constructor(
        env: Env,
        owner: Address,
        router: Address,
        initial_image_id: Option<BytesN<32>>,
    ) {
        set_owner(&env, &owner);
        env.storage().instance().set(&DataKey::Router, &router);
        let empty_index: Vec<BytesN<32>> = Vec::new(&env);
        env.storage()
            .persistent()
            .set(&DataKey::IncidentIndex, &empty_index);

        if let Some(image_id) = initial_image_id {
            let key = DataKey::AllowedImageId(image_id.clone());
            env.storage().persistent().set(&key, &true);
            ImageIdAllowlistUpdated {
                image_id,
                allowed: true,
            }
            .publish(&env);
        }
    }

    /// Returns the configured `RiscZeroVerifierRouter` contract address.
    pub fn router(env: Env) -> Address {
        env.storage()
            .instance()
            .get(&DataKey::Router)
            .unwrap_or_else(|| env.current_contract_address())
    }

    /// Adds or revokes a RISC Zero guest `image_id` from the allowlist.
    #[only_owner]
    pub fn set_image_id_allowed(env: Env, image_id: BytesN<32>, allowed: bool) {
        let key = DataKey::AllowedImageId(image_id.clone());
        env.storage().persistent().set(&key, &allowed);
        env.storage()
            .persistent()
            .extend_ttl(&key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);
        ImageIdAllowlistUpdated { image_id, allowed }.publish(&env);
    }

    /// Returns `true` if `image_id` is currently allowlisted for verified submissions.
    pub fn is_image_id_allowed(env: Env, image_id: BytesN<32>) -> bool {
        let key = DataKey::AllowedImageId(image_id);
        env.storage()
            .persistent()
            .get(&key)
            .inspect(|_| {
                env.storage()
                    .persistent()
                    .extend_ttl(&key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);
            })
            .unwrap_or(false)
    }

    /// Anchors a deterministic `ATJRNLV1` environmental commitment on-chain explicitly
    /// tagged as [`ProofStatus::AwaitingGroth16Proof`].
    ///
    /// This entrypoint **NEVER** claims cryptographic proof verification; it allows
    /// recording the deterministic commitment on Stellar Testnet and later upgrading
    /// the record via [`Self::attach_verified_proof`] once a remote RISC Zero `3.2.0`
    /// Groth16 seal is generated.
    pub fn anchor_unverified_commitment(
        env: Env,
        submitter: Address,
        incident_id: BytesN<32>,
        journal_bytes: Bytes,
    ) -> Result<IncidentRecord, RegistryError> {
        submitter.require_auth();

        let rec_key = DataKey::Incident(incident_id.clone());
        if env.storage().persistent().has(&rec_key) {
            return Err(RegistryError::IncidentAlreadyExists);
        }

        let parsed = parse_canonical_journal(&env, &journal_bytes)?;
        let journal_digest: BytesN<32> = env.crypto().sha256(&journal_bytes).into();

        let record = IncidentRecord {
            incident_id: incident_id.clone(),
            submitter: submitter.clone(),
            recorded_ledger: env.ledger().sequence(),
            recorded_at_sec: env.ledger().timestamp(),
            journal_digest: journal_digest.clone(),
            dataset_commitment: parsed.dataset_commitment,
            policy_commitment: parsed.policy_commitment,
            policy_version: parsed.policy_version,
            reading_count: parsed.reading_count,
            mean_pm25_x100: parsed.mean_pm25_x100,
            max_pm25_x100: parsed.max_pm25_x100,
            advisory_exceedances: parsed.advisory_exceedances,
            warning_exceedances: parsed.warning_exceedances,
            critical_exceedances: parsed.critical_exceedances,
            window_start_sec: parsed.window_start_sec,
            window_end_sec: parsed.window_end_sec,
            severity: parsed.severity,
            incident_triggered: parsed.incident_triggered,
            proof_status: ProofStatus::AwaitingGroth16Proof,
            verified_image_id: None,
            verified_selector: None,
        };

        Self::store_new_record(&env, &incident_id, &record);

        IncidentAnchoredUnverified {
            incident_id,
            submitter,
            journal_digest,
            severity: parsed.severity,
        }
        .publish(&env);

        Ok(record)
    }

    /// Production cryptographic entrypoint: verifies a genuine RISC Zero `3.2.0`
    /// Groth16 proof through `RiscZeroVerifierRouter` against an allowlisted
    /// `image_id` and records the verified incident atomically.
    pub fn submit_verified_incident(
        env: Env,
        submitter: Address,
        incident_id: BytesN<32>,
        image_id: BytesN<32>,
        seal: Bytes,
        journal_bytes: Bytes,
    ) -> Result<IncidentRecord, RegistryError> {
        submitter.require_auth();

        let rec_key = DataKey::Incident(incident_id.clone());
        if env.storage().persistent().has(&rec_key) {
            return Err(RegistryError::IncidentAlreadyExists);
        }

        if !Self::is_image_id_allowed(env.clone(), image_id.clone()) {
            return Err(RegistryError::ImageIdNotAllowed);
        }

        let parsed = parse_canonical_journal(&env, &journal_bytes)?;
        let journal_digest: BytesN<32> = env.crypto().sha256(&journal_bytes).into();
        let digest_key = DataKey::VerifiedDigest(journal_digest.clone());
        if env.storage().persistent().has(&digest_key) {
            return Err(RegistryError::JournalDigestAlreadyVerified);
        }

        let selector = extract_selector(&env, &seal)?;
        Self::verify_via_router(&env, &seal, &image_id, &journal_digest)?;

        let record = IncidentRecord {
            incident_id: incident_id.clone(),
            submitter,
            recorded_ledger: env.ledger().sequence(),
            recorded_at_sec: env.ledger().timestamp(),
            journal_digest: journal_digest.clone(),
            dataset_commitment: parsed.dataset_commitment,
            policy_commitment: parsed.policy_commitment,
            policy_version: parsed.policy_version,
            reading_count: parsed.reading_count,
            mean_pm25_x100: parsed.mean_pm25_x100,
            max_pm25_x100: parsed.max_pm25_x100,
            advisory_exceedances: parsed.advisory_exceedances,
            warning_exceedances: parsed.warning_exceedances,
            critical_exceedances: parsed.critical_exceedances,
            window_start_sec: parsed.window_start_sec,
            window_end_sec: parsed.window_end_sec,
            severity: parsed.severity,
            incident_triggered: parsed.incident_triggered,
            proof_status: ProofStatus::VerifiedGroth16,
            verified_image_id: Some(image_id.clone()),
            verified_selector: Some(selector.clone()),
        };

        Self::store_new_record(&env, &incident_id, &record);
        env.storage().persistent().set(&digest_key, &true);
        env.storage()
            .persistent()
            .extend_ttl(&digest_key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);

        IncidentProofVerified {
            incident_id,
            image_id,
            selector,
            journal_digest,
        }
        .publish(&env);

        Ok(record)
    }

    /// Upgrades an existing `AwaitingGroth16Proof` incident to `VerifiedGroth16`
    /// by verifying a genuine RISC Zero `3.2.0` Groth16 seal via `RiscZeroVerifierRouter`.
    pub fn attach_verified_proof(
        env: Env,
        incident_id: BytesN<32>,
        image_id: BytesN<32>,
        seal: Bytes,
    ) -> Result<IncidentRecord, RegistryError> {
        let rec_key = DataKey::Incident(incident_id.clone());
        let mut record: IncidentRecord = env
            .storage()
            .persistent()
            .get(&rec_key)
            .ok_or(RegistryError::IncidentNotFound)?;

        if record.proof_status == ProofStatus::VerifiedGroth16 {
            return Err(RegistryError::AlreadyVerified);
        }

        if !Self::is_image_id_allowed(env.clone(), image_id.clone()) {
            return Err(RegistryError::ImageIdNotAllowed);
        }

        let digest_key = DataKey::VerifiedDigest(record.journal_digest.clone());
        if env.storage().persistent().has(&digest_key) {
            return Err(RegistryError::JournalDigestAlreadyVerified);
        }

        let selector = extract_selector(&env, &seal)?;
        Self::verify_via_router(&env, &seal, &image_id, &record.journal_digest)?;

        record.proof_status = ProofStatus::VerifiedGroth16;
        record.verified_image_id = Some(image_id.clone());
        record.verified_selector = Some(selector.clone());

        env.storage().persistent().set(&rec_key, &record);
        env.storage()
            .persistent()
            .extend_ttl(&rec_key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);
        env.storage().persistent().set(&digest_key, &true);
        env.storage()
            .persistent()
            .extend_ttl(&digest_key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);

        IncidentProofVerified {
            incident_id,
            image_id,
            selector,
            journal_digest: record.journal_digest.clone(),
        }
        .publish(&env);

        Ok(record)
    }

    /// Fetches a recorded incident by `incident_id`.
    pub fn get_incident(env: Env, incident_id: BytesN<32>) -> Option<IncidentRecord> {
        let key = DataKey::Incident(incident_id);
        env.storage().persistent().get(&key).inspect(|_| {
            env.storage()
                .persistent()
                .extend_ttl(&key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);
        })
    }

    /// Returns all recorded `incident_id`s in insertion order.
    pub fn list_incident_ids(env: Env) -> Vec<BytesN<32>> {
        let key = DataKey::IncidentIndex;
        env.storage()
            .persistent()
            .get(&key)
            .inspect(|_| {
                env.storage()
                    .persistent()
                    .extend_ttl(&key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);
            })
            .unwrap_or_else(|| Vec::new(&env))
    }

    /// Returns total number of anchored/verified incidents.
    pub fn incident_count(env: Env) -> u32 {
        Self::list_incident_ids(env).len()
    }

    /// Internal helper: invokes `RiscZeroVerifierRouter::verify`.
    fn verify_via_router(
        env: &Env,
        seal: &Bytes,
        image_id: &BytesN<32>,
        journal_digest: &BytesN<32>,
    ) -> Result<(), RegistryError> {
        let router_addr: Address = env
            .storage()
            .instance()
            .get(&DataKey::Router)
            .ok_or(RegistryError::ProofVerificationFailed)?;
        let client = RiscZeroVerifierClient::new(env, &router_addr);
        match client.try_verify(seal, image_id, journal_digest) {
            Ok(Ok(())) => Ok(()),
            _ => Err(RegistryError::ProofVerificationFailed),
        }
    }

    /// Internal helper: persists a new incident record and updates the index.
    fn store_new_record(env: &Env, incident_id: &BytesN<32>, record: &IncidentRecord) {
        let rec_key = DataKey::Incident(incident_id.clone());
        env.storage().persistent().set(&rec_key, record);
        env.storage()
            .persistent()
            .extend_ttl(&rec_key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);

        let idx_key = DataKey::IncidentIndex;
        let mut index: Vec<BytesN<32>> = env
            .storage()
            .persistent()
            .get(&idx_key)
            .unwrap_or_else(|| Vec::new(env));
        index.push_back(incident_id.clone());
        env.storage().persistent().set(&idx_key, &index);
        env.storage()
            .persistent()
            .extend_ttl(&idx_key, RECORD_TTL_THRESHOLD, RECORD_EXTEND_AMOUNT);
    }
}

#[contractimpl(contracttrait)]
impl Ownable for AirtraceIncidentRegistry {}
