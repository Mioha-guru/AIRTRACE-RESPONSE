-- AIRTRACE RESPONSE — PostgreSQL Reference Schema
-- Used for production PostgreSQL deployments; local zero-dependency dev runs
-- mirror this exact relational model in backend/data/store.json.

CREATE TABLE IF NOT EXISTS incidents (
    incident_id_hex        CHAR(64) PRIMARY KEY,
    dataset_id             VARCHAR(64) NOT NULL,
    region_code            VARCHAR(32) NOT NULL,
    policy_id              VARCHAR(64) NOT NULL,
    policy_version         INTEGER NOT NULL CHECK (policy_version >= 1),
    dataset_commitment_hex CHAR(64) NOT NULL,
    policy_commitment_hex  CHAR(64) NOT NULL,
    journal_digest_hex     CHAR(64) NOT NULL,
    canonical_journal_hex  CHAR(246) NOT NULL,
    reading_count          INTEGER NOT NULL CHECK (reading_count >= 1),
    mean_pm25_x100         INTEGER NOT NULL CHECK (mean_pm25_x100 >= 0),
    max_pm25_x100          INTEGER NOT NULL CHECK (max_pm25_x100 >= 0),
    advisory_exceedances   INTEGER NOT NULL,
    warning_exceedances    INTEGER NOT NULL,
    critical_exceedances   INTEGER NOT NULL,
    window_start_sec       BIGINT NOT NULL,
    window_end_sec         BIGINT NOT NULL,
    severity               VARCHAR(16) NOT NULL CHECK (severity IN ('Normal', 'Advisory', 'Warning', 'Critical')),
    incident_triggered     BOOLEAN NOT NULL,
    proof_status           VARCHAR(32) NOT NULL CHECK (proof_status IN ('LOCAL_ONLY', 'AWAITING_GROTH16_PROOF', 'VERIFIED_GROTH16')),
    stellar_network        VARCHAR(16) NOT NULL DEFAULT 'testnet',
    registry_contract_id   CHAR(56),
    anchor_tx_hash         CHAR(64),
    verify_tx_hash         CHAR(64),
    verified_image_id_hex  CHAR(64),
    verified_selector_hex  CHAR(8),
    raw_input_json         JSONB NOT NULL,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incidents_created_at ON incidents (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents (severity);
CREATE INDEX IF NOT EXISTS idx_incidents_proof_status ON incidents (proof_status);

CREATE TABLE IF NOT EXISTS proof_verification_logs (
    id                     BIGSERIAL PRIMARY KEY,
    incident_id_hex        CHAR(64) REFERENCES incidents(incident_id_hex) ON DELETE SET NULL,
    target_contract        VARCHAR(32) NOT NULL,
    target_contract_id     CHAR(56) NOT NULL,
    selector_hex           CHAR(8) NOT NULL,
    image_id_hex           CHAR(64) NOT NULL,
    journal_digest_hex     CHAR(64) NOT NULL,
    accepted               BOOLEAN NOT NULL,
    tx_hash                CHAR(64),
    soroban_error_code     VARCHAR(64),
    raw_output             TEXT NOT NULL,
    executed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
