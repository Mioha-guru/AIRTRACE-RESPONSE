import { spawn } from 'child_process';
import fs from 'fs';
import { CONFIG } from './config';
import { EvaluationInput } from './presets';

export interface IncidentJournalDto {
  schema_version: number;
  dataset_commitment: number[];
  policy_commitment: number[];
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
}

export interface EvalSuccessResult {
  ok: true;
  mode: 'DETERMINISTIC_RUST_CORE_UNPROVEN';
  cryptographically_proven: false;
  incident_id_hex: string;
  dataset_commitment_hex: string;
  policy_commitment_hex: string;
  canonical_journal_hex: string;
  canonical_journal_len: number;
  journal_digest_hex: string;
  journal: IncidentJournalDto;
}

export interface EvalErrorResult {
  ok: false;
  error_code: string;
  message: string;
}

export type EvalResult = EvalSuccessResult | EvalErrorResult;

export function runDeterministicRustEval(input: EvaluationInput): Promise<EvalResult> {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(CONFIG.evalBinaryPath)) {
      reject(
        new Error(
          `Native Rust evaluator binary not found at ${CONFIG.evalBinaryPath}. Build it with: cargo build --release -p airtrace-eval`
        )
      );
      return;
    }

    const child = spawn(CONFIG.evalBinaryPath, ['-'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => reject(err));
    child.on('close', () => {
      const trimmed = stdout.trim();
      if (!trimmed) {
        reject(new Error(`airtrace-eval produced no output. stderr: ${stderr}`));
        return;
      }
      try {
        const parsed = JSON.parse(trimmed) as EvalResult;
        resolve(parsed);
      } catch (err) {
        reject(new Error(`Failed to parse airtrace-eval JSON output: ${String(err)} | raw: ${trimmed}`));
      }
    });

    child.stdin.write(JSON.stringify(input));
    child.stdin.end();
  });
}
