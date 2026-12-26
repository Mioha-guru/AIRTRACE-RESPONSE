import { execFile } from 'child_process';
import { CONFIG } from './config';
import { DEMO_PRESETS } from './presets';
import { StoredIncident } from './store';

interface RpcResponse<T> {
  result?: T;
  error?: { code: number; message: string };
}

export interface TestnetLedgerStatus {
  healthy: boolean;
  latestLedger: number | null;
  protocolVersion: number | null;
  rpcUrl: string;
  error?: string;
}

export interface LiveVerifierStatus {
  selectorHex: string | null;
  version: string | null;
  routerTargetForSelector: string | null;
  registryIncidentCount: number | null;
  checkedAt: string;
  error?: string;
}

export interface StellarExecResult {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  txHash: string | null;
  explorerUrl: string | null;
  sorobanError: string | null;
}

export interface OnChainIncidentRecord {
  incident_id: string;
  submitter: string;
  recorded_ledger: number;
  recorded_at_sec: number;
  journal_digest: string;
  dataset_commitment: string;
  policy_commitment: string;
  policy_version: number;
  reading_count: number;
  mean_pm25_x100: number;
  max_pm25_x100: number;
  advisory_exceedances: number;
  warning_exceedances: number;
  critical_exceedances: number;
  window_start_sec: number;
  window_end_sec: number;
  severity: number;
  incident_triggered: boolean;
  proof_status: number;
  verified_image_id: string | null;
  verified_selector: string | null;
}

function redactSecrets(text: string): string {
  let out = text;
  if (CONFIG.security.stellarSecretKey) {
    out = out.split(CONFIG.security.stellarSecretKey).join('[REDACTED_SECRET]');
  }
  return out.replace(/\bS[A-Z2-7]{55}\b/g, '[REDACTED_STELLAR_SEED]');
}

function parseTxHash(combined: string): string | null {
  const m = combined.match(/Signing transaction:\s*([0-9a-f]{64})/i);
  if (m) return m[1];
  const m2 = combined.match(/explorer\/testnet\/tx\/([0-9a-f]{64})/i);
  return m2 ? m2[1] : null;
}

function parseSorobanError(combined: string): string | null {
  const hostMatch = combined.match(/HostError:\s*Error\(([^)]+)\)/);
  if (hostMatch) {
    const code = `Error(${hostMatch[1]})`;
    const known: Record<string, string> = {
      'Error(Contract, #0)': 'Error(Contract, #0) — VerifierError::InvalidProof',
      'Error(Contract, #1)': 'Error(Contract, #1) — VerifierError::MalformedSeal',
      'Error(Contract, #3)': 'Error(Contract, #3) — VerifierError::InvalidSelector (obsolete/mismatched selector rejected)',
      'Error(Contract, #7)': 'Error(Contract, #7) — VerifierError::SelectorUnknown (selector not registered on Router)',
      'Error(Contract, #100)': 'Error(Contract, #100) — RegistryError::IncidentAlreadyExists (replay blocked)',
      'Error(Contract, #101)': 'Error(Contract, #101) — RegistryError::IncidentNotFound',
      'Error(Contract, #102)': 'Error(Contract, #102) — RegistryError::AlreadyVerified',
      'Error(Contract, #103)': 'Error(Contract, #103) — RegistryError::ImageIdNotAllowed',
      'Error(Contract, #104)': 'Error(Contract, #104) — RegistryError::InvalidJournalFormat',
      'Error(Contract, #105)': 'Error(Contract, #105) — RegistryError::MalformedSeal',
      'Error(Contract, #106)': 'Error(Contract, #106) — RegistryError::ProofVerificationFailed',
      'Error(Contract, #107)': 'Error(Contract, #107) — RegistryError::JournalDigestAlreadyVerified',
    };
    return known[code] ?? code;
  }
  const errLine = combined
    .split(/\r?\n/)
    .find((line) => line.includes('❌ error:') || line.startsWith('error:'));
  return errLine ? redactSecrets(errLine.trim()) : null;
}

function isTransientNetworkError(combined: string): boolean {
  return /client error|timed out|timeout|SendRequest|Connect|502|503|504/i.test(combined);
}

/**
 * Builds safe Stellar CLI invocation args and environment.
 * - Read-only (`--send=no`) uses only the public Testnet G... address (zero secret keys).
 * - Signed writes (`requiresSigning = true`) pass `STELLAR_SECRET_KEY` strictly via
 *   process env (`STELLAR_ACCOUNT`), never on CLI argv and never written to disk.
 */
function buildStellarAuth(requiresSigning: boolean): {
  sourceArgs: string[];
  extraEnv: NodeJS.ProcessEnv;
} | { error: string } {
  if (!requiresSigning) {
    return {
      sourceArgs: ['--source-account', CONFIG.stellar.deployerPublicAddress],
      extraEnv: {},
    };
  }

  if (CONFIG.security.stellarSecretKey) {
    return {
      sourceArgs: [],
      extraEnv: { STELLAR_ACCOUNT: CONFIG.security.stellarSecretKey },
    };
  }

  if (!CONFIG.security.isProduction) {
    return {
      sourceArgs: ['--source-account', CONFIG.stellar.stellarIdentity],
      extraEnv: {},
    };
  }

  return {
    error:
      'READ_ONLY_MODE: No Testnet signing key (STELLAR_SECRET_KEY) is configured on this public deployment. Deterministic evaluation, live Testnet reads, and proof/selector simulations remain fully enabled.',
  };
}

export async function runStellarCli(
  args: string[],
  options: { maxAttempts?: number; extraEnv?: NodeJS.ProcessEnv } = {}
): Promise<StellarExecResult> {
  const maxAttempts = options.maxAttempts ?? 3;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    STELLAR_NETWORK: 'testnet',
    STELLAR_RPC_URL: CONFIG.stellar.rpcUrl,
    STELLAR_NETWORK_PASSPHRASE: 'Test SDF Network ; September 2015',
    ...options.extraEnv,
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await new Promise<StellarExecResult>((resolve) => {
      execFile(
        CONFIG.stellarBinPath,
        args,
        { timeout: 60_000, maxBuffer: 4 * 1024 * 1024, env },
        (error, stdout, stderr) => {
          const safeOut = redactSecrets(stdout);
          const safeErr = redactSecrets(stderr);
          const combined = `${safeOut}\n${safeErr}`;
          const txHash = parseTxHash(combined);
          const exitCode = error && typeof error.code === 'number' ? error.code : error ? 1 : 0;
          resolve({
            ok: exitCode === 0,
            exitCode,
            stdout: safeOut.trim(),
            stderr: safeErr.trim(),
            txHash,
            explorerUrl: txHash ? `${CONFIG.stellar.explorerBaseUrl}/tx/${txHash}` : null,
            sorobanError: exitCode === 0 ? null : parseSorobanError(combined),
          });
        }
      );
    });

    if (res.ok) return res;
    if (attempt < maxAttempts && isTransientNetworkError(`${res.stdout}\n${res.stderr}`)) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    return res;
  }

  return {
    ok: false,
    exitCode: 1,
    stdout: '',
    stderr: 'Exhausted Stellar CLI retry attempts',
    txHash: null,
    explorerUrl: null,
    sorobanError: 'RPC transient failure',
  };
}

export async function fetchTestnetLedgerStatus(): Promise<TestnetLedgerStatus> {
  try {
    const [healthResp, ledgerResp] = await Promise.all([
      fetch(CONFIG.stellar.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getHealth' }),
        signal: AbortSignal.timeout(10_000),
      }),
      fetch(CONFIG.stellar.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'getLatestLedger' }),
        signal: AbortSignal.timeout(10_000),
      }),
    ]);

    const health = (await healthResp.json()) as RpcResponse<{ status: string }>;
    const ledger = (await ledgerResp.json()) as RpcResponse<{
      sequence: number;
      protocolVersion: number;
    }>;

    return {
      healthy: health.result?.status === 'healthy',
      latestLedger: ledger.result?.sequence ?? null,
      protocolVersion: ledger.result?.protocolVersion ?? null,
      rpcUrl: CONFIG.stellar.rpcUrl,
    };
  } catch (err) {
    return {
      healthy: false,
      latestLedger: null,
      protocolVersion: null,
      rpcUrl: CONFIG.stellar.rpcUrl,
      error: String(err),
    };
  }
}

function unquoteJsonLine(stdout: string): string | null {
  const lastLine = stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .pop();
  if (!lastLine) return null;
  try {
    const parsed = JSON.parse(lastLine);
    return typeof parsed === 'string' || typeof parsed === 'number'
      ? String(parsed)
      : lastLine;
  } catch {
    return lastLine.replace(/^"|"$/g, '');
  }
}

export async function queryLiveVerifierStatus(): Promise<LiveVerifierStatus> {
  const base = [
    'contract',
    'invoke',
    '--send=no',
    '--network',
    'testnet',
    '--source-account',
    CONFIG.stellar.deployerPublicAddress,
  ];

  const [selRes, verRes, routeRes, countRes] = await Promise.all([
    runStellarCli([...base, '--id', CONFIG.stellar.groth16VerifierId, '--', 'selector'], { maxAttempts: 2 }),
    runStellarCli([...base, '--id', CONFIG.stellar.groth16VerifierId, '--', 'version'], { maxAttempts: 2 }),
    runStellarCli(
      [
        ...base,
        '--id',
        CONFIG.stellar.routerId,
        '--',
        'get_verifier_by_selector',
        '--selector',
        CONFIG.stellar.risc0SelectorHex,
      ],
      { maxAttempts: 2 }
    ),
    runStellarCli([...base, '--id', CONFIG.stellar.incidentRegistryId, '--', 'incident_count'], { maxAttempts: 2 }),
  ]);

  const countRaw = countRes.ok ? unquoteJsonLine(countRes.stdout) : null;
  return {
    selectorHex: selRes.ok ? unquoteJsonLine(selRes.stdout) : null,
    version: verRes.ok ? unquoteJsonLine(verRes.stdout) : null,
    routerTargetForSelector: routeRes.ok ? unquoteJsonLine(routeRes.stdout) : null,
    registryIncidentCount: countRaw !== null && !Number.isNaN(Number(countRaw)) ? Number(countRaw) : null,
    checkedAt: new Date().toISOString(),
    error: !selRes.ok ? selRes.sorobanError ?? selRes.stderr : undefined,
  };
}

export async function anchorIncidentOnTestnet(
  incidentIdHex: string,
  canonicalJournalHex: string
): Promise<StellarExecResult> {
  const auth = buildStellarAuth(true);
  if ('error' in auth) {
    return {
      ok: false,
      exitCode: 1,
      stdout: '',
      stderr: auth.error,
      txHash: null,
      explorerUrl: null,
      sorobanError: auth.error,
    };
  }

  return runStellarCli(
    [
      'contract',
      'invoke',
      '--network',
      'testnet',
      ...auth.sourceArgs,
      '--id',
      CONFIG.stellar.incidentRegistryId,
      '--',
      'anchor_unverified_commitment',
      '--submitter',
      CONFIG.stellar.deployerPublicAddress,
      '--incident_id',
      incidentIdHex,
      '--journal_bytes',
      canonicalJournalHex,
    ],
    { extraEnv: auth.extraEnv }
  );
}

export async function getOnChainIncident(incidentIdHex: string): Promise<OnChainIncidentRecord | null> {
  const res = await runStellarCli([
    'contract',
    'invoke',
    '--send=no',
    '--network',
    'testnet',
    '--source-account',
    CONFIG.stellar.deployerPublicAddress,
    '--id',
    CONFIG.stellar.incidentRegistryId,
    '--',
    'get_incident',
    '--incident_id',
    incidentIdHex,
  ]);
  if (!res.ok) return null;
  const lastLine = res.stdout.split(/\r?\n/).filter(Boolean).pop();
  if (!lastLine || lastLine === 'null') return null;
  try {
    return JSON.parse(lastLine) as OnChainIncidentRecord;
  } catch {
    return null;
  }
}

const SEVERITY_NAMES: Array<'Normal' | 'Advisory' | 'Warning' | 'Critical'> = [
  'Normal',
  'Advisory',
  'Warning',
  'Critical',
];

const KNOWN_COMMITTED_INCIDENT_ID =
  '02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561';

export async function listOnChainIncidents(): Promise<StoredIncident[]> {
  const idsRes = await runStellarCli(
    [
      'contract',
      'invoke',
      '--send=no',
      '--network',
      'testnet',
      '--source-account',
      CONFIG.stellar.deployerPublicAddress,
      '--id',
      CONFIG.stellar.incidentRegistryId,
      '--',
      'list_incident_ids',
    ],
    { maxAttempts: 2 }
  );
  if (!idsRes.ok) return [];
  const lastLine = idsRes.stdout.split(/\r?\n/).filter(Boolean).pop();
  if (!lastLine) return [];
  let ids: string[];
  try {
    ids = JSON.parse(lastLine) as string[];
  } catch {
    return [];
  }
  if (!Array.isArray(ids) || ids.length === 0) return [];

  const committedFixture = DEMO_PRESETS.find((p) => p.id === 'committed-warning-v1')?.input ?? null;
  const records = await Promise.all(ids.slice(-20).map((id) => getOnChainIncident(id)));
  return records
    .filter((r): r is OnChainIncidentRecord => r !== null)
    .map((r) => {
      const isCommittedDemo = r.incident_id.toLowerCase() === KNOWN_COMMITTED_INCIDENT_ID;
      return {
        incident_id_hex: r.incident_id,
        dataset_id: isCommittedDemo
          ? 'AIRTRACE-PM25-DEMO-2026-12-24'
          : `ONCHAIN-LEDGER-${r.recorded_ledger}`,
        region_code: isCommittedDemo ? 'US-CA-BAY' : 'STELLAR-TESTNET',
        policy_id: 'AIRTRACE-PM25-POLICY',
        policy_version: r.policy_version,
        dataset_commitment_hex: r.dataset_commitment,
        policy_commitment_hex: r.policy_commitment,
        journal_digest_hex: r.journal_digest,
        canonical_journal_hex: isCommittedDemo
          ? '41544a524e4c56310001dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a7686dea5a9383960bf10d172573f37e12b4c4d45b6b90edefcd8630eba18835625000000010000000600000d000000140000000005000000030000000000000000694bb9a000000000694bbf7c0201000000'
          : '',
        reading_count: r.reading_count,
        mean_pm25_x100: r.mean_pm25_x100,
        max_pm25_x100: r.max_pm25_x100,
        advisory_exceedances: r.advisory_exceedances,
        warning_exceedances: r.warning_exceedances,
        critical_exceedances: r.critical_exceedances,
        window_start_sec: r.window_start_sec,
        window_end_sec: r.window_end_sec,
        severity: SEVERITY_NAMES[r.severity] ?? 'Normal',
        incident_triggered: r.incident_triggered,
        proof_status: r.proof_status === 1 ? 'VERIFIED_GROTH16' : 'AWAITING_GROTH16_PROOF',
        stellar_network: 'testnet',
        registry_contract_id: CONFIG.stellar.incidentRegistryId,
        anchor_tx_hash: isCommittedDemo
          ? '1bd1d0607230d186651743a0b38c184bcc81a649dad2d698710569268803072f'
          : null,
        anchor_explorer_url: isCommittedDemo
          ? `${CONFIG.stellar.explorerBaseUrl}/tx/1bd1d0607230d186651743a0b38c184bcc81a649dad2d698710569268803072f`
          : `${CONFIG.stellar.explorerBaseUrl}/contract/${CONFIG.stellar.incidentRegistryId}`,
        verify_tx_hash:
          isCommittedDemo && r.proof_status === 1
            ? 'd35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966'
            : null,
        verify_explorer_url:
          isCommittedDemo && r.proof_status === 1
            ? `${CONFIG.stellar.explorerBaseUrl}/tx/d35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966`
            : null,
        verified_image_id_hex: r.verified_image_id,
        verified_selector_hex: r.verified_selector,
        raw_input: isCommittedDemo ? committedFixture : null,
        created_at: new Date(r.recorded_at_sec * 1000).toISOString(),
        updated_at: new Date(r.recorded_at_sec * 1000).toISOString(),
      };
    });
}

export async function verifyProofOnTestnet(params: {
  target: 'router' | 'verifier' | 'registry';
  sealHex: string;
  imageIdHex: string;
  journalDigestHex: string;
  incidentIdHex?: string;
  sendTransaction: boolean;
}): Promise<{ contractId: string; result: StellarExecResult }> {
  const auth = buildStellarAuth(params.sendTransaction);
  const contractId =
    params.target === 'registry'
      ? CONFIG.stellar.incidentRegistryId
      : params.target === 'router'
        ? CONFIG.stellar.routerId
        : CONFIG.stellar.groth16VerifierId;

  if ('error' in auth) {
    return {
      contractId,
      result: {
        ok: false,
        exitCode: 1,
        stdout: '',
        stderr: auth.error,
        txHash: null,
        explorerUrl: null,
        sorobanError: auth.error,
      },
    };
  }

  const sendFlag = params.sendTransaction ? '--send=yes' : '--send=no';
  if (params.target === 'registry') {
    const result = await runStellarCli(
      [
        'contract',
        'invoke',
        sendFlag,
        '--network',
        'testnet',
        ...auth.sourceArgs,
        '--id',
        contractId,
        '--',
        'attach_verified_proof',
        '--incident_id',
        params.incidentIdHex ?? '',
        '--image_id',
        params.imageIdHex,
        '--seal',
        params.sealHex,
      ],
      { extraEnv: auth.extraEnv }
    );
    return { contractId, result };
  }

  const result = await runStellarCli(
    [
      'contract',
      'invoke',
      sendFlag,
      '--network',
      'testnet',
      ...auth.sourceArgs,
      '--id',
      contractId,
      '--',
      'verify',
      '--seal',
      params.sealHex,
      '--image_id',
      params.imageIdHex,
      '--journal',
      params.journalDigestHex,
    ],
    { extraEnv: auth.extraEnv }
  );
  return { contractId, result };
}
