export interface Pm25Reading {
  sensor_id: string;
  timestamp_sec: number;
  lat_e6: number;
  lon_e6: number;
  pm25_ug_m3_x100: number;
}

export interface ThresholdPolicy {
  policy_id: string;
  policy_version: number;
  advisory_x100: number;
  warning_x100: number;
  critical_x100: number;
  min_exceedance_count: number;
}

export interface EvaluationInput {
  dataset: {
    dataset_id: string;
    region_code: string;
    readings: Pm25Reading[];
  };
  policy: ThresholdPolicy;
}

export interface DemoPreset {
  id: string;
  label: string;
  description: string;
  expectedOutcome: string;
  input: EvaluationInput;
}

export interface HealthResponse {
  service: string;
  status: string;
  cryptographic_baseline: {
    risc0_version: string;
    trusted_setup: string;
    selector_hex: string;
    dev_mode_prohibited: boolean;
    local_groth16_proving_available: boolean;
    proving_status_note: string;
  };
  runtime_security?: {
    mainnet_disabled: boolean;
    signing_configured: boolean;
    write_auth_required: boolean;
    storage: {
      mode: string;
      isEphemeralFilesystem: boolean;
      postgresSchemaPath: string;
      note: string;
    };
  };
  contracts: {
    network: 'testnet';
    rpcUrl: string;
    explorerBaseUrl: string;
    deployerPublicAddress: string;
    risc0Version: string;
    risc0TrustedSetup: string;
    risc0SelectorHex: string;
    timelockId: string;
    routerId: string;
    groth16VerifierId: string;
    emergencyStopId: string;
    incidentRegistryId: string;
  };
  testnet_rpc: {
    healthy: boolean;
    latestLedger: number | null;
    protocolVersion: number | null;
    rpcUrl: string;
    error?: string;
  };
}

export interface VerifierStatusResponse {
  contracts: HealthResponse['contracts'];
  testnet_rpc: HealthResponse['testnet_rpc'];
  live_on_chain: {
    selectorHex: string | null;
    version: string | null;
    routerTargetForSelector: string | null;
    registryIncidentCount: number | null;
    checkedAt: string;
    error?: string;
  };
}

export interface EvalSuccessResponse {
  ok: true;
  mode: string;
  cryptographically_proven: false;
  incident_id_hex: string;
  dataset_commitment_hex: string;
  policy_commitment_hex: string;
  canonical_journal_hex: string;
  canonical_journal_len: number;
  journal_digest_hex: string;
  journal: {
    schema_version: number;
    policy_version: number;
    reading_count: number;
    mean_pm25_x100: number;
    max_pm25_x100: number;
    advisory_exceedances: number;
    warning_exceedances: number;
    critical_exceedances: number;
    window_start_sec: number;
    window_end_sec: number;
    severity: 'Normal' | 'Advisory' | 'Warning' | 'Critical';
    incident_triggered: boolean;
  };
}

export interface EvalErrorResponse {
  ok: false;
  error_code: string;
  message: string;
}

export interface ComparePoliciesResponse {
  ok: true;
  resultA: EvalSuccessResponse;
  resultB: EvalSuccessResponse;
  comparison: {
    dataset_commitment_identical: boolean;
    policy_commitment_changed: boolean;
    journal_digest_changed: boolean;
    severity_changed: boolean;
    severity_transition: string;
  };
}

export interface VerifiedProofEvidence {
  provenance: {
    github_actions_run_id: number;
    github_actions_run_url: string;
    fixture: string;
    dev_mode: boolean;
    mock_proof: boolean;
    stellar_testnet_router_verify_tx: string;
    stellar_testnet_allowlist_tx: string;
    stellar_testnet_attach_verified_proof_tx: string;
    incident_id_hex: string;
  };
  risc0_version: string;
  trusted_setup: string;
  selector_hex: string;
  image_id_hex: string;
  journal_hex: string;
  journal_digest_hex: string;
  seal_hex: string;
}

export interface StoredIncident {
  incident_id_hex: string;
  dataset_id: string;
  region_code: string;
  policy_id: string;
  policy_version: number;
  dataset_commitment_hex: string;
  policy_commitment_hex: string;
  journal_digest_hex: string;
  canonical_journal_hex: string;
  reading_count: number;
  mean_pm25_x100: number;
  max_pm25_x100: number;
  advisory_exceedances: number;
  warning_exceedances: number;
  critical_exceedances: number;
  window_start_sec: number;
  window_end_sec: number;
  severity: 'Normal' | 'Advisory' | 'Warning' | 'Critical';
  incident_triggered: boolean;
  proof_status: 'LOCAL_ONLY' | 'AWAITING_GROTH16_PROOF' | 'VERIFIED_GROTH16';
  stellar_network: 'testnet';
  registry_contract_id: string | null;
  anchor_tx_hash: string | null;
  anchor_explorer_url: string | null;
  verify_tx_hash: string | null;
  verify_explorer_url: string | null;
  verified_image_id_hex: string | null;
  verified_selector_hex: string | null;
  raw_input: EvaluationInput | null;
  created_at: string;
  updated_at: string;
}

export interface ProofVerificationLogEntry {
  id: string;
  incident_id_hex: string | null;
  target: 'router' | 'verifier' | 'registry';
  target_contract_id: string;
  selector_hex: string;
  image_id_hex: string;
  journal_digest_hex: string;
  accepted: boolean;
  simulated_only: boolean;
  tx_hash: string | null;
  explorer_url: string | null;
  soroban_error: string | null;
  raw_output: string;
  executed_at: string;
}

export function fmtPm25(x100: number): string {
  return `${(x100 / 100).toFixed(2)} ug/m3`;
}

export function shortHex(hex: string | null | undefined, n = 8): string {
  if (!hex) return '—';
  if (hex.length <= n * 2 + 3) return hex;
  return `${hex.slice(0, n)}...${hex.slice(-n)}`;
}

export function fmtUtc(sec: number): string {
  return new Date(sec * 1000).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

export const api = {
  async getHealth(): Promise<HealthResponse> {
    const r = await fetch('/api/health');
    if (!r.ok) throw new Error(`Health check failed (${r.status})`);
    return r.json();
  },
  async getVerifierStatus(): Promise<VerifierStatusResponse> {
    const r = await fetch('/api/verifier-status');
    if (!r.ok) throw new Error(`Verifier query failed (${r.status})`);
    return r.json();
  },
  async getPresets(): Promise<{
    policies: { v1: ThresholdPolicy; v2: ThresholdPolicy };
    presets: DemoPreset[];
  }> {
    const r = await fetch('/api/presets');
    if (!r.ok) throw new Error(`Presets fetch failed (${r.status})`);
    return r.json();
  },
  async getVerifiedProofEvidence(): Promise<VerifiedProofEvidence> {
    const r = await fetch('/api/evidence/verified-proof');
    if (!r.ok) throw new Error(`Verified proof evidence unavailable (${r.status})`);
    return r.json();
  },
  async evaluate(input: EvaluationInput): Promise<EvalSuccessResponse | EvalErrorResponse> {
    const r = await fetch('/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return r.json();
  },
  async comparePolicies(payload: {
    dataset: EvaluationInput['dataset'];
    policyA: ThresholdPolicy;
    policyB: ThresholdPolicy;
  }): Promise<ComparePoliciesResponse | { ok: false; message: string }> {
    const r = await fetch('/api/compare-policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return r.json();
  },
  async listIncidents(sync = false): Promise<{
    incidents: StoredIncident[];
    verification_logs: ProofVerificationLogEntry[];
  }> {
    const r = await fetch(`/api/incidents${sync ? '?sync=true' : ''}`);
    if (!r.ok) throw new Error(`Incidents fetch failed (${r.status})`);
    return r.json();
  },
  async getIncidentOnChain(id: string): Promise<{ incident: StoredIncident | null; on_chain: unknown }> {
    const r = await fetch(`/api/incidents/${id}?refresh=true`);
    if (!r.ok) throw new Error(`Incident lookup failed (${r.status})`);
    return r.json();
  },
  async createIncident(input: EvaluationInput, anchorOnTestnet: boolean, writeToken?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (writeToken) headers['X-Airtrace-Write-Token'] = writeToken;
    const r = await fetch('/api/incidents', {
      method: 'POST',
      headers,
      body: JSON.stringify({ input, anchorOnTestnet }),
    });
    const body = await r.json();
    return { status: r.status, body };
  },
  async verifyProof(payload: {
    target: 'router' | 'verifier' | 'registry';
    seal_hex: string;
    image_id_hex: string;
    journal_digest_hex: string;
    incident_id_hex?: string;
    sendTransaction: boolean;
    writeToken?: string;
  }) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (payload.writeToken) headers['X-Airtrace-Write-Token'] = payload.writeToken;
    const { writeToken: _omit, ...rest } = payload;
    const r = await fetch('/api/verify-proof', {
      method: 'POST',
      headers,
      body: JSON.stringify(rest),
    });
    const body = await r.json();
    return { status: r.status, body };
  },
};
