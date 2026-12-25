import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { CONFIG } from './config';
import { DEMO_PRESETS, POLICY_V1, POLICY_V2 } from './presets';
import { runDeterministicRustEval } from './evaluator';
import { IncidentStore } from './store';
import {
  anchorIncidentOnTestnet,
  fetchTestnetLedgerStatus,
  getOnChainIncident,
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

const verifyProofSchema = z.object({
  target: z.enum(['router', 'verifier', 'registry']).default('router'),
  seal_hex: z.string().regex(/^[0-9a-fA-F]+$/, 'seal_hex must be hexadecimal'),
  image_id_hex: z.string().regex(/^[0-9a-fA-F]{64}$/, 'image_id_hex must be 32 bytes (64 hex chars)'),
  journal_digest_hex: z.string().regex(/^[0-9a-fA-F]{64}$/, 'journal_digest_hex must be 32 bytes (64 hex chars)'),
  incident_id_hex: z.string().regex(/^[0-9a-fA-F]{64}$/).optional(),
  sendTransaction: z.boolean().default(false),
});

export function createApp(store: IncidentStore = new IncidentStore()) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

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
          'Production RISC Zero 3.2.0 Groth16 verifier stack is LIVE on Stellar Protocol 30 Testnet. Local workstation lacks AVX2 and 16-32 GB RAM; remote Linux x86_64 AVX2+ proving is required to generate genuine Groth16 seals.',
      },
      contracts: CONFIG.stellar,
      testnet_rpc: rpc,
    });
  });

  app.get('/api/verifier-status', async (_req, res) => {
    const [rpc, verifier] = await Promise.all([
      fetchTestnetLedgerStatus(),
      queryLiveVerifierStatus(),
    ]);
    res.json({
      contracts: CONFIG.stellar,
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

  app.get('/api/incidents', (_req, res) => {
    res.json({
      incidents: store.listIncidents(),
      verification_logs: store.listVerificationLogs(),
    });
  });

  app.get('/api/incidents/:id', async (req, res) => {
    const incident = store.getIncident(req.params.id);
    if (!incident) {
      res.status(404).json({ ok: false, message: 'Incident not found' });
      return;
    }
    const onChain =
      req.query.refresh === 'true'
        ? await getOnChainIncident(incident.incident_id_hex)
        : null;
    res.json({ incident, on_chain: onChain });
  });

  app.post('/api/incidents', async (req, res) => {
    const parsed = createIncidentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error_code: 'SCHEMA_VALIDATION_ERROR',
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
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
        // Handle idempotent replay cleanly if already anchored on-chain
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
      res.status(500).json({
        ok: false,
        error_code: 'INTERNAL_ERROR',
        message: String(err),
      });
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

  // Serve built React frontend in single-command production/demo mode when available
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
