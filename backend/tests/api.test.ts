import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../src/app';
import { IncidentStore } from '../src/store';
import { DEMO_PRESETS } from '../src/presets';

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const tmpFile = path.join(os.tmpdir(), `airtrace-test-store-${Date.now()}.json`);
  const store = new IncidentStore(tmpFile);
  const app = createApp(store);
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

test('GET /api/presets returns curated scenarios including committed fixture', async () => {
  await withServer(async (baseUrl) => {
    const resp = await fetch(`${baseUrl}/api/presets`);
    assert.equal(resp.status, 200);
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
    assert(b1.canonical_journal_hex.startsWith('41544a524e4c5631')); // "ATJRNLV1"
    assert.equal(b1.dataset_commitment_hex, 'dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a76');
    assert.equal(b1.journal_digest_hex, '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210');
    assert.equal(b1.journal.severity, 'Warning');
    assert.equal(b1.journal.incident_triggered, true);
    assert.equal(b1.journal.mean_pm25_x100, 3328);
    assert.equal(b1.journal.max_pm25_x100, 5120);

    // Same dataset under Policy v2 must keep dataset_commitment identical but change policy_commitment & journal_digest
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

    // Critical industrial spike under Policy v2 must trigger Critical
    const rCrit = await fetch(`${baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(criticalPreset.input),
    });
    assert.equal(rCrit.status, 200);
    const bCrit = (await rCrit.json()) as typeof b1;
    assert.equal(bCrit.journal.severity, 'Critical');

    // Non-monotonic timestamps must be rejected with 422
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

    const listResp = await fetch(`${baseUrl}/api/incidents`);
    assert.equal(listResp.status, 200);
    const listBody = (await listResp.json()) as { incidents: Array<{ incident_id_hex: string }> };
    assert.equal(listBody.incidents.length, 1);
    assert.equal(listBody.incidents[0].incident_id_hex, created.incident.incident_id_hex);
  });
});
