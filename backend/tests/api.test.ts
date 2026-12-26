import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp, AppSecurityOverrides } from '../src/app';
import { IncidentStore } from '../src/store';
import { DEMO_PRESETS } from '../src/presets';

async function withServer(
  fn: (baseUrl: string) => Promise<void>,
  securityOverrides: AppSecurityOverrides = {}
) {
  const tmpFile = path.join(os.tmpdir(), `airtrace-test-store-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const store = new IncidentStore(tmpFile);
  const app = createApp(store, securityOverrides);
  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
}

test('GET /api/presets returns curated scenarios and baseline security headers', async () => {
  await withServer(async (baseUrl) => {
    const resp = await fetch(`${baseUrl}/api/presets`);
    assert.equal(resp.status, 200);
    assert.equal(resp.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(resp.headers.get('x-frame-options'), 'DENY');
    assert.equal(resp.headers.get('x-powered-by'), null);
    const body = (await resp.json()) as { presets: Array<{ id: string }> };
    assert(body.presets.some((p) => p.id === 'committed-warning-v1'));
    assert(body.presets.some((p) => p.id === 'policy-v2-same-dataset'));
    assert(body.presets.some((p) => p.id === 'critical-industrial-spike'));
  });
});

test('POST /api/evaluate executes real Rust airtrace-core deterministically', async () => {
  await withServer(async (baseUrl) => {
    const warningPreset = DEMO_PRESETS.find((p) => p.id === 'committed-warning-v1')!;
    const v2Preset = DEMO_PRESETS.find((p) => p.id === 'policy-v2-same-dataset')!;
    const criticalPreset = DEMO_PRESETS.find((p) => p.id === 'critical-industrial-spike')!;
    const invalidPreset = DEMO_PRESETS.find((p) => p.id === 'invalid-non-monotonic')!;

    const r1 = await fetch(`${baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(warningPreset.input),
    });
    assert.equal(r1.status, 200);
    const b1 = (await r1.json()) as {
      ok: boolean;
      cryptographically_proven: boolean;
      canonical_journal_len: number;
      canonical_journal_hex: string;
      dataset_commitment_hex: string;
      policy_commitment_hex: string;
      journal_digest_hex: string;
      journal: { severity: string; incident_triggered: boolean; mean_pm25_x100: number; max_pm25_x100: number };
    };
    assert.equal(b1.ok, true);
    assert.equal(b1.cryptographically_proven, false);
    assert.equal(b1.canonical_journal_len, 123);
    assert(b1.canonical_journal_hex.startsWith('41544a524e4c5631'));
    assert.equal(b1.dataset_commitment_hex, 'dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a76');
    assert.equal(b1.journal_digest_hex, '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210');
    assert.equal(b1.journal.severity, 'Warning');
    assert.equal(b1.journal.incident_triggered, true);
    assert.equal(b1.journal.mean_pm25_x100, 3328);
    assert.equal(b1.journal.max_pm25_x100, 5120);

    const r2 = await fetch(`${baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(v2Preset.input),
    });
    assert.equal(r2.status, 200);
    const b2 = (await r2.json()) as typeof b1;
    assert.equal(b2.dataset_commitment_hex, b1.dataset_commitment_hex);
    assert.notEqual(b2.policy_commitment_hex, b1.policy_commitment_hex);
    assert.notEqual(b2.journal_digest_hex, b1.journal_digest_hex);

    const rCrit = await fetch(`${baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(criticalPreset.input),
    });
    assert.equal(rCrit.status, 200);
    const bCrit = (await rCrit.json()) as typeof b1;
    assert.equal(bCrit.journal.severity, 'Critical');

    const r3 = await fetch(`${baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invalidPreset.input),
    });
    assert.equal(r3.status, 422);
    const b3 = (await r3.json()) as { ok: boolean; error_code: string };
    assert.equal(b3.ok, false);
    assert.match(b3.error_code, /TimestampsNotMonotonic/);
  });
});

test('POST /api/incidents (local mode) persists incident explicitly as LOCAL_ONLY', async () => {
  await withServer(async (baseUrl) => {
    const preset = DEMO_PRESETS.find((p) => p.id === 'normal-baseline')!;
    const createResp = await fetch(`${baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: preset.input, anchorOnTestnet: false }),
    });
    assert.equal(createResp.status, 201);
    const created = (await createResp.json()) as {
      ok: boolean;
      incident: { incident_id_hex: string; proof_status: string; severity: string };
    };
    assert.equal(created.ok, true);
    assert.equal(created.incident.proof_status, 'LOCAL_ONLY');
    assert.equal(created.incident.severity, 'Normal');
  });
});

test('Security: signed Testnet write endpoints block unauthorized requests (401) and read-only mode (403)', async () => {
  const preset = DEMO_PRESETS.find((p) => p.id === 'normal-baseline')!;

  // 1. Read-only mode (no Testnet signing key mounted) blocks anchorOnTestnet=true with 403
  await withServer(
    async (baseUrl) => {
      const r = await fetch(`${baseUrl}/api/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: preset.input, anchorOnTestnet: true }),
      });
      assert.equal(r.status, 403);
      const b = (await r.json()) as { error_code: string };
      assert.equal(b.error_code, 'READ_ONLY_MODE');
    },
    { signingConfigured: false, writeAuthRequired: true }
  );

  // 2. Write-token mode blocks missing or wrong token with 401
  await withServer(
    async (baseUrl) => {
      const rNoTok = await fetch(`${baseUrl}/api/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: preset.input, anchorOnTestnet: true }),
      });
      assert.equal(rNoTok.status, 401);
      const bNoTok = (await rNoTok.json()) as { error_code: string };
      assert.equal(bNoTok.error_code, 'UNAUTHORIZED_WRITE');

      const rBadTok = await fetch(`${baseUrl}/api/verify-proof`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Airtrace-Write-Token': 'wrong-token',
        },
        body: JSON.stringify({
          target: 'router',
          seal_hex: `73c457ba${'00'.repeat(256)}`,
          image_id_hex: '11'.repeat(32),
          journal_digest_hex: '22'.repeat(32),
          sendTransaction: true,
        }),
      });
      assert.equal(rBadTok.status, 401);
    },
    { signingConfigured: true, writeAuthRequired: true, writeToken: 'demo-secret-write-token' }
  );
});

test('Security: sliding-window rate limiter enforces 429 on excessive requests', async () => {
  await withServer(
    async (baseUrl) => {
      const r1 = await fetch(`${baseUrl}/api/presets`);
      const r2 = await fetch(`${baseUrl}/api/presets`);
      const r3 = await fetch(`${baseUrl}/api/presets`);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      const b = (await r3.json()) as { error_code: string };
      assert.equal(b.error_code, 'RATE_LIMIT_EXCEEDED');
    },
    { readRateLimitPerMin: 2 }
  );
});

test('POST /api/compare-policies proves identical dataset_commitment and distinct policy_commitment', async () => {
  await withServer(async (baseUrl) => {
    const preset = DEMO_PRESETS.find((p) => p.id === 'committed-warning-v1')!;
    const v2 = DEMO_PRESETS.find((p) => p.id === 'policy-v2-same-dataset')!;
    const resp = await fetch(`${baseUrl}/api/compare-policies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataset: preset.input.dataset,
        policyA: preset.input.policy,
        policyB: v2.input.policy,
      }),
    });
    assert.equal(resp.status, 200);
    const body = (await resp.json()) as {
      ok: boolean;
      comparison: {
        dataset_commitment_identical: boolean;
        policy_commitment_changed: boolean;
        journal_digest_changed: boolean;
      };
    };
    assert.equal(body.ok, true);
    assert.equal(body.comparison.dataset_commitment_identical, true);
    assert.equal(body.comparison.policy_commitment_changed, true);
    assert.equal(body.comparison.journal_digest_changed, true);
  });
});

test('GET /api/evidence/verified-proof serves verified RISC Zero 3.2.0 Groth16 artifact', async () => {
  await withServer(async (baseUrl) => {
    const resp = await fetch(`${baseUrl}/api/evidence/verified-proof`);
    assert.equal(resp.status, 200);
    const body = (await resp.json()) as {
      risc0_version: string;
      selector_hex: string;
      seal_hex: string;
      image_id_hex: string;
      journal_digest_hex: string;
    };
    assert.equal(body.risc0_version, '3.2.0');
    assert.equal(body.selector_hex, '2f34b762');
    assert.equal(body.seal_hex.length, 520);
    assert.equal(body.image_id_hex, 'a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d');
    assert.equal(body.journal_digest_hex, '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210');
  });
});
