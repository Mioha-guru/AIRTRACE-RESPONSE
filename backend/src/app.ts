import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { CONFIG } from './config';
import { DEMO_PRESETS, POLICY_V1, POLICY_V2 } from './presets';
import { runDeterministicRustEval } from './evaluator';
import { IncidentStore, StoredIncident } from './store';
import {
  anchorIncidentOnTestnet,
  fetchTestnetLedgerStatus,
  getOnChainIncident,
  listOnChainIncidents,
  queryLiveVerifierStatus,
  verifyProofOnTestnet,
} from './stellar';

const readingSchema = z.object({
  sensor_id: z.string().min(1),
  timestamp_sec: z.number().int(),
  lat_e6: z.number().int(),
  lon_e6: z.number().int(),
  pm25_ug_m3_x100: z.number().int(),
});

const evaluationInputSchema = z.object({
  dataset: z.object({
    dataset_id: z.string().min(1),
    region_code: z.string().min(1),
    readings: z.array(readingSchema),
  }),
  policy: z.object({
    policy_id: z.string().min(1),
    policy_version: z.number().int(),
    advisory_x100: z.number().int(),
    warning_x100: z.number().int(),
    critical_x100: z.number().int(),
    min_exceedance_count: z.number().int(),
  }),
});

const createIncidentSchema = z.object({
  input: evaluationInputSchema,
  anchorOnTestnet: z.boolean().default(true),
});

const comparePoliciesSchema = z.object({
  dataset: evaluationInputSchema.shape.dataset,
  policyA: evaluationInputSchema.shape.policy,
  policyB: evaluationInputSchema.shape.policy,
});

const verifyProofSchema = z.object({
  target: z.enum(['router', 'verifier', 'registry']).default('router'),
  seal_hex: z.string().regex(/^[0-9a-fA-F]+$/, 'seal_hex must be hexadecimal'),
  image_id_hex: z.string().regex(/^[0-9a-fA-F]{64}$/, 'image_id_hex must be 32 bytes (64 hex chars)'),
  journal_digest_hex: z.string().regex(/^[0-9a-fA-F]{64}$/, 'journal_digest_hex must be 32 bytes (64 hex chars)'),
  incident_id_hex: z.string().regex(/^[0-9a-fA-F]{64}$/).optional(),
  sendTransaction: z.boolean().default(false),
});

function createSlidingWindowLimiter(maxHits: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const hits = (buckets.get(ip) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= maxHits) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        ok: false,
        error_code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded (${maxHits} requests per ${Math.round(windowMs / 1000)}s). Retry after ${retryAfterSec}s.`,
      });
      return;
    }
    hits.push(now);
    buckets.set(ip, hits);
    next();
  };
}

function timingSafeEquals(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export interface AppSecurityOverrides {
  writeToken?: string | null;
  writeAuthRequired?: boolean;
  signingConfigured?: boolean;
  readRateLimitPerMin?: number;
  writeTxRateLimitPerHour?: number;
}

export function createApp(
  store: IncidentStore = new IncidentStore(),
  securityOverrides: AppSecurityOverrides = {}
) {
  const sec = {
    writeToken:
      securityOverrides.writeToken !== undefined
        ? securityOverrides.writeToken
        : CONFIG.security.writeToken,
    writeAuthRequired:
      securityOverrides.writeAuthRequired !== undefined
        ? securityOverrides.writeAuthRequired
        : CONFIG.security.writeAuthRequired,
    signingConfigured:
      securityOverrides.signingConfigured !== undefined
        ? securityOverrides.signingConfigured
        : CONFIG.security.signingConfigured,
    readRateLimitPerMin:
      securityOverrides.readRateLimitPerMin ?? CONFIG.security.readRateLimitPerMin,
    writeTxRateLimitPerHour:
      securityOverrides.writeTxRateLimitPerHour ?? CONFIG.security.writeTxRateLimitPerHour,
  };

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '512kb' }));

  // Baseline HTTP security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const apiLimiter = createSlidingWindowLimiter(sec.readRateLimitPerMin, 60_000);
  const signedTxLimiter = createSlidingWindowLimiter(sec.writeTxRateLimitPerHour, 3_600_000);
  app.use('/api', apiLimiter);

  function checkWriteAuthorization(req: Request, res: Response): boolean {
    if (!sec.signingConfigured) {
      res.status(403).json({
        ok: false,
        error_code: 'READ_ONLY_MODE',
        message:
          'Public deployment is running in Read-Only & Simulation mode (no Testnet signing key mounted). Deterministic Rust evaluation, live Testnet reads, and live proof/selector simulations remain fully operational.',
      });
      return false;
    }

    if (!sec.writeAuthRequired) return true;

    if (!sec.writeToken) {
      res.status(403).json({
        ok: false,
        error_code: 'WRITE_AUTH_NOT_CONFIGURED',
        message:
          'Signed Testnet transaction endpoints are disabled in production unless AIRTRACE_WRITE_TOKEN is configured.',
      });
      return false;
    }

    const headerToken =
      req.header('x-airtrace-write-token')?.trim() ||
      req.header('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
      '';

    if (!headerToken || !timingSafeEquals(headerToken, sec.writeToken)) {
      res.status(401).json({
        ok: false,
        error_code: 'UNAUTHORIZED_WRITE',
        message:
          'Valid X-Airtrace-Write-Token (or Authorization: Bearer) is required to submit signed Stellar Testnet transactions.',
      });
      return false;
    }
    return true;
  }

  app.get('/api/health', async (_req, res) => {
    const rpc = await fetchTestnetLedgerStatus();
    res.json({
      service: 'airtrace-backend',
      status: 'ok',
      cryptographic_baseline: {
        risc0_version: CONFIG.stellar.risc0Version,
        trusted_setup: CONFIG.stellar.risc0TrustedSetup,
        selector_hex: CONFIG.stellar.risc0SelectorHex,
        dev_mode_prohibited: true,
        local_groth16_proving_available: false,
        proving_status_note:
          'Production RISC Zero 3.2.0 Groth16 verifier stack is LIVE on Stellar Protocol 30 Testnet. Expensive Groth16 proving runs strictly off-server (e.g., GitHub Actions x86_64 AVX2+ runner or remote Linux prover), never inside the web server.',
      },
      runtime_security: {
        mainnet_disabled: CONFIG.security.mainnetDisabled,
        signing_configured: sec.signingConfigured,
        write_auth_required: sec.writeAuthRequired,
        storage: CONFIG.storage,
      },
      contracts: {
        network: CONFIG.stellar.network,
        rpcUrl: CONFIG.stellar.rpcUrl,
        explorerBaseUrl: CONFIG.stellar.explorerBaseUrl,
        deployerPublicAddress: CONFIG.stellar.deployerPublicAddress,
        risc0Version: CONFIG.stellar.risc0Version,
        risc0TrustedSetup: CONFIG.stellar.risc0TrustedSetup,
        risc0SelectorHex: CONFIG.stellar.risc0SelectorHex,
        timelockId: CONFIG.stellar.timelockId,
        routerId: CONFIG.stellar.routerId,
        groth16VerifierId: CONFIG.stellar.groth16VerifierId,
        emergencyStopId: CONFIG.stellar.emergencyStopId,
        incidentRegistryId: CONFIG.stellar.incidentRegistryId,
      },
      testnet_rpc: rpc,
    });
  });

  app.get('/api/verifier-status', async (_req, res) => {
    const [rpc, verifier] = await Promise.all([
      fetchTestnetLedgerStatus(),
      queryLiveVerifierStatus(),
    ]);
    res.json({
      contracts: {
        network: CONFIG.stellar.network,
        rpcUrl: CONFIG.stellar.rpcUrl,
        explorerBaseUrl: CONFIG.stellar.explorerBaseUrl,
        deployerPublicAddress: CONFIG.stellar.deployerPublicAddress,
        risc0Version: CONFIG.stellar.risc0Version,
        risc0TrustedSetup: CONFIG.stellar.risc0TrustedSetup,
        risc0SelectorHex: CONFIG.stellar.risc0SelectorHex,
        timelockId: CONFIG.stellar.timelockId,
        routerId: CONFIG.stellar.routerId,
        groth16VerifierId: CONFIG.stellar.groth16VerifierId,
        emergencyStopId: CONFIG.stellar.emergencyStopId,
        incidentRegistryId: CONFIG.stellar.incidentRegistryId,
      },
      testnet_rpc: rpc,
      live_on_chain: verifier,
    });
  });

  app.get('/api/presets', (_req, res) => {
    res.json({
      policies: { v1: POLICY_V1, v2: POLICY_V2 },
      presets: DEMO_PRESETS,
    });
  });

  app.get('/api/evidence/verified-proof', (_req, res) => {
    const proofPath = path.join(
      CONFIG.repoRoot,
      'docs',
      'evidence',
      'sample_pm25_groth16_proof_3_2_0.json'
    );
    if (!fs.existsSync(proofPath)) {
      res.status(404).json({ ok: false, message: 'Verified proof evidence artifact not found.' });
      return;
    }
    const raw = fs.readFileSync(proofPath, 'utf8');
    res.json(JSON.parse(raw));
  });

  app.post('/api/compare-policies', async (req, res) => {
    const parsed = comparePoliciesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error_code: 'SCHEMA_VALIDATION_ERROR',
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }
    try {
      const [resA, resB] = await Promise.all([
        runDeterministicRustEval({ dataset: parsed.data.dataset, policy: parsed.data.policyA }),
        runDeterministicRustEval({ dataset: parsed.data.dataset, policy: parsed.data.policyB }),
      ]);
      if (!resA.ok || !resB.ok) {
        res.status(422).json({
          ok: false,
          resultA: resA,
          resultB: resB,
          message: !resA.ok ? resA.message : !resB.ok ? resB.message : 'Validation failed',
        });
        return;
      }
      res.json({
        ok: true,
        resultA: resA,
        resultB: resB,
        comparison: {
          dataset_commitment_identical: resA.dataset_commitment_hex === resB.dataset_commitment_hex,
          policy_commitment_changed: resA.policy_commitment_hex !== resB.policy_commitment_hex,
          journal_digest_changed: resA.journal_digest_hex !== resB.journal_digest_hex,
          severity_changed: resA.journal.severity !== resB.journal.severity,
          severity_transition: `${resA.journal.severity} -> ${resB.journal.severity}`,
        },
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error_code: 'COMPARE_RUNTIME_ERROR',
        message: String(err),
      });
    }
  });

  app.post('/api/evaluate', async (req, res) => {
    const parsed = evaluationInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error_code: 'SCHEMA_VALIDATION_ERROR',
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    try {
      const result = await runDeterministicRustEval(parsed.data);
      res.status(result.ok ? 200 : 422).json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        error_code: 'EVALUATOR_RUNTIME_ERROR',
        message: String(err),
      });
    }
  });

  app.get('/api/incidents', async (req, res) => {
    let incidents: StoredIncident[] = store.listIncidents();
    if (req.query.sync === 'true' || incidents.length === 0) {
      const onChain = await listOnChainIncidents();
      const byId = new Map<string, StoredIncident>();
      for (const item of onChain) byId.set(item.incident_id_hex, item);
      for (const local of incidents) {
        const chain = byId.get(local.incident_id_hex);
        if (chain) {
          byId.set(local.incident_id_hex, {
            ...local,
            proof_status: chain.proof_status,
            verified_image_id_hex: chain.verified_image_id_hex ?? local.verified_image_id_hex,
            verified_selector_hex: chain.verified_selector_hex ?? local.verified_selector_hex,
          });
        } else {
          byId.set(local.incident_id_hex, local);
        }
      }
      incidents = Array.from(byId.values()).sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
    }
    res.json({
      storage: CONFIG.storage,
      incidents,
      verification_logs: store.listVerificationLogs(),
    });
  });

  app.get('/api/incidents/:id', async (req, res) => {
    const incident = store.getIncident(req.params.id);
    const onChain =
      req.query.refresh === 'true' || !incident
        ? await getOnChainIncident(req.params.id)
        : null;
    if (!incident && !onChain) {
      res.status(404).json({ ok: false, message: 'Incident not found' });
      return;
    }
    res.json({ incident: incident ?? null, on_chain: onChain });
  });

  app.post('/api/incidents', async (req, res, next) => {
    const parsed = createIncidentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error_code: 'SCHEMA_VALIDATION_ERROR',
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    if (parsed.data.anchorOnTestnet) {
      if (!checkWriteAuthorization(req, res)) return;
      let rateLimited = false;
      signedTxLimiter(req, res, () => {
        rateLimited = false;
      });
      if (res.headersSent) return;
      void rateLimited;
    }

    try {
      const evalRes = await runDeterministicRustEval(parsed.data.input);
      if (!evalRes.ok) {
        res.status(422).json(evalRes);
        return;
      }

      if (!parsed.data.anchorOnTestnet) {
        const stored = store.upsertIncident(parsed.data.input, evalRes, {
          proof_status: 'LOCAL_ONLY',
          registry_contract_id: null,
          anchor_tx_hash: null,
          anchor_explorer_url: null,
        });
        res.status(201).json({ ok: true, incident: stored, anchored: false });
        return;
      }

      const anchor = await anchorIncidentOnTestnet(
        evalRes.incident_id_hex,
        evalRes.canonical_journal_hex
      );

      if (!anchor.ok) {
        if (anchor.sorobanError?.includes('#100')) {
          const existing = store.getIncident(evalRes.incident_id_hex);
          res.status(409).json({
            ok: false,
            error_code: 'INCIDENT_ALREADY_ON_CHAIN',
            message:
              'Replay protection active: this exact incident_id is already anchored on Stellar Testnet (RegistryError::IncidentAlreadyExists #100). Modify the dataset or policy version to generate a new deterministic commitment.',
            incident: existing ?? null,
            soroban_error: anchor.sorobanError,
          });
          return;
        }
        res.status(502).json({
          ok: false,
          error_code: 'STELLAR_ANCHOR_FAILED',
          message: anchor.sorobanError ?? anchor.stderr,
          raw_output: `${anchor.stdout}\n${anchor.stderr}`.trim(),
        });
        return;
      }

      const stored = store.upsertIncident(parsed.data.input, evalRes, {
        proof_status: 'AWAITING_GROTH16_PROOF',
        registry_contract_id: CONFIG.stellar.incidentRegistryId,
        anchor_tx_hash: anchor.txHash,
        anchor_explorer_url: anchor.explorerUrl,
      });

      res.status(201).json({
        ok: true,
        incident: stored,
        anchored: true,
        tx_hash: anchor.txHash,
        explorer_url: anchor.explorerUrl,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/verify-proof', async (req, res) => {
    const parsed = verifyProofSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error_code: 'SCHEMA_VALIDATION_ERROR',
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    const { target, seal_hex, image_id_hex, journal_digest_hex, incident_id_hex, sendTransaction } =
      parsed.data;

    if (sendTransaction) {
      if (!checkWriteAuthorization(req, res)) return;
      signedTxLimiter(req, res, () => {});
      if (res.headersSent) return;
    }

    if (target === 'registry' && !incident_id_hex) {
      res.status(400).json({
        ok: false,
        error_code: 'MISSING_INCIDENT_ID',
        message: 'incident_id_hex is required when target is "registry".',
      });
      return;
    }

    const { contractId, result } = await verifyProofOnTestnet({
      target,
      sealHex: seal_hex.toLowerCase(),
      imageIdHex: image_id_hex.toLowerCase(),
      journalDigestHex: journal_digest_hex.toLowerCase(),
      incidentIdHex: incident_id_hex?.toLowerCase(),
      sendTransaction,
    });

    const selectorHex = seal_hex.slice(0, 8).toLowerCase();
    const logEntry = store.addVerificationLog({
      incident_id_hex: incident_id_hex?.toLowerCase() ?? null,
      target,
      target_contract_id: contractId,
      selector_hex: selectorHex,
      image_id_hex: image_id_hex.toLowerCase(),
      journal_digest_hex: journal_digest_hex.toLowerCase(),
      accepted: result.ok,
      simulated_only: !sendTransaction,
      tx_hash: result.txHash,
      explorer_url: result.explorerUrl,
      soroban_error: result.sorobanError,
      raw_output: `${result.stdout}\n${result.stderr}`.trim(),
    });

    if (result.ok && target === 'registry' && incident_id_hex && sendTransaction) {
      store.markIncidentVerified(incident_id_hex, {
        txHash: result.txHash,
        explorerUrl: result.explorerUrl,
        imageIdHex: image_id_hex.toLowerCase(),
        selectorHex,
      });
    }

    res.status(result.ok ? 200 : 422).json({
      ok: result.ok,
      accepted: result.ok,
      simulated_only: !sendTransaction,
      target,
      target_contract_id: contractId,
      selector_hex: selectorHex,
      tx_hash: result.txHash,
      explorer_url: result.explorerUrl,
      soroban_error: result.sorobanError,
      log: logEntry,
    });
  });

  // Serve built React frontend in single-command / Render production mode
  const frontendDist = path.join(CONFIG.repoRoot, 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  return app;
}
