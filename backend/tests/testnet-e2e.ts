import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app';
import { IncidentStore } from '../src/store';
import { DEMO_PRESETS } from '../src/presets';

async function main() {
  const store = new IncidentStore();
  const app = createApp(store);
  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    console.log('=== 1. GET /api/health ===');
    const healthResp = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthResp.status, 200);
    const health = (await healthResp.json()) as {
      testnet_rpc: { healthy: boolean; protocolVersion: number; latestLedger: number };
      contracts: { incidentRegistryId: string; routerId: string; groth16VerifierId: string };
    };
    console.log(JSON.stringify(health.testnet_rpc));
    assert.equal(health.testnet_rpc.healthy, true);
    assert.equal(health.testnet_rpc.protocolVersion, 30);

    console.log('=== 2. GET /api/verifier-status (live on-chain RPC queries) ===');
    const vsResp = await fetch(`${baseUrl}/api/verifier-status`);
    assert.equal(vsResp.status, 200);
    const vs = (await vsResp.json()) as {
      live_on_chain: {
        selectorHex: string;
        version: string;
        routerTargetForSelector: string;
        registryIncidentCount: number;
      };
    };
    console.log(JSON.stringify(vs.live_on_chain));
    assert.equal(vs.live_on_chain.selectorHex, '2f34b762');
    assert.equal(vs.live_on_chain.version, '3.2.0');
    assert.equal(
      vs.live_on_chain.routerTargetForSelector,
      'CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2'
    );

    console.log('=== 3. POST /api/incidents (LIVE Stellar Testnet Anchor of Committed Fixture) ===');
    const committed = DEMO_PRESETS.find((p) => p.id === 'committed-warning-v1')!;
    const createResp = await fetch(`${baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: committed.input, anchorOnTestnet: true }),
    });
    const createBody = (await createResp.json()) as {
      ok: boolean;
      tx_hash?: string;
      explorer_url?: string;
      error_code?: string;
      incident?: { incident_id_hex: string; proof_status: string; journal_digest_hex: string };
    };
    console.log('Anchor HTTP status:', createResp.status, JSON.stringify(createBody));
    assert.equal(createResp.status, 201);
    assert.equal(createBody.ok, true);
    assert.equal(createBody.incident?.proof_status, 'AWAITING_GROTH16_PROOF');
    assert(createBody.tx_hash && createBody.tx_hash.length === 64);

    const incidentId = createBody.incident!.incident_id_hex;
    const journalDigest = createBody.incident!.journal_digest_hex;

    console.log('=== 4. REPLAY PROTECTION CHECK (Duplicate Anchor Must Return 409 / #100) ===');
    const dupResp = await fetch(`${baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: committed.input, anchorOnTestnet: true }),
    });
    const dupBody = (await dupResp.json()) as { ok: boolean; error_code: string; soroban_error: string };
    console.log('Duplicate HTTP status:', dupResp.status, JSON.stringify(dupBody));
    assert.equal(dupResp.status, 409);
    assert.equal(dupBody.error_code, 'INCIDENT_ALREADY_ON_CHAIN');

    console.log('=== 5. LIVE ON-CHAIN READBACK (GET /api/incidents/:id?refresh=true) ===');
    const readResp = await fetch(`${baseUrl}/api/incidents/${incidentId}?refresh=true`);
    assert.equal(readResp.status, 200);
    const readBody = (await readResp.json()) as { on_chain: Record<string, unknown> };
    console.log('On-chain IncidentRecord:', JSON.stringify(readBody.on_chain));
    assert(readBody.on_chain && typeof readBody.on_chain === 'object');

    console.log('=== 6. LIVE NEGATIVE VERIFICATION TESTS ON STELLAR TESTNET ===');
    const oldSeal = `73c457ba${'00'.repeat(256)}`;
    const forged320Seal = `2f34b762${'00'.repeat(256)}`;
    const dummyImg = '11'.repeat(32);

    const neg1 = await fetch(`${baseUrl}/api/verify-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: 'router',
        seal_hex: oldSeal,
        image_id_hex: dummyImg,
        journal_digest_hex: journalDigest,
        sendTransaction: false,
      }),
    });
    const neg1Body = (await neg1.json()) as { accepted: boolean; soroban_error: string };
    console.log('Neg1 (Router 0x73c457ba):', neg1.status, neg1Body.soroban_error);
    assert.equal(neg1.status, 422);
    assert.equal(neg1Body.accepted, false);
    assert.match(neg1Body.soroban_error, /#7/);

    const neg2 = await fetch(`${baseUrl}/api/verify-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: 'verifier',
        seal_hex: oldSeal,
        image_id_hex: dummyImg,
        journal_digest_hex: journalDigest,
        sendTransaction: false,
      }),
    });
    const neg2Body = (await neg2.json()) as { accepted: boolean; soroban_error: string };
    console.log('Neg2 (Direct Verifier 0x73c457ba):', neg2.status, neg2Body.soroban_error);
    assert.equal(neg2.status, 422);
    assert.equal(neg2Body.accepted, false);
    assert.match(neg2Body.soroban_error, /#3/);

    const neg3 = await fetch(`${baseUrl}/api/verify-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: 'router',
        seal_hex: forged320Seal,
        image_id_hex: dummyImg,
        journal_digest_hex: journalDigest,
        sendTransaction: false,
      }),
    });
    const neg3Body = (await neg3.json()) as { accepted: boolean; soroban_error: string };
    console.log('Neg3 (Router forged 0x2f34b762 seal):', neg3.status, neg3Body.soroban_error);
    assert.equal(neg3.status, 422);
    assert.equal(neg3Body.accepted, false);

    const neg4 = await fetch(`${baseUrl}/api/verify-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: 'registry',
        incident_id_hex: incidentId,
        seal_hex: forged320Seal,
        image_id_hex: dummyImg,
        journal_digest_hex: journalDigest,
        sendTransaction: false,
      }),
    });
    const neg4Body = (await neg4.json()) as { accepted: boolean; soroban_error: string };
    console.log('Neg4 (Registry unallowlisted image_id):', neg4.status, neg4Body.soroban_error);
    assert.equal(neg4.status, 422);
    assert.equal(neg4Body.accepted, false);
    assert.match(neg4Body.soroban_error, /#103/);

    console.log('=== 7. CHECK BUILT FRONTEND SERVED AT / ===');
    const htmlResp = await fetch(`${baseUrl}/`);
    assert.equal(htmlResp.status, 200);
    const html = await htmlResp.text();
    assert.match(html, /AIRTRACE RESPONSE/);
    console.log('Frontend HTML served cleanly at / (status 200)');

    console.log('\nALL LIVE STELLAR PROTOCOL 30 TESTNET E2E CHECKS PASSED!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
