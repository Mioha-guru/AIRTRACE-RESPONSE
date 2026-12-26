extern crate std;

use risc0_interface::{Receipt, ReceiptClaim, VerifierError};
use soroban_sdk::{Bytes, BytesN, Env, String};
use std::println;

use crate::{RiscZeroGroth16Verifier, RiscZeroGroth16VerifierClient};

/// Legacy RISC Zero v3.0.0 seal (selector 0x73c457ba) retained ONLY as a
/// negative security regression fixture.
///
/// RISC Zero <= 3.1.0 is critically vulnerable to proof forgery
/// (GHSA-g6qg-9j8p-7j87, GHSA-mm6c-35cm-g4x2, GHSA-2hwm-f3w3-mqh4,
/// GHSA-ch2h-hq7p-7w22, GHSA-q269-jqj2-29mg). This verifier MUST reject it.
const VULNERABLE_V3_0_0_SEAL: [u8; 260] = [
    115, 196, 87, 186, 0, 237, 128, 235, 234, 82, 162, 215, 108, 219, 83, 253, 51, 151, 104, 190,
    16, 27, 191, 115, 52, 20, 229, 22, 168, 155, 98, 214, 70, 109, 143, 168, 39, 163, 217, 215,
    117, 155, 119, 189, 172, 46, 218, 8, 164, 36, 138, 163, 47, 66, 185, 51, 132, 186, 120, 68,
    221, 173, 16, 91, 83, 154, 236, 240, 16, 135, 147, 199, 205, 147, 71, 212, 179, 74, 227, 197,
    227, 148, 79, 255, 80, 116, 63, 60, 170, 174, 73, 33, 155, 190, 178, 211, 40, 104, 86, 133, 10,
    5, 96, 15, 143, 195, 135, 173, 205, 13, 185, 87, 103, 138, 0, 115, 115, 112, 161, 19, 129, 254,
    146, 216, 198, 153, 50, 139, 200, 104, 181, 15, 38, 239, 108, 112, 252, 67, 176, 221, 131, 101,
    167, 44, 11, 201, 135, 216, 18, 128, 33, 146, 39, 28, 36, 140, 236, 249, 13, 70, 58, 47, 111,
    147, 24, 26, 248, 151, 128, 30, 5, 148, 41, 172, 252, 33, 245, 34, 165, 60, 97, 133, 128, 111,
    105, 241, 23, 184, 109, 191, 86, 40, 187, 198, 73, 117, 2, 109, 28, 132, 149, 6, 243, 7, 121,
    100, 208, 124, 26, 204, 213, 137, 61, 33, 83, 93, 40, 164, 222, 86, 35, 238, 99, 177, 16, 168,
    241, 210, 8, 57, 248, 143, 79, 105, 86, 248, 56, 157, 41, 90, 192, 78, 112, 102, 135, 217, 204,
    56, 22, 57, 168, 230, 57, 33, 30, 155, 70, 128, 49, 27,
];

/// Expected selector independently derived by build.rs from official
/// RISC Zero 3.2.0 parameters.json (trusted setup 2026-12-01.1).
const EXPECTED_V3_2_0_SELECTOR: [u8; 4] = [0x2f, 0x34, 0xb7, 0x62];

/// Vulnerable RISC Zero v3.1.0 selectors (MUST be rejected).
const VULNERABLE_V3_1_0_SELECTORS: [[u8; 4]; 2] = [
    [0x8b, 0x38, 0x03, 0x8c],
    [0xe7, 0x1e, 0x66, 0x20],
];

/// Sample image ID for negative / digest sensitivity tests.
const TEST_IMAGE_ID: [u8; 32] = [
    0xa7, 0x7e, 0x54, 0x91, 0x0c, 0x79, 0x2d, 0xdc, 0x3f, 0x14, 0x87, 0x8f, 0x3f, 0x13, 0x60, 0xaf,
    0x96, 0x61, 0x24, 0x08, 0xd6, 0x90, 0x74, 0xe8, 0x73, 0x89, 0xa2, 0x15, 0xf5, 0x75, 0x95, 0xb9,
];

/// Sample journal payload for negative / digest sensitivity tests.
const TEST_JOURNAL: [u8; 4] = [0x01, 0x00, 0x00, 0x78];

/// Helper to setup test environment and client.
fn setup_test() -> (Env, RiscZeroGroth16VerifierClient<'static>) {
    let env = Env::default();
    let contract_id = env.register(RiscZeroGroth16Verifier, ());
    let client = RiscZeroGroth16VerifierClient::new(&env, &contract_id);
    (env, client)
}

/// Prints full Protocol 30 host budget in a formatted way.
fn print_budget(env: &Env, label: &str) {
    let budget = env.cost_estimate().budget();

    println!("\n========== BENCHMARK: {} ==========", label);
    budget.print();
    println!("==========================================\n");
}

#[test]
fn test_selector_and_version_derived_for_risc0_3_2_0() {
    let (env, client) = setup_test();

    assert_eq!(client.version(), String::from_str(&env, "3.2.0"));
    assert_eq!(
        client.selector(),
        BytesN::from_array(&env, &EXPECTED_V3_2_0_SELECTOR)
    );
}

#[test]
fn test_rejects_vulnerable_v3_0_0_selector() {
    let (env, client) = setup_test();
    let seal = Bytes::from_slice(&env, &VULNERABLE_V3_0_0_SEAL);
    let image_id = BytesN::from_array(&env, &TEST_IMAGE_ID);
    let journal_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &TEST_JOURNAL))
        .into();

    let res = client.try_verify(&seal, &image_id, &journal_digest);
    assert_eq!(res, Err(Ok(VerifierError::InvalidSelector)));

    let claim = ReceiptClaim::new(&env, image_id, journal_digest);
    let receipt = Receipt {
        seal,
        claim_digest: claim.digest(&env),
    };
    let integrity_res = client.try_verify_integrity(&receipt);
    assert_eq!(integrity_res, Err(Ok(VerifierError::InvalidSelector)));
}

#[test]
fn test_rejects_vulnerable_v3_1_0_selectors() {
    let (env, client) = setup_test();
    let image_id = BytesN::from_array(&env, &TEST_IMAGE_ID);
    let journal_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &TEST_JOURNAL))
        .into();

    for bad_selector in VULNERABLE_V3_1_0_SELECTORS {
        let mut seal_bytes = VULNERABLE_V3_0_0_SEAL;
        seal_bytes[0..4].copy_from_slice(&bad_selector);
        let seal = Bytes::from_slice(&env, &seal_bytes);

        let res = client.try_verify(&seal, &image_id, &journal_digest);
        assert_eq!(res, Err(Ok(VerifierError::InvalidSelector)));
    }
}

#[test]
fn test_rejects_malformed_seal_lengths() {
    let (env, client) = setup_test();
    let image_id = BytesN::from_array(&env, &TEST_IMAGE_ID);
    let journal_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &TEST_JOURNAL))
        .into();

    let empty = Bytes::new(&env);
    assert_eq!(
        client.try_verify(&empty, &image_id, &journal_digest),
        Err(Ok(VerifierError::MalformedSeal))
    );

    let short = Bytes::from_slice(&env, &EXPECTED_V3_2_0_SELECTOR);
    assert_eq!(
        client.try_verify(&short, &image_id, &journal_digest),
        Err(Ok(VerifierError::MalformedSeal))
    );

    let mut oversized = [0u8; 261];
    oversized[0..4].copy_from_slice(&EXPECTED_V3_2_0_SELECTOR);
    let oversized_seal = Bytes::from_slice(&env, &oversized);
    assert_eq!(
        client.try_verify(&oversized_seal, &image_id, &journal_digest),
        Err(Ok(VerifierError::MalformedSeal))
    );
}

#[test]
fn test_rejects_invalid_v3_2_0_proof_and_tampered_journal() {
    let (env, client) = setup_test();

    // Construct a 260-byte seal with the valid 3.2.0 selector (0x2f34b762)
    // and valid on-curve BN254 points (taken from the legacy proof payload),
    // which must fail the 3.2.0 Groth16 pairing check with InvalidProof.
    let mut forged_seal_bytes = VULNERABLE_V3_0_0_SEAL;
    forged_seal_bytes[0..4].copy_from_slice(&EXPECTED_V3_2_0_SELECTOR);
    let forged_seal = Bytes::from_slice(&env, &forged_seal_bytes);

    let image_id = BytesN::from_array(&env, &TEST_IMAGE_ID);
    let journal_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &TEST_JOURNAL))
        .into();

    let res = client.try_verify(&forged_seal, &image_id, &journal_digest);
    assert_eq!(res, Err(Ok(VerifierError::InvalidProof)));

    // Also measure Protocol 30 BN254 pairing check resource usage on this full pairing evaluation.
    print_budget(&env, "verify() [3.2.0 full BN254 pairing check -> InvalidProof]");

    // Tampered journal digest must also fail with InvalidProof.
    let tampered_journal = [0x02, 0x00, 0x00, 0x78];
    let tampered_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &tampered_journal))
        .into();
    let res_tampered = client.try_verify(&forged_seal, &image_id, &tampered_digest);
    assert_eq!(res_tampered, Err(Ok(VerifierError::InvalidProof)));
}

#[test]
fn test_receipt_claim_digest_sensitivity_and_benchmark() {
    let (env, _client) = setup_test();
    let image_id = BytesN::from_array(&env, &TEST_IMAGE_ID);
    let journal_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &TEST_JOURNAL))
        .into();

    let claim1 = ReceiptClaim::new(&env, image_id.clone(), journal_digest.clone());
    let digest1 = claim1.digest(&env);
    print_budget(&env, "ReceiptClaim::digest()");

    // Modifying journal digest must change claim digest
    let mut altered_journal = journal_digest.to_array();
    altered_journal[0] ^= 0x01;
    let claim2 = ReceiptClaim::new(
        &env,
        image_id,
        BytesN::from_array(&env, &altered_journal),
    );
    assert_ne!(digest1, claim2.digest(&env));

    // Modifying image_id must change claim digest
    let mut altered_image_id = TEST_IMAGE_ID;
    altered_image_id[0] ^= 0x01;
    let claim3 = ReceiptClaim::new(
        &env,
        BytesN::from_array(&env, &altered_image_id),
        journal_digest,
    );
    assert_ne!(digest1, claim3.digest(&env));
}

#[test]
fn test_verify_real_risc0_3_2_0_groth16_receipt() {
    let (env, client) = setup_test();

    // Genuine RISC Zero 3.2.0 (trusted setup 2026-12-01.1, selector 0x2f34b762)
    // Groth16 proof generated for prover/fixtures/sample_pm25_incident.json
    // in GitHub Actions run 51934505275 (no dev mode, no mock proofs).
    let seal_vec = hex::decode(
        "2f34b7620477171e6b1c27ed343fd1faf17fa061c23a86780e28f656eec0e050dbdb99d0086dca8f83d7cc01a47ef47c30acc0ed926808d24956cd6f056d7dc223b25c2304d27ac07c8a6ea66347235bcaaba20247234acf7730c9c05efaef4048c8a2ef16aabe0e496d660c27b3a9df738d5e3290c100dc4342eb1bdba413749c9e15a629ead65c4241e4fca6b4fb116fa7fe60a8ca2403f7e0f067ebe5faede287882829532685828263a652aaa60ff5a4e921e8ab4e54b2d023beb28b99ae2a9d1ac7146af16c64f782f6373301e891222d0ee61de406ab0b7474a67c2b00f84588792b5d01dc57763dce9bdb260406eaab998ce51769de2dc8a45f9cd7d9407bca55",
    )
    .expect("valid 260-byte seal hex");
    let image_id_arr: [u8; 32] =
        hex::decode("a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d")
            .expect("valid image_id hex")
            .try_into()
            .expect("32-byte image_id");
    let journal_vec = hex::decode(
        "41544a524e4c56310001dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a7686dea5a9383960bf10d172573f37e12b4c4d45b6b90edefcd8630eba18835625000000010000000600000d000000140000000005000000030000000000000000694bb9a000000000694bbf7c0201000000",
    )
    .expect("valid 123-byte ATJRNLV1 journal hex");

    let seal = Bytes::from_slice(&env, &seal_vec);
    let image_id = BytesN::from_array(&env, &image_id_arr);
    let journal_digest: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &journal_vec))
        .into();
    assert_eq!(
        hex::encode(journal_digest.to_array()),
        "9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210"
    );

    // 1. Positive case: genuine RISC Zero 3.2.0 Groth16 proof must succeed.
    assert_eq!(client.try_verify(&seal, &image_id, &journal_digest), Ok(Ok(())));
    print_budget(&env, "verify() [GENUINE RISC Zero 3.2.0 Groth16 -> Ok(())]");

    // 2. Negative case: tampered journal digest must fail with InvalidProof.
    let mut bad_journal = journal_digest.to_array();
    bad_journal[0] ^= 0x01;
    assert_eq!(
        client.try_verify(&seal, &image_id, &BytesN::from_array(&env, &bad_journal)),
        Err(Ok(VerifierError::InvalidProof))
    );

    // 3. Negative case: tampered image_id must fail with InvalidProof.
    let mut bad_image = image_id_arr;
    bad_image[0] ^= 0x01;
    assert_eq!(
        client.try_verify(&seal, &BytesN::from_array(&env, &bad_image), &journal_digest),
        Err(Ok(VerifierError::InvalidProof))
    );

    // 4. Negative case: obsolete vulnerable selector 0x73c457ba must fail with InvalidSelector.
    let mut old_sel = seal_vec.clone();
    old_sel[0..4].copy_from_slice(&VULNERABLE_V3_0_0_SELECTOR);
    assert_eq!(
        client.try_verify(&Bytes::from_slice(&env, &old_sel), &image_id, &journal_digest),
        Err(Ok(VerifierError::InvalidSelector))
    );
}
