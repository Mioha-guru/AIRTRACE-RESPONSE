import fs from 'fs';
import path from 'path';
import { CONFIG } from './config';
import { EvalSuccessResult } from './evaluator';
import { EvaluationInput } from './presets';

export type StoredProofStatus =
  | 'LOCAL_ONLY'
  | 'AWAITING_GROTH16_PROOF'
  | 'VERIFIED_GROTH16';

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
  proof_status: StoredProofStatus;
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

interface StoreFile {
  schema_version: 1;
  incidents: StoredIncident[];
  verification_logs: ProofVerificationLogEntry[];
}

export class IncidentStore {
  private readonly filePath: string;

  constructor(filePath: string = CONFIG.storePath) {
    this.filePath = filePath;
  }

  private readStore(): StoreFile {
    if (!fs.existsSync(this.filePath)) {
      return { schema_version: 1, incidents: [], verification_logs: [] };
    }
    const raw = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(raw) as StoreFile;
  }

  private writeStore(data: StoreFile): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  listIncidents(): StoredIncident[] {
    return this.readStore().incidents.sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
  }

  getIncident(incidentIdHex: string): StoredIncident | undefined {
    return this.readStore().incidents.find(
      (item) => item.incident_id_hex.toLowerCase() === incidentIdHex.toLowerCase()
    );
  }

  upsertIncident(
    input: EvaluationInput,
    evalRes: EvalSuccessResult,
    onChain: {
      proof_status: StoredProofStatus;
      registry_contract_id: string | null;
      anchor_tx_hash: string | null;
      anchor_explorer_url: string | null;
    }
  ): StoredIncident {
    const data = this.readStore();
    const now = new Date().toISOString();
    const existingIdx = data.incidents.findIndex(
      (i) => i.incident_id_hex === evalRes.incident_id_hex
    );

    const record: StoredIncident = {
      incident_id_hex: evalRes.incident_id_hex,
      dataset_id: input.dataset.dataset_id,
      region_code: input.dataset.region_code,
      policy_id: input.policy.policy_id,
      policy_version: evalRes.journal.policy_version,
      dataset_commitment_hex: evalRes.dataset_commitment_hex,
      policy_commitment_hex: evalRes.policy_commitment_hex,
      journal_digest_hex: evalRes.journal_digest_hex,
      canonical_journal_hex: evalRes.canonical_journal_hex,
      reading_count: evalRes.journal.reading_count,
      mean_pm25_x100: evalRes.journal.mean_pm25_x100,
      max_pm25_x100: evalRes.journal.max_pm25_x100,
      advisory_exceedances: evalRes.journal.advisory_exceedances,
      warning_exceedances: evalRes.journal.warning_exceedances,
      critical_exceedances: evalRes.journal.critical_exceedances,
      window_start_sec: evalRes.journal.window_start_sec,
      window_end_sec: evalRes.journal.window_end_sec,
      severity: evalRes.journal.severity,
      incident_triggered: evalRes.journal.incident_triggered,
      proof_status: onChain.proof_status,
      stellar_network: 'testnet',
      registry_contract_id: onChain.registry_contract_id,
      anchor_tx_hash: onChain.anchor_tx_hash,
      anchor_explorer_url: onChain.anchor_explorer_url,
      verify_tx_hash: existingIdx >= 0 ? data.incidents[existingIdx].verify_tx_hash : null,
      verify_explorer_url: existingIdx >= 0 ? data.incidents[existingIdx].verify_explorer_url : null,
      verified_image_id_hex:
        existingIdx >= 0 ? data.incidents[existingIdx].verified_image_id_hex : null,
      verified_selector_hex:
        existingIdx >= 0 ? data.incidents[existingIdx].verified_selector_hex : null,
      raw_input: input,
      created_at: existingIdx >= 0 ? data.incidents[existingIdx].created_at : now,
      updated_at: now,
    };

    if (existingIdx >= 0) {
      data.incidents[existingIdx] = record;
    } else {
      data.incidents.unshift(record);
    }

    this.writeStore(data);
    return record;
  }

  markIncidentVerified(
    incidentIdHex: string,
    info: { txHash: string | null; explorerUrl: string | null; imageIdHex: string; selectorHex: string }
  ): StoredIncident | undefined {
    const data = this.readStore();
    const target = data.incidents.find(
      (i) => i.incident_id_hex.toLowerCase() === incidentIdHex.toLowerCase()
    );
    if (!target) return undefined;
    target.proof_status = 'VERIFIED_GROTH16';
    target.verify_tx_hash = info.txHash;
    target.verify_explorer_url = info.explorerUrl;
    target.verified_image_id_hex = info.imageIdHex;
    target.verified_selector_hex = info.selectorHex;
    target.updated_at = new Date().toISOString();
    this.writeStore(data);
    return target;
  }

  addVerificationLog(entry: Omit<ProofVerificationLogEntry, 'id' | 'executed_at'>): ProofVerificationLogEntry {
    const data = this.readStore();
    const full: ProofVerificationLogEntry = {
      ...entry,
      id: `vlog_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
      executed_at: new Date().toISOString(),
    };
    data.verification_logs.unshift(full);
    if (data.verification_logs.length > 100) {
      data.verification_logs = data.verification_logs.slice(0, 100);
    }
    this.writeStore(data);
    return full;
  }

  listVerificationLogs(): ProofVerificationLogEntry[] {
    return this.readStore().verification_logs;
  }
}
