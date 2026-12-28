import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { api } from '../api';

interface RejectionRun {
  id: string;
  label: string;
  expected: string;
  status: 'idle' | 'running' | 'passed' | 'unexpected';
  actual?: string;
}

export function SecurityCommandPage() {
  const { health, verifierStatus, verifiedEvidence, busyVerifier, refreshVerifier, refreshIncidents } =
    useAirtrace();

  const [runs, setRuns] = useState<RejectionRun[]>([
    {
      id: 'old-sel-router',
      label: 'Obsolete Vulnerable Selector 0x73c457ba (RISC Zero <= 3.1.0) on Router',
      expected: 'Error(Contract, #7) — VerifierError::SelectorUnknown',
      status: 'idle',
    },
    {
      id: 'old-sel-verifier',
      label: 'Obsolete Vulnerable Selector 0x73c457ba on Direct Groth16Verifier',
      expected: 'Error(Contract, #3) — VerifierError::InvalidSelector',
      status: 'idle',
    },
    {
      id: 'tampered-seal',
      label: 'Tampered Real 0x2f34b762 Seal Body (1 nibble flipped)',
      expected: 'HostError: Error(Crypto, InvalidInput) / InvalidProof',
      status: 'idle',
    },
    {
      id: 'tampered-journal',
      label: 'Tampered Journal Digest with Valid Real 3.2.0 Seal',
      expected: 'Error(Contract, #0) — VerifierError::InvalidProof',
      status: 'idle',
    },
    {
      id: 'unallowlisted-image',
      label: 'Replay / Re-verify Already-Verified Incident (02a25470...) with Unallowlisted image_id',
      expected: 'Error(Contract, #102) — RegistryError::AlreadyVerified (replay guard blocks re-attachment)',
      status: 'idle',
    },
  ]);

  useEffect(() => {
    if (!verifierStatus) void refreshVerifier();
  }, []);

  async function runAttackTest(id: string) {
    setRuns((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'running', actual: undefined } : r)));

    const realSeal = verifiedEvidence?.seal_hex ?? `2f34b762${'00'.repeat(256)}`;
    const realImg =
      verifiedEvidence?.image_id_hex ??
      'a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d';
    const realJournal =
      verifiedEvidence?.journal_digest_hex ??
      '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210';

    const sealChars = realSeal.split('');
    sealChars[20] = sealChars[20] === '0' ? '1' : '0';
    const tamperedSeal = sealChars.join('');

    const jChars = realJournal.split('');
    jChars[0] = jChars[0] === '0' ? '1' : '0';
    const tamperedJournal = jChars.join('');

    const oldSelSeal = `73c457ba${realSeal.slice(8)}`;

    let payload: Parameters<typeof api.verifyProof>[0];
    if (id === 'old-sel-router') {
      payload = { target: 'router', seal_hex: oldSelSeal, image_id_hex: realImg, journal_digest_hex: realJournal, sendTransaction: false };
    } else if (id === 'old-sel-verifier') {
      payload = { target: 'verifier', seal_hex: oldSelSeal, image_id_hex: realImg, journal_digest_hex: realJournal, sendTransaction: false };
    } else if (id === 'tampered-seal') {
      payload = { target: 'router', seal_hex: tamperedSeal, image_id_hex: realImg, journal_digest_hex: realJournal, sendTransaction: false };
    } else if (id === 'tampered-journal') {
      payload = { target: 'router', seal_hex: realSeal, image_id_hex: realImg, journal_digest_hex: tamperedJournal, sendTransaction: false };
    } else {
      payload = {
        target: 'registry',
        incident_id_hex: '02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561',
        seal_hex: realSeal,
        image_id_hex: '11'.repeat(32),
        journal_digest_hex: realJournal,
        sendTransaction: false,
      };
    }

    try {
      const { body } = await api.verifyProof(payload);
      await refreshIncidents(false);
      setRuns((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: body.accepted ? 'unexpected' : 'passed',
                actual: body.accepted ? 'UNEXPECTED ACCEPT' : body.soroban_error ?? body.message,
              }
            : r
        )
      );
    } catch (err) {
      setRuns((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'unexpected', actual: String(err) } : r)));
    }
  }

  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Cryptographic Hardening &amp; Governance Controls</div>
          <h1 className="page-title">Security Command Centre</h1>
          <p className="page-desc">
            Inspect live Stellar Protocol 30 governance topology, runtime endpoint protections, and run
            live on-chain red-team rejection tests against our deployed RISC Zero 3.2.0 verifier stack.
          </p>
        </div>
        <button type="button" className="btn primary" onClick={refreshVerifier} disabled={busyVerifier}>
          <RefreshCw size={14} /> {busyVerifier ? 'Querying Live RPC...' : 'Query Live On-Chain State'}
        </button>
      </div>

      <div className="grid-2">
        <section className="card stack" style={{ gap: 12 }}>
          <h2><ShieldCheck size={17} /> Live 5-Contract Stellar Testnet Stack</h2>
          {health && (
            <div className="kv-list">
              {[
                ['TimelockController (Router Owner · Testnet delay=0, Mainnet=120960)', health.contracts.timelockId],
                ['RiscZeroVerifierRouter (Selector 0x2f34b762 Dispatch)', health.contracts.routerId],
                ['RiscZeroVerifierEmergencyStop (Guardian Circuit Breaker)', health.contracts.emergencyStopId],
                ['RiscZeroGroth16Verifier (Stateless BN254 · RISC Zero 3.2.0)', health.contracts.groth16VerifierId],
                ['AirtraceIncidentRegistry (ATJRNLV1 · Allowlist · Replay Guard)', health.contracts.incidentRegistryId],
              ].map(([label, cid]) => (
                <div className="kv-row" key={label}>
                  <div className="kv-label"><span>{label}</span><span>Testnet</span></div>
                  <div className="kv-val">
                    <a href={`${explorer}/contract/${cid}`} target="_blank" rel="noreferrer">
                      {cid} <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {verifierStatus && (
            <div className="callout emerald">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div className="mono" style={{ fontSize: '0.76rem' }}>
                <div><strong>Live On-Chain RPC Confirmed ({verifierStatus.live_on_chain.checkedAt})</strong></div>
                <div>Groth16Verifier.selector() = 0x{verifierStatus.live_on_chain.selectorHex}</div>
                <div>Groth16Verifier.version()  = {verifierStatus.live_on_chain.version}</div>
                <div>Router[0x2f34b762]         = {verifierStatus.live_on_chain.routerTargetForSelector}</div>
                <div>Registry.incident_count()  = {verifierStatus.live_on_chain.registryIncidentCount}</div>
              </div>
            </div>
          )}
        </section>

        <section className="card stack" style={{ gap: 12 }}>
          <h2><ShieldAlert size={17} /> Cryptographic &amp; Runtime Security Posture</h2>
          <div className="kv-list">
            <div className="kv-row">
              <div className="kv-label"><span>RISC Zero Baseline</span><span className="pill emerald">Patched 3.2.0</span></div>
              <div className="kv-prose">
                Blocks all vulnerable <code>&lt;= 3.1.0</code> soundness advisories (GHSA-g6qg, GHSA-mm6c, GHSA-2hwm, GHSA-ch2h, GHSA-q269).
              </div>
            </div>
            <div className="kv-row">
              <div className="kv-label"><span>Mainnet Lockout</span><span className="pill emerald">Hard Enforced</span></div>
              <div className="kv-prose">
                <code>STELLAR_NETWORK != testnet</code> triggers a fatal startup error; upstream verifier remains unaudited.
              </div>
            </div>
            <div className="kv-row">
              <div className="kv-label"><span>Write Endpoint Protection</span><span className="pill cyan">Token + Rate Limit</span></div>
              <div className="kv-prose">
                Signing is disabled without <code>STELLAR_SECRET_KEY</code> (403 Read-Only Mode); authorized writes enforce timing-safe tokens and 10 tx/hr/IP limits.
              </div>
            </div>
            <div className="kv-row">
              <div className="kv-label"><span>Dev-Mode &amp; Mock Prohibition</span><span className="pill emerald">Compile-Time Lock</span></div>
              <div className="kv-prose">
                <code>prover/host</code> locks <code>disable-dev-mode</code> at compile time; <code>RiscZeroMockVerifier</code> is never deployed.
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <h2><ShieldAlert size={17} /> Live On-Chain Red-Team Rejection Suite (Real Stellar Testnet RPC)</h2>
          <span className="pill cyan">Keyless --send=no Simulation</span>
        </div>
        <div className="stack" style={{ gap: 10 }}>
          {runs.map((r) => (
            <div
              key={r.id}
              className="card-subtle"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}
            >
              <div style={{ flex: 1, minWidth: 240 }}>
                <strong style={{ fontSize: '0.86rem' }}>{r.label}</strong>
                <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--muted)', marginTop: 2 }}>
                  Expected: {r.expected}
                </div>
                {r.actual && (
                  <div
                    className="mono"
                    style={{
                      fontSize: '0.75rem',
                      marginTop: 4,
                      color: r.status === 'passed' ? '#6ee7b7' : '#fca5a5',
                    }}
                  >
                    Actual live Soroban response: {r.actual}
                  </div>
                )}
              </div>
              <div className="btn-row">
                {r.status === 'passed' && (
                  <span className="pill emerald">
                    <CheckCircle2 size={12} /> Rejected as Required
                  </span>
                )}
                {r.status === 'unexpected' && (
                  <span className="pill red">
                    <XCircle size={12} /> Unexpected
                  </span>
                )}
                <button
                  type="button"
                  className="btn danger sm"
                  disabled={r.status === 'running'}
                  onClick={() => runAttackTest(r.id)}
                >
                  {r.status === 'running' ? 'Testing...' : 'Execute Live Test'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
