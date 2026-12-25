import { execFile } from 'child_process';
import { CONFIG } from './config';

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
      'Error(Contract, #103)': 'Error(Contract, #103) — RegistryError::ImageIdNotAllowed',
      'Error(Contract, #104)': 'Error(Contract, #104) — RegistryError::InvalidJournalFormat',
      'Error(Contract, #105)': 'Error(Contract, #105) — RegistryError::MalformedSeal',
      'Error(Contract, #106)': 'Error(Contract, #106) — RegistryError::ProofVerificationFailed',
    };
    return known[code] ?? code;
  }
  const errLine = combined
    .split(/\r?\n/)
    .find((line) => line.includes('❌ error:') || line.startsWith('error:'));
  return errLine ? errLine.trim() : null;
}

function isTransientNetworkError(combined: string): boolean {
  return /client error|timed out|timeout|SendRequest|Connect|502|503|504/i.test(combined);
}

export async function runStellarCli(args: string[], maxAttempts = 3): Promise<StellarExecResult> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await new Promise<StellarExecResult>((resolve) => {
      execFile(
        CONFIG.stellarBinPath,
        args,
        { timeout: 60_000, maxBuffer: 4 * 1024 * 1024 },
        (error, stdout, stderr) => {
          const combined = `${stdout}\n${stderr}`;
          const txHash = parseTxHash(combined);
          const exitCode = error && typeof error.code === 'number' ? error.code : error ? 1 : 0;
          resolve({
            ok: exitCode === 0,
            exitCode,
            stdout: stdout.trim(),
            stderr: stderr.trim(),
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
    CONFIG.stellar.network,
    '--source',
    CONFIG.stellar.stellarIdentity,
  ];

  const [selRes, verRes, routeRes, countRes] = await Promise.all([
    runStellarCli([...base, '--id', CONFIG.stellar.groth16VerifierId, '--', 'selector'], 2),
    runStellarCli([...base, '--id', CONFIG.stellar.groth16VerifierId, '--', 'version'], 2),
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
      2
    ),
    CONFIG.stellar.incidentRegistryId !== 'PENDING_DEPLOY'
      ? runStellarCli([...base, '--id', CONFIG.stellar.incidentRegistryId, '--', 'incident_count'], 2)
      : Promise.resolve(null),
  ]);

  const countRaw = countRes && countRes.ok ? unquoteJsonLine(countRes.stdout) : null;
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
  if (CONFIG.stellar.incidentRegistryId === 'PENDING_DEPLOY') {
    return {
      ok: false,
      exitCode: 1,
      stdout: '',
      stderr: 'AirtraceIncidentRegistry contract ID is not configured.',
      txHash: null,
      explorerUrl: null,
      sorobanError: 'Registry contract not deployed',
    };
  }

  return runStellarCli([
    'contract',
    'invoke',
    '--network',
    CONFIG.stellar.network,
    '--source',
    CONFIG.stellar.stellarIdentity,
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
  ]);
}

export async function getOnChainIncident(incidentIdHex: string): Promise<unknown | null> {
  if (CONFIG.stellar.incidentRegistryId === 'PENDING_DEPLOY') return null;
  const res = await runStellarCli([
    'contract',
    'invoke',
    '--send=no',
    '--network',
    CONFIG.stellar.network,
    '--source',
    CONFIG.stellar.stellarIdentity,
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
    return JSON.parse(lastLine);
  } catch {
    return lastLine;
  }
}

export async function verifyProofOnTestnet(params: {
  target: 'router' | 'verifier' | 'registry';
  sealHex: string;
  imageIdHex: string;
  journalDigestHex: string;
  incidentIdHex?: string;
  sendTransaction: boolean;
}): Promise<{ contractId: string; result: StellarExecResult }> {
  const sendFlag = params.sendTransaction ? '--send=yes' : '--send=no';
  if (params.target === 'registry') {
    const contractId = CONFIG.stellar.incidentRegistryId;
    const result = await runStellarCli([
      'contract',
      'invoke',
      sendFlag,
      '--network',
      CONFIG.stellar.network,
      '--source',
      CONFIG.stellar.stellarIdentity,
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
    ]);
    return { contractId, result };
  }

  const contractId =
    params.target === 'router'
      ? CONFIG.stellar.routerId
      : CONFIG.stellar.groth16VerifierId;

  const result = await runStellarCli([
    'contract',
    'invoke',
    sendFlag,
    '--network',
    CONFIG.stellar.network,
    '--source',
    CONFIG.stellar.stellarIdentity,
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
  ]);
  return { contractId, result };
}
