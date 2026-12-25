use emergency_stop::RiscZeroVerifierEmergencyStop;
use groth16_verifier::{RiscZeroGroth16Verifier, RiscZeroGroth16VerifierClient};
use risc0_router::{RiscZeroVerifierRouter, RiscZeroVerifierRouterClient};
use soroban_sdk::{Address, Bytes, BytesN, Env, testutils::Address as _};

use crate::{
    AirtraceIncidentRegistry, AirtraceIncidentRegistryClient, ProofStatus, RegistryError,
};

/// Builds a valid canonical 123-byte `ATJRNLV1` journal matching `airtrace-core`.
fn sample_canonical_journal(env: &Env, severity: u8, triggered: u8) -> Bytes {
    let mut raw = [0u8; 123];
    raw[0..8].copy_from_slice(b"ATJRNLV1");
    raw[8..10].copy_from_slice(&1u16.to_be_bytes());
    raw[10..42].copy_from_slice(&[0xAAu8; 32]); // dataset_commitment
    raw[42..74].copy_from_slice(&[0xBBu8; 32]); // policy_commitment
    raw[74..78].copy_from_slice(&1u32.to_be_bytes()); // policy_version
    raw[78..82].copy_from_slice(&6u32.to_be_bytes()); // reading_count
    raw[82..86].copy_from_slice(&4008u32.to_be_bytes()); // mean_pm25_x100
    raw[86..90].copy_from_slice(&6230u32.to_be_bytes()); // max_pm25_x100
    raw[90..94].copy_from_slice(&5u32.to_be_bytes()); // advisory_exceedances
    raw[94..98].copy_from_slice(&4u32.to_be_bytes()); // warning_exceedances
    raw[98..102].copy_from_slice(&0u32.to_be_bytes()); // critical_exceedances
    raw[102..110].copy_from_slice(&1_735_000_000u64.to_be_bytes()); // window_start
    raw[110..118].copy_from_slice(&1_735_001_500u64.to_be_bytes()); // window_end
    raw[118] = severity;
    raw[119] = triggered;
    Bytes::from_slice(env, &raw)
}

fn setup_stack(
    env: &Env,
) -> (
    Address,
    AirtraceIncidentRegistryClient<'_>,
    BytesN<32>,
    BytesN<4>,
) {
    env.mock_all_auths();
    let owner = Address::generate(env);
    let verifier_id = env.register(RiscZeroGroth16Verifier, ());
    let verifier = RiscZeroGroth16VerifierClient::new(env, &verifier_id);
    let selector = verifier.selector();

    let estop_id = env.register(
        RiscZeroVerifierEmergencyStop,
        (verifier_id.clone(), owner.clone()),
    );
    let router_id = env.register(RiscZeroVerifierRouter, (owner.clone(),));
    let router = RiscZeroVerifierRouterClient::new(env, &router_id);
    router.add_verifier(&selector, &estop_id);

    let allowed_image_id = BytesN::from_array(env, &[0x42u8; 32]);
    let registry_id = env.register(
        AirtraceIncidentRegistry,
        (owner.clone(), router_id, Some(allowed_image_id.clone())),
    );
    let registry = AirtraceIncidentRegistryClient::new(env, &registry_id);
    (owner, registry, allowed_image_id, selector)
}

#[test]
fn test_anchor_unverified_commitment_and_history_tracking() {
    let env = Env::default();
    let (owner, registry, _image_id, _selector) = setup_stack(&env);

    let incident_id = BytesN::from_array(&env, &[0x11u8; 32]);
    let journal = sample_canonical_journal(&env, 2, 1);

    let rec = registry.anchor_unverified_commitment(&owner, &incident_id, &journal);
    assert_eq!(rec.proof_status, ProofStatus::AwaitingGroth16Proof);
    assert_eq!(rec.verified_image_id, None);
    assert_eq!(rec.verified_selector, None);
    assert_eq!(rec.severity, 2);
    assert!(rec.incident_triggered);
    assert_eq!(rec.reading_count, 6);
    assert_eq!(rec.mean_pm25_x100, 4008);
    assert_eq!(rec.max_pm25_x100, 6230);

    assert_eq!(registry.incident_count(), 1);
    assert_eq!(registry.list_incident_ids().get(0), Some(incident_id.clone()));

    let stored = registry.get_incident(&incident_id);
    assert_eq!(stored, Some(rec));

    // Replay of the same incident_id must be rejected.
    let dup = registry.try_anchor_unverified_commitment(&owner, &incident_id, &journal);
    assert_eq!(dup, Err(Ok(RegistryError::IncidentAlreadyExists)));
}

#[test]
fn test_malformed_canonical_journal_rejected() {
    let env = Env::default();
    let (owner, registry, _image_id, _selector) = setup_stack(&env);

    let bad_len = Bytes::from_slice(&env, b"SHORT");
    let id1 = BytesN::from_array(&env, &[0x21u8; 32]);
    assert_eq!(
        registry.try_anchor_unverified_commitment(&owner, &id1, &bad_len),
        Err(Ok(RegistryError::InvalidJournalFormat))
    );

    // Severity=0 with incident_triggered=1 is inconsistent and must be rejected.
    let inconsistent = sample_canonical_journal(&env, 0, 1);
    let id2 = BytesN::from_array(&env, &[0x22u8; 32]);
    assert_eq!(
        registry.try_anchor_unverified_commitment(&owner, &id2, &inconsistent),
        Err(Ok(RegistryError::InvalidJournalFormat))
    );
}

#[test]
fn test_unallowlisted_image_id_rejected() {
    let env = Env::default();
    let (owner, registry, _allowed, selector) = setup_stack(&env);

    let unapproved_image_id = BytesN::from_array(&env, &[0x99u8; 32]);
    let incident_id = BytesN::from_array(&env, &[0x31u8; 32]);
    let journal = sample_canonical_journal(&env, 2, 1);
    let mut seal_arr = [0u8; 260];
    seal_arr[0..4].copy_from_slice(&selector.to_array());
    let seal = Bytes::from_slice(&env, &seal_arr);

    let res = registry.try_submit_verified_incident(
        &owner,
        &incident_id,
        &unapproved_image_id,
        &seal,
        &journal,
    );
    assert_eq!(res, Err(Ok(RegistryError::ImageIdNotAllowed)));
}

#[test]
fn test_obsolete_selector_and_forged_seal_rejected_through_live_router() {
    let env = Env::default();
    let (owner, registry, allowed_image_id, selector) = setup_stack(&env);
    let journal = sample_canonical_journal(&env, 2, 1);

    // 1. Vulnerable obsolete RISC Zero 3.0.0 selector 0x73c457ba must fail via Router.
    let mut old_seal = [0u8; 260];
    old_seal[0..4].copy_from_slice(&[0x73, 0xc4, 0x57, 0xba]);
    let res_old = registry.try_submit_verified_incident(
        &owner,
        &BytesN::from_array(&env, &[0x41u8; 32]),
        &allowed_image_id,
        &Bytes::from_slice(&env, &old_seal),
        &journal,
    );
    assert_eq!(res_old, Err(Ok(RegistryError::ProofVerificationFailed)));

    // 2. Correct 3.2.0 selector (0x2f34b762) with forged/zero Groth16 proof body must fail.
    let mut fake_seal = [0u8; 260];
    fake_seal[0..4].copy_from_slice(&selector.to_array());
    let res_fake = registry.try_submit_verified_incident(
        &owner,
        &BytesN::from_array(&env, &[0x42u8; 32]),
        &allowed_image_id,
        &Bytes::from_slice(&env, &fake_seal),
        &journal,
    );
    assert_eq!(res_fake, Err(Ok(RegistryError::ProofVerificationFailed)));

    // 3. Attempting to upgrade an anchored commitment with a forged seal must also fail
    //    and leave proof_status unchanged at AwaitingGroth16Proof.
    let anchored_id = BytesN::from_array(&env, &[0x43u8; 32]);
    registry.anchor_unverified_commitment(&owner, &anchored_id, &journal);
    let upgrade = registry.try_attach_verified_proof(
        &anchored_id,
        &allowed_image_id,
        &Bytes::from_slice(&env, &fake_seal),
    );
    assert_eq!(upgrade, Err(Ok(RegistryError::ProofVerificationFailed)));
    let stored = registry.get_incident(&anchored_id);
    assert_eq!(
        stored.map(|r| r.proof_status),
        Some(ProofStatus::AwaitingGroth16Proof)
    );
}
