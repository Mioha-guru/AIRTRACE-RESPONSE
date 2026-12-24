//! Deterministic environmental PM2.5 incident evaluation core for AIRTRACE RESPONSE.
//!
//! This crate is `#![no_std]` (with `alloc`) and uses strictly checked fixed-point
//! integer arithmetic (zero floating-point operations) so that execution inside the
//! RISC Zero `3.2.0` zkVM guest and off-chain host verification produce bit-identical
//! commitments and journals.
//!
//! # Security & Trust Boundary Note
//!
//! A RISC Zero proof over this crate cryptographically guarantees that the committed
//! [`IncidentJournal`] was deterministically computed from an input matching
//! [`IncidentJournal::dataset_commitment`] under the policy matching
//! [`IncidentJournal::policy_commitment`]. It does **NOT** establish the physical
//! accuracy or hardware provenance of raw sensor readings unless authenticated
//! sensor signatures are additionally verified inside the guest.

#![no_std]
#![forbid(unsafe_code)]

extern crate alloc;

use alloc::string::{String, ToString};
use alloc::vec::Vec;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

/// Current canonical journal schema version.
pub const JOURNAL_SCHEMA_VERSION: u16 = 1;

/// Fixed byte length of the canonical journal encoding committed by the guest.
pub const CANONICAL_JOURNAL_LEN: usize = 123;

/// Domain separator for dataset SHA-256 commitment.
pub const DATASET_DOMAIN_TAG: &[u8] = b"AIRTRACE.PM25.DATASET.V1";

/// Domain separator for policy SHA-256 commitment.
pub const POLICY_DOMAIN_TAG: &[u8] = b"AIRTRACE.PM25.POLICY.V1";

/// Magic header prefix for canonical journal encoding.
pub const JOURNAL_MAGIC: &[u8; 8] = b"ATJRNLV1";

/// Maximum number of readings accepted in a single evaluation batch.
pub const MAX_READINGS: usize = 10_000;

/// Maximum valid PM2.5 reading in fixed-point hundredths of ug/m3 (5000.00 ug/m3).
pub const MAX_PM25_X100: u32 = 500_000;

/// Minimum accepted UNIX timestamp (2020-01-01T00:00:00Z).
pub const MIN_TIMESTAMP_SEC: u64 = 1_577_836_800;

/// Maximum accepted UNIX timestamp (2100-01-01T00:00:00Z).
pub const MAX_TIMESTAMP_SEC: u64 = 4_102_444_800;

/// Maximum latitude magnitude in micro-degrees (90.000000 deg).
pub const MAX_LAT_E6: i32 = 90_000_000;

/// Maximum longitude magnitude in micro-degrees (180.000000 deg).
pub const MAX_LON_E6: i32 = 180_000_000;

/// Maximum length of string identifiers (`dataset_id`, `sensor_id`).
pub const MAX_ID_LEN: usize = 64;

/// Maximum length of `region_code`.
pub const MAX_REGION_LEN: usize = 32;

/// Single fixed-point PM2.5 environmental sensor observation.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Pm25Reading {
    /// Bounded ASCII identifier for the reporting sensor (1..=64 safe chars).
    pub sensor_id: String,
    /// Observation timestamp in UNIX seconds (non-decreasing across batch).
    pub timestamp_sec: u64,
    /// Latitude in micro-degrees (`[-90_000_000, 90_000_000]`).
    pub lat_e6: i32,
    /// Longitude in micro-degrees (`[-180_000_000, 180_000_000]`).
    pub lon_e6: i32,
    /// PM2.5 concentration in hundredths of ug/m3 (e.g., `3550` = `35.50 ug/m3`).
    pub pm25_ug_m3_x100: u32,
}

/// Bounded PM2.5 dataset submitted for deterministic evaluation.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Pm25Dataset {
    /// Bounded ASCII dataset identifier (1..=64 safe chars).
    pub dataset_id: String,
    /// Bounded ASCII monitoring region code (1..=32 safe chars).
    pub region_code: String,
    /// Ordered non-empty sequence of PM2.5 sensor readings.
    pub readings: Vec<Pm25Reading>,
}

/// Versioned deterministic threshold policy for PM2.5 incident classification.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ThresholdPolicy {
    /// Policy identifier string (1..=64 safe chars).
    pub policy_id: String,
    /// Monotonic policy version (`>= 1`).
    pub policy_version: u32,
    /// Advisory threshold in hundredths of ug/m3 (inclusive `>=`).
    pub advisory_x100: u32,
    /// Warning threshold in hundredths of ug/m3 (inclusive `>=`).
    pub warning_x100: u32,
    /// Critical threshold in hundredths of ug/m3 (inclusive `>=`).
    pub critical_x100: u32,
    /// Minimum number of readings meeting/exceeding a tier to trigger that severity.
    pub min_exceedance_count: u32,
}

impl ThresholdPolicy {
    /// Built-in AIRTRACE PM2.5 Policy v1 (standard multi-reading confirmation).
    ///
    /// - Advisory: `>= 15.00 ug/m3` (`1500`)
    /// - Warning:  `>= 35.00 ug/m3` (`3500`)
    /// - Critical: `>= 75.00 ug/m3` (`7500`)
    /// - Minimum exceedances to trigger tier: `2`
    pub fn pm25_v1() -> Self {
        Self {
            policy_id: "AIRTRACE-PM25-POLICY".to_string(),
            policy_version: 1,
            advisory_x100: 1_500,
            warning_x100: 3_500,
            critical_x100: 7_500,
            min_exceedance_count: 2,
        }
    }

    /// Built-in AIRTRACE PM2.5 Policy v2 (stricter rapid-response thresholds).
    ///
    /// - Advisory: `>= 12.00 ug/m3` (`1200`)
    /// - Warning:  `>= 25.00 ug/m3` (`2500`)
    /// - Critical: `>= 55.00 ug/m3` (`5500`)
    /// - Minimum exceedances to trigger tier: `1`
    pub fn pm25_v2() -> Self {
        Self {
            policy_id: "AIRTRACE-PM25-POLICY".to_string(),
            policy_version: 2,
            advisory_x100: 1_200,
            warning_x100: 2_500,
            critical_x100: 5_500,
            min_exceedance_count: 1,
        }
    }
}

/// Combined guest input payload.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct EvaluationInput {
    /// Environmental PM2.5 dataset.
    pub dataset: Pm25Dataset,
    /// Versioned deterministic threshold policy.
    pub policy: ThresholdPolicy,
}

/// Deterministic severity classification output.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[repr(u8)]
pub enum IncidentSeverity {
    /// No threshold tier reached `min_exceedance_count`.
    Normal = 0,
    /// Advisory tier reached.
    Advisory = 1,
    /// Warning tier reached.
    Warning = 2,
    /// Critical tier reached.
    Critical = 3,
}

impl TryFrom<u8> for IncidentSeverity {
    type Error = JournalDecodeError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            0 => Ok(Self::Normal),
            1 => Ok(Self::Advisory),
            2 => Ok(Self::Warning),
            3 => Ok(Self::Critical),
            _ => Err(JournalDecodeError::InvalidSeverity(value)),
        }
    }
}

/// Structured deterministic result committed by the RISC Zero guest.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct IncidentJournal {
    /// Canonical schema version (`JOURNAL_SCHEMA_VERSION`).
    pub schema_version: u16,
    /// Domain-separated SHA-256 commitment over the validated dataset.
    pub dataset_commitment: [u8; 32],
    /// Domain-separated SHA-256 commitment over the validated threshold policy.
    pub policy_commitment: [u8; 32],
    /// Numeric policy version applied during evaluation.
    pub policy_version: u32,
    /// Number of validated readings in the dataset.
    pub reading_count: u32,
    /// Deterministic integer floor mean of PM2.5 values (`sum / count`, x100).
    pub mean_pm25_x100: u32,
    /// Maximum PM2.5 value observed in the batch (x100).
    pub max_pm25_x100: u32,
    /// Count of readings `>= policy.advisory_x100`.
    pub advisory_exceedances: u32,
    /// Count of readings `>= policy.warning_x100`.
    pub warning_exceedances: u32,
    /// Count of readings `>= policy.critical_x100`.
    pub critical_exceedances: u32,
    /// First observation timestamp in the batch (UNIX seconds).
    pub window_start_sec: u64,
    /// Last observation timestamp in the batch (UNIX seconds).
    pub window_end_sec: u64,
    /// Computed deterministic severity level.
    pub severity: IncidentSeverity,
    /// `true` iff `severity != IncidentSeverity::Normal`.
    pub incident_triggered: bool,
}

/// Validation errors returned when input data or policy violates strict bounds.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ValidationError {
    /// Dataset ID is empty, too long, or contains disallowed characters.
    InvalidDatasetId,
    /// Region code is empty, too long, or contains disallowed characters.
    InvalidRegionCode,
    /// Dataset has zero readings.
    EmptyReadings,
    /// Dataset exceeds [`MAX_READINGS`].
    TooManyReadings(usize),
    /// Reading at `index` has an invalid sensor ID.
    InvalidSensorId(usize),
    /// Reading at `index` has a timestamp outside `[MIN_TIMESTAMP_SEC, MAX_TIMESTAMP_SEC]`.
    TimestampOutOfBounds(usize, u64),
    /// Reading at `index` has a timestamp earlier than the previous reading.
    TimestampsNotMonotonic(usize),
    /// Reading at `index` has latitude outside `[-90_000_000, 90_000_000]`.
    LatitudeOutOfBounds(usize, i32),
    /// Reading at `index` has longitude outside `[-180_000_000, 180_000_000]`.
    LongitudeOutOfBounds(usize, i32),
    /// Reading at `index` has PM2.5 value exceeding [`MAX_PM25_X100`].
    Pm25OutOfBounds(usize, u32),
    /// Policy ID is empty, too long, or contains disallowed characters.
    InvalidPolicyId,
    /// Policy version must be `>= 1`.
    InvalidPolicyVersion,
    /// Policy thresholds must satisfy `0 < advisory < warning < critical <= MAX_PM25_X100`.
    InvalidPolicyThresholds,
    /// `min_exceedance_count` must be `>= 1`.
    InvalidMinExceedanceCount,
    /// Checked integer arithmetic overflow.
    ArithmeticOverflow,
}

/// Errors decoding canonical journal bytes.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum JournalDecodeError {
    /// Input byte slice does not match [`CANONICAL_JOURNAL_LEN`].
    InvalidLength(usize),
    /// Missing or mismatched [`JOURNAL_MAGIC`] header.
    InvalidMagic,
    /// Unsupported schema version.
    UnsupportedSchemaVersion(u16),
    /// Unknown severity byte.
    InvalidSeverity(u8),
    /// Boolean flag byte was neither `0` nor `1`.
    InvalidBoolFlag(u8),
    /// `incident_triggered` flag disagrees with `severity`.
    InconsistentTriggerFlag,
}

/// Checks whether a string identifier is non-empty, within `max_len`, and
/// composed solely of safe printable ASCII identifier bytes (`A-Z`, `a-z`, `0-9`, `-`, `_`, `.`).
fn is_valid_ascii_id(s: &str, max_len: usize) -> bool {
    !s.is_empty()
        && s.len() <= max_len
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.')
}

/// Validates a [`ThresholdPolicy`].
pub fn validate_policy(policy: &ThresholdPolicy) -> Result<(), ValidationError> {
    if !is_valid_ascii_id(&policy.policy_id, MAX_ID_LEN) {
        return Err(ValidationError::InvalidPolicyId);
    }
    if policy.policy_version == 0 {
        return Err(ValidationError::InvalidPolicyVersion);
    }
    if policy.advisory_x100 == 0
        || policy.advisory_x100 >= policy.warning_x100
        || policy.warning_x100 >= policy.critical_x100
        || policy.critical_x100 > MAX_PM25_X100
    {
        return Err(ValidationError::InvalidPolicyThresholds);
    }
    if policy.min_exceedance_count == 0 {
        return Err(ValidationError::InvalidMinExceedanceCount);
    }
    Ok(())
}

/// Validates a [`Pm25Dataset`].
pub fn validate_dataset(dataset: &Pm25Dataset) -> Result<(), ValidationError> {
    if !is_valid_ascii_id(&dataset.dataset_id, MAX_ID_LEN) {
        return Err(ValidationError::InvalidDatasetId);
    }
    if !is_valid_ascii_id(&dataset.region_code, MAX_REGION_LEN) {
        return Err(ValidationError::InvalidRegionCode);
    }
    if dataset.readings.is_empty() {
        return Err(ValidationError::EmptyReadings);
    }
    if dataset.readings.len() > MAX_READINGS {
        return Err(ValidationError::TooManyReadings(dataset.readings.len()));
    }

    let mut prev_ts: Option<u64> = None;
    for (idx, reading) in dataset.readings.iter().enumerate() {
        if !is_valid_ascii_id(&reading.sensor_id, MAX_ID_LEN) {
            return Err(ValidationError::InvalidSensorId(idx));
        }
        if reading.timestamp_sec < MIN_TIMESTAMP_SEC || reading.timestamp_sec > MAX_TIMESTAMP_SEC {
            return Err(ValidationError::TimestampOutOfBounds(
                idx,
                reading.timestamp_sec,
            ));
        }
        if let Some(prev) = prev_ts {
            if reading.timestamp_sec < prev {
                return Err(ValidationError::TimestampsNotMonotonic(idx));
            }
        }
        prev_ts = Some(reading.timestamp_sec);

        if reading.lat_e6 < -MAX_LAT_E6 || reading.lat_e6 > MAX_LAT_E6 {
            return Err(ValidationError::LatitudeOutOfBounds(idx, reading.lat_e6));
        }
        if reading.lon_e6 < -MAX_LON_E6 || reading.lon_e6 > MAX_LON_E6 {
            return Err(ValidationError::LongitudeOutOfBounds(idx, reading.lon_e6));
        }
        if reading.pm25_ug_m3_x100 > MAX_PM25_X100 {
            return Err(ValidationError::Pm25OutOfBounds(
                idx,
                reading.pm25_ug_m3_x100,
            ));
        }
    }

    Ok(())
}

/// Appends a length-prefixed UTF-8 string to a SHA-256 hasher (big-endian `u32` length).
fn hash_len_prefixed_str(hasher: &mut Sha256, s: &str) {
    let len: u32 = s.len().try_into().expect("validated id length fits u32");
    hasher.update(len.to_be_bytes());
    hasher.update(s.as_bytes());
}

/// Computes the canonical, domain-separated SHA-256 commitment for a [`Pm25Dataset`].
pub fn compute_dataset_commitment(dataset: &Pm25Dataset) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(DATASET_DOMAIN_TAG);
    hash_len_prefixed_str(&mut hasher, &dataset.dataset_id);
    hash_len_prefixed_str(&mut hasher, &dataset.region_code);

    let count: u32 = dataset
        .readings
        .len()
        .try_into()
        .expect("validated readings count fits u32");
    hasher.update(count.to_be_bytes());

    for reading in &dataset.readings {
        hash_len_prefixed_str(&mut hasher, &reading.sensor_id);
        hasher.update(reading.timestamp_sec.to_be_bytes());
        hasher.update(reading.lat_e6.to_be_bytes());
        hasher.update(reading.lon_e6.to_be_bytes());
        hasher.update(reading.pm25_ug_m3_x100.to_be_bytes());
    }

    hasher.finalize().into()
}

/// Computes the canonical, domain-separated SHA-256 commitment for a [`ThresholdPolicy`].
pub fn compute_policy_commitment(policy: &ThresholdPolicy) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(POLICY_DOMAIN_TAG);
    hash_len_prefixed_str(&mut hasher, &policy.policy_id);
    hasher.update(policy.policy_version.to_be_bytes());
    hasher.update(policy.advisory_x100.to_be_bytes());
    hasher.update(policy.warning_x100.to_be_bytes());
    hasher.update(policy.critical_x100.to_be_bytes());
    hasher.update(policy.min_exceedance_count.to_be_bytes());
    hasher.finalize().into()
}

/// Validates and deterministically evaluates a PM2.5 dataset under a versioned policy.
pub fn evaluate_dataset(input: &EvaluationInput) -> Result<IncidentJournal, ValidationError> {
    validate_dataset(&input.dataset)?;
    validate_policy(&input.policy)?;

    let dataset_commitment = compute_dataset_commitment(&input.dataset);
    let policy_commitment = compute_policy_commitment(&input.policy);

    let reading_count: u32 = input
        .dataset
        .readings
        .len()
        .try_into()
        .map_err(|_| ValidationError::ArithmeticOverflow)?;

    let mut sum_pm25: u64 = 0;
    let mut max_pm25_x100: u32 = 0;
    let mut advisory_exceedances: u32 = 0;
    let mut warning_exceedances: u32 = 0;
    let mut critical_exceedances: u32 = 0;

    for reading in &input.dataset.readings {
        let val = reading.pm25_ug_m3_x100;
        sum_pm25 = sum_pm25
            .checked_add(u64::from(val))
            .ok_or(ValidationError::ArithmeticOverflow)?;

        if val > max_pm25_x100 {
            max_pm25_x100 = val;
        }
        if val >= input.policy.advisory_x100 {
            advisory_exceedances = advisory_exceedances
                .checked_add(1)
                .ok_or(ValidationError::ArithmeticOverflow)?;
        }
        if val >= input.policy.warning_x100 {
            warning_exceedances = warning_exceedances
                .checked_add(1)
                .ok_or(ValidationError::ArithmeticOverflow)?;
        }
        if val >= input.policy.critical_x100 {
            critical_exceedances = critical_exceedances
                .checked_add(1)
                .ok_or(ValidationError::ArithmeticOverflow)?;
        }
    }

    let mean_u64 = sum_pm25 / u64::from(reading_count);
    let mean_pm25_x100: u32 = mean_u64
        .try_into()
        .map_err(|_| ValidationError::ArithmeticOverflow)?;

    let min_count = input.policy.min_exceedance_count;
    let severity = if critical_exceedances >= min_count {
        IncidentSeverity::Critical
    } else if warning_exceedances >= min_count {
        IncidentSeverity::Warning
    } else if advisory_exceedances >= min_count {
        IncidentSeverity::Advisory
    } else {
        IncidentSeverity::Normal
    };

    let window_start_sec = input.dataset.readings[0].timestamp_sec;
    let window_end_sec = input.dataset.readings[input.dataset.readings.len() - 1].timestamp_sec;

    Ok(IncidentJournal {
        schema_version: JOURNAL_SCHEMA_VERSION,
        dataset_commitment,
        policy_commitment,
        policy_version: input.policy.policy_version,
        reading_count,
        mean_pm25_x100,
        max_pm25_x100,
        advisory_exceedances,
        warning_exceedances,
        critical_exceedances,
        window_start_sec,
        window_end_sec,
        severity,
        incident_triggered: severity != IncidentSeverity::Normal,
    })
}

impl IncidentJournal {
    /// Encodes the journal into a canonical fixed-length big-endian byte vector
    /// (`123` bytes) committed via `env::commit_slice()` inside the RISC Zero guest.
    pub fn to_canonical_bytes(&self) -> Vec<u8> {
        let mut out = Vec::with_capacity(CANONICAL_JOURNAL_LEN);
        out.extend_from_slice(JOURNAL_MAGIC); // 8
        out.extend_from_slice(&self.schema_version.to_be_bytes()); // 2 -> 10
        out.extend_from_slice(&self.dataset_commitment); // 32 -> 42
        out.extend_from_slice(&self.policy_commitment); // 32 -> 74
        out.extend_from_slice(&self.policy_version.to_be_bytes()); // 4 -> 78
        out.extend_from_slice(&self.reading_count.to_be_bytes()); // 4 -> 82
        out.extend_from_slice(&self.mean_pm25_x100.to_be_bytes()); // 4 -> 86
        out.extend_from_slice(&self.max_pm25_x100.to_be_bytes()); // 4 -> 90
        out.extend_from_slice(&self.advisory_exceedances.to_be_bytes()); // 4 -> 94
        out.extend_from_slice(&self.warning_exceedances.to_be_bytes()); // 4 -> 98
        out.extend_from_slice(&self.critical_exceedances.to_be_bytes()); // 4 -> 102
        out.extend_from_slice(&self.window_start_sec.to_be_bytes()); // 8 -> 110
        out.extend_from_slice(&self.window_end_sec.to_be_bytes()); // 8 -> 118
        out.push(self.severity as u8); // 1 -> 119
        out.push(u8::from(self.incident_triggered)); // 1 -> 120
        out.extend_from_slice(&[0u8; 3]); // 3 reserved zero bytes -> 123
        debug_assert_eq!(out.len(), CANONICAL_JOURNAL_LEN);
        out
    }

    /// Computes `SHA-256(self.to_canonical_bytes())`, matching the `journal` digest
    /// expected by Soroban's `RiscZeroGroth16Verifier::verify()`.
    pub fn journal_digest(&self) -> [u8; 32] {
        Sha256::digest(self.to_canonical_bytes()).into()
    }

    /// Decodes a canonical 123-byte journal payload committed by the guest.
    pub fn from_canonical_bytes(bytes: &[u8]) -> Result<Self, JournalDecodeError> {
        if bytes.len() != CANONICAL_JOURNAL_LEN {
            return Err(JournalDecodeError::InvalidLength(bytes.len()));
        }
        if &bytes[0..8] != JOURNAL_MAGIC {
            return Err(JournalDecodeError::InvalidMagic);
        }

        let schema_version = u16::from_be_bytes([bytes[8], bytes[9]]);
        if schema_version != JOURNAL_SCHEMA_VERSION {
            return Err(JournalDecodeError::UnsupportedSchemaVersion(schema_version));
        }

        let mut dataset_commitment = [0u8; 32];
        dataset_commitment.copy_from_slice(&bytes[10..42]);

        let mut policy_commitment = [0u8; 32];
        policy_commitment.copy_from_slice(&bytes[42..74]);

        let policy_version = u32::from_be_bytes([bytes[74], bytes[75], bytes[76], bytes[77]]);
        let reading_count = u32::from_be_bytes([bytes[78], bytes[79], bytes[80], bytes[81]]);
        let mean_pm25_x100 = u32::from_be_bytes([bytes[82], bytes[83], bytes[84], bytes[85]]);
        let max_pm25_x100 = u32::from_be_bytes([bytes[86], bytes[87], bytes[88], bytes[89]]);
        let advisory_exceedances = u32::from_be_bytes([bytes[90], bytes[91], bytes[92], bytes[93]]);
        let warning_exceedances = u32::from_be_bytes([bytes[94], bytes[95], bytes[96], bytes[97]]);
        let critical_exceedances = u32::from_be_bytes([bytes[98], bytes[99], bytes[100], bytes[101]]);

        let window_start_sec = u64::from_be_bytes([
            bytes[102], bytes[103], bytes[104], bytes[105], bytes[106], bytes[107], bytes[108],
            bytes[109],
        ]);
        let window_end_sec = u64::from_be_bytes([
            bytes[110], bytes[111], bytes[112], bytes[113], bytes[114], bytes[115], bytes[116],
            bytes[117],
        ]);

        let severity = IncidentSeverity::try_from(bytes[118])?;
        let incident_triggered = match bytes[119] {
            0 => false,
            1 => true,
            other => return Err(JournalDecodeError::InvalidBoolFlag(other)),
        };

        if incident_triggered != (severity != IncidentSeverity::Normal) {
            return Err(JournalDecodeError::InconsistentTriggerFlag);
        }

        Ok(Self {
            schema_version,
            dataset_commitment,
            policy_commitment,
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
}

#[cfg(test)]
mod tests {
    use super::*;
    use alloc::vec;

    fn sample_reading(sensor: &str, ts: u64, pm25_x100: u32) -> Pm25Reading {
        Pm25Reading {
            sensor_id: sensor.to_string(),
            timestamp_sec: ts,
            lat_e6: 37_774_900,
            lon_e6: -122_419_400,
            pm25_ug_m3_x100: pm25_x100,
        }
    }

    fn sample_dataset(values: &[u32]) -> Pm25Dataset {
        let base_ts = 1_766_570_400u64;
        let readings = values
            .iter()
            .enumerate()
            .map(|(i, &v)| sample_reading(&alloc::format!("AQ-S{:02}", i + 1), base_ts + (i as u64) * 300, v))
            .collect();
        Pm25Dataset {
            dataset_id: "AIRTRACE-DEMO-2026-12-24".to_string(),
            region_code: "US-CA-BAY".to_string(),
            readings,
        }
    }

    #[test]
    fn test_valid_environmental_input_and_determinism() {
        let input = EvaluationInput {
            dataset: sample_dataset(&[1_250, 3_620, 4_180, 2_900]),
            policy: ThresholdPolicy::pm25_v1(),
        };

        let journal_a = evaluate_dataset(&input).expect("valid dataset");
        let journal_b = evaluate_dataset(&input).expect("deterministic re-run");

        assert_eq!(journal_a, journal_b);
        assert_eq!(journal_a.to_canonical_bytes(), journal_b.to_canonical_bytes());
        assert_eq!(journal_a.journal_digest(), journal_b.journal_digest());

        assert_eq!(journal_a.schema_version, JOURNAL_SCHEMA_VERSION);
        assert_eq!(journal_a.policy_version, 1);
        assert_eq!(journal_a.reading_count, 4);
        assert_eq!(journal_a.mean_pm25_x100, (1_250 + 3_620 + 4_180 + 2_900) / 4);
        assert_eq!(journal_a.max_pm25_x100, 4_180);
        assert_eq!(journal_a.advisory_exceedances, 3);
        assert_eq!(journal_a.warning_exceedances, 2);
        assert_eq!(journal_a.critical_exceedances, 0);
        assert_eq!(journal_a.severity, IncidentSeverity::Warning);
        assert!(journal_a.incident_triggered);

        let bytes = journal_a.to_canonical_bytes();
        assert_eq!(bytes.len(), CANONICAL_JOURNAL_LEN);
        let decoded = IncidentJournal::from_canonical_bytes(&bytes).expect("round-trip decode");
        assert_eq!(decoded, journal_a);
    }

    #[test]
    fn test_documented_fixture_file_parses_and_evaluates() {
        let raw = include_str!("../../fixtures/sample_pm25_incident.json");
        let input: EvaluationInput = serde_json::from_str(raw).expect("valid fixture JSON");
        let journal = evaluate_dataset(&input).expect("fixture evaluates cleanly");
        assert_eq!(journal.reading_count, 6);
        assert_eq!(journal.policy_version, 1);
        assert_eq!(journal.severity, IncidentSeverity::Warning);
        assert!(journal.incident_triggered);
    }

    #[test]
    fn test_invalid_inputs_rejected() {
        let policy = ThresholdPolicy::pm25_v1();

        // Empty readings
        let empty = EvaluationInput {
            dataset: Pm25Dataset {
                dataset_id: "DS-1".to_string(),
                region_code: "EU-DE".to_string(),
                readings: vec![],
            },
            policy: policy.clone(),
        };
        assert_eq!(evaluate_dataset(&empty), Err(ValidationError::EmptyReadings));

        // Disallowed character in dataset_id
        let mut bad_id = EvaluationInput {
            dataset: sample_dataset(&[1_000]),
            policy: policy.clone(),
        };
        bad_id.dataset.dataset_id = "bad id/with spaces".to_string();
        assert_eq!(evaluate_dataset(&bad_id), Err(ValidationError::InvalidDatasetId));

        // Out-of-bounds PM2.5 (> 5000.00 ug/m3)
        let bad_pm25 = EvaluationInput {
            dataset: sample_dataset(&[MAX_PM25_X100 + 1]),
            policy: policy.clone(),
        };
        assert_eq!(
            evaluate_dataset(&bad_pm25),
            Err(ValidationError::Pm25OutOfBounds(0, MAX_PM25_X100 + 1))
        );

        // Latitude out of bounds
        let mut bad_lat = EvaluationInput {
            dataset: sample_dataset(&[1_000]),
            policy: policy.clone(),
        };
        bad_lat.dataset.readings[0].lat_e6 = MAX_LAT_E6 + 1;
        assert_eq!(
            evaluate_dataset(&bad_lat),
            Err(ValidationError::LatitudeOutOfBounds(0, MAX_LAT_E6 + 1))
        );

        // Longitude out of bounds
        let mut bad_lon = EvaluationInput {
            dataset: sample_dataset(&[1_000]),
            policy: policy.clone(),
        };
        bad_lon.dataset.readings[0].lon_e6 = -MAX_LON_E6 - 1;
        assert_eq!(
            evaluate_dataset(&bad_lon),
            Err(ValidationError::LongitudeOutOfBounds(0, -MAX_LON_E6 - 1))
        );

        // Timestamp out of bounds
        let mut bad_ts = EvaluationInput {
            dataset: sample_dataset(&[1_000]),
            policy: policy.clone(),
        };
        bad_ts.dataset.readings[0].timestamp_sec = MIN_TIMESTAMP_SEC - 1;
        assert_eq!(
            evaluate_dataset(&bad_ts),
            Err(ValidationError::TimestampOutOfBounds(0, MIN_TIMESTAMP_SEC - 1))
        );

        // Non-monotonic timestamps
        let mut non_mono = EvaluationInput {
            dataset: sample_dataset(&[1_000, 1_200]),
            policy: policy.clone(),
        };
        non_mono.dataset.readings[1].timestamp_sec = non_mono.dataset.readings[0].timestamp_sec - 1;
        assert_eq!(
            evaluate_dataset(&non_mono),
            Err(ValidationError::TimestampsNotMonotonic(1))
        );

        // Invalid policy thresholds (warning <= advisory)
        let mut bad_policy = ThresholdPolicy::pm25_v1();
        bad_policy.warning_x100 = bad_policy.advisory_x100;
        assert_eq!(
            validate_policy(&bad_policy),
            Err(ValidationError::InvalidPolicyThresholds)
        );

        // Zero min_exceedance_count
        let mut zero_min = ThresholdPolicy::pm25_v1();
        zero_min.min_exceedance_count = 0;
        assert_eq!(
            validate_policy(&zero_min),
            Err(ValidationError::InvalidMinExceedanceCount)
        );
    }

    #[test]
    fn test_threshold_boundary_conditions() {
        let policy = ThresholdPolicy::pm25_v1(); // 1500 / 3500 / 7500, min_count = 2

        // Just below Advisory (1499, 1499) -> Normal
        let below_adv = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[1_499, 1_499]),
            policy: policy.clone(),
        })
        .unwrap();
        assert_eq!(below_adv.severity, IncidentSeverity::Normal);
        assert!(!below_adv.incident_triggered);

        // Exact Advisory boundary with only 1 reading (min_count = 2) -> Normal
        let single_adv = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[1_500, 1_499]),
            policy: policy.clone(),
        })
        .unwrap();
        assert_eq!(single_adv.advisory_exceedances, 1);
        assert_eq!(single_adv.severity, IncidentSeverity::Normal);

        // Exact Advisory boundary with 2 readings -> Advisory
        let exact_adv = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[1_500, 1_500]),
            policy: policy.clone(),
        })
        .unwrap();
        assert_eq!(exact_adv.advisory_exceedances, 2);
        assert_eq!(exact_adv.severity, IncidentSeverity::Advisory);
        assert!(exact_adv.incident_triggered);

        // Just below Warning (3499, 3499) -> Advisory
        let below_warn = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[3_499, 3_499]),
            policy: policy.clone(),
        })
        .unwrap();
        assert_eq!(below_warn.warning_exceedances, 0);
        assert_eq!(below_warn.severity, IncidentSeverity::Advisory);

        // Exact Warning boundary (3500, 3500) -> Warning
        let exact_warn = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[3_500, 3_500]),
            policy: policy.clone(),
        })
        .unwrap();
        assert_eq!(exact_warn.warning_exceedances, 2);
        assert_eq!(exact_warn.severity, IncidentSeverity::Warning);

        // Just below Critical (7499, 7499) -> Warning
        let below_crit = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[7_499, 7_499]),
            policy: policy.clone(),
        })
        .unwrap();
        assert_eq!(below_crit.critical_exceedances, 0);
        assert_eq!(below_crit.severity, IncidentSeverity::Warning);

        // Exact Critical boundary (7500, 7500) -> Critical
        let exact_crit = evaluate_dataset(&EvaluationInput {
            dataset: sample_dataset(&[7_500, 7_500]),
            policy,
        })
        .unwrap();
        assert_eq!(exact_crit.critical_exceedances, 2);
        assert_eq!(exact_crit.severity, IncidentSeverity::Critical);
    }

    #[test]
    fn test_dataset_modification_changes_commitment_and_journal_digest() {
        let base_input = EvaluationInput {
            dataset: sample_dataset(&[1_000, 2_000, 3_600]),
            policy: ThresholdPolicy::pm25_v1(),
        };
        let base_journal = evaluate_dataset(&base_input).unwrap();

        // Modify PM2.5 reading by 0.01 ug/m3 (1 unit)
        let mut modified = base_input.clone();
        modified.dataset.readings[0].pm25_ug_m3_x100 += 1;
        let mod_journal = evaluate_dataset(&modified).unwrap();

        assert_ne!(base_journal.dataset_commitment, mod_journal.dataset_commitment);
        assert_eq!(base_journal.policy_commitment, mod_journal.policy_commitment);
        assert_ne!(base_journal.journal_digest(), mod_journal.journal_digest());
    }

    #[test]
    fn test_policy_version_modification_changes_commitment_severity_and_digest() {
        // Under v1 (warning=3500, min=2): [2600, 1100] -> Normal
        // Under v2 (warning=2500, min=1): [2600, 1100] -> Warning
        let ds = sample_dataset(&[2_600, 1_100]);
        let j_v1 = evaluate_dataset(&EvaluationInput {
            dataset: ds.clone(),
            policy: ThresholdPolicy::pm25_v1(),
        })
        .unwrap();
        let j_v2 = evaluate_dataset(&EvaluationInput {
            dataset: ds,
            policy: ThresholdPolicy::pm25_v2(),
        })
        .unwrap();

        assert_eq!(j_v1.dataset_commitment, j_v2.dataset_commitment);
        assert_ne!(j_v1.policy_commitment, j_v2.policy_commitment);
        assert_eq!(j_v1.policy_version, 1);
        assert_eq!(j_v2.policy_version, 2);
        assert_eq!(j_v1.severity, IncidentSeverity::Normal);
        assert_eq!(j_v2.severity, IncidentSeverity::Warning);
        assert_ne!(j_v1.journal_digest(), j_v2.journal_digest());
    }

    #[test]
    fn test_tampered_canonical_journal_rejected_or_changes_digest() {
        let input = EvaluationInput {
            dataset: sample_dataset(&[1_800, 2_100]),
            policy: ThresholdPolicy::pm25_v1(),
        };
        let journal = evaluate_dataset(&input).unwrap();
        let mut bytes = journal.to_canonical_bytes();

        // Tamper severity byte to invalid enum variant -> decode error
        bytes[118] = 99;
        assert_eq!(
            IncidentJournal::from_canonical_bytes(&bytes),
            Err(JournalDecodeError::InvalidSeverity(99))
        );

        // Tamper severity to Normal while leaving incident_triggered = 1 -> inconsistent error
        bytes[118] = IncidentSeverity::Normal as u8;
        assert_eq!(
            IncidentJournal::from_canonical_bytes(&bytes),
            Err(JournalDecodeError::InconsistentTriggerFlag)
        );
    }
}
