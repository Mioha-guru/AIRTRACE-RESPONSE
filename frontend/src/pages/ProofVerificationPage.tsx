import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, ShieldCheck, XCircle } from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { api, shortHex } from '../api';

export function ProofVerificationPage() {
  const { health, verifiedEvidence, verLogs, writeToken, setWriteToken, refreshIncidents } = useAirtrace();

  const [target, setTarget] = useState<'router' | 'verifier' | 'registry'>('router');
  const [sealHex, setSealHex] = useState('');
  const [imageIdHex, setImageIdHex] = useState(
    'a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d'
  );
  const [journalDigestHex, setJournalDigestHex] = useState(
    '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210'
  );
  const [incidentIdHex, setIncidentIdHex] = useState(
    '02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561'
  );
  const [sendTx, setSendTx] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string; txUrl?: string | null; raw?: string } | null>(null);

  function loadGenuineProof() {
    if (!verifiedEvidence) return;
    setTarget('router');
    setSealHex(verifiedEvidence.seal_hex);
    setImageIdHex(verifiedEvidence.image_id_hex);
    setJournalDigestHex(verifiedEvidence.journal_digest_hex);
    setIncidentIdHex(verifiedEvidence.provenance.incident_id_hex);
    setSendTx(false);
    setResult(null);
  }

  async function handleVerify() {
    setBusy(true);
    setResult(null);
    try {
      const { body } = await api.verifyProof({
        target,
        seal_hex: sealHex.trim(),
        image_id_hex: imageIdHex.trim(),
        journal_digest_hex: journalDigestHex.trim(),
        incident_id_hex: target === 'registry' ? incidentIdHex.trim() : undefined,
        sendTransaction: sendTx,
        writeToken: sendTx ? writeToken.trim() || undefined : undefined,
      });
      await refreshIncidents(false);
      if (body.accepted) {
        setResult({
          ok: true,
          msg: `ACCEPTED by live Stellar Protocol 30 Testnet ${target} (${body.target_contract_id}) — BN254 Groth16 pairing check returned Ok(()).`,
          txUrl: body.explorer_url,
          raw: body.log?.raw_output,
        });
      } else {
        setResult({
          ok: false,
          msg: `REJECTED on-chain by live Stellar Testnet ${target}: ${body.soroban_error ?? body.message}`,
          raw: body.log?.raw_output,
        });
      }
    } catch (err) {
      setResult({ ok: false, msg: String(err) });
    } finally {
      setBusy(false);
    }
  }

  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">BN254 Groth16 Pairing Verification · RISC Zero 3.2.0</div>
          <h1 className="page-title">Proof Verification Centre</h1>
          <p className="page-desc">
            Verify genuine 260-byte RISC Zero 3.2.0 Groth16 seals (<code>0x2f34b762</code>, trusted setup{' '}
            <code>2026-12-01.1</code>) directly against our deployed Stellar Protocol 30 Testnet verifier contracts.
          </p>
        </div>
        {verifiedEvidence && (
          <button type="button" className="btn emerald" onClick={loadGenuineProof}>
            <CheckCircle2 size={15} /> Load Genuine Verified 3.2.0 Proof (Run #{verifiedEvidence.provenance.github_actions_run_id})
          </button>
        )}
      </div>

      <div className="grid-asymmetric">
        <section className="card stack" style={{ gap: 14 }}>
          <h2><ShieldCheck size={17} /> Live Soroban Groth16 Verification Console</h2>

          <div className="form-grid">
            <div>
              <label>Target Stellar Testnet Contract</label>
              <select value={target} onChange={(e) => setTarget(e.target.value as 'router' | 'verifier' | 'registry')}>
                <option value="router">RiscZeroVerifierRouter.verify()</option>
                <option value="verifier">RiscZeroGroth16Verifier.verify()</option>
                <option value="registry">AirtraceIncidentRegistry.attach_verified_proof()</option>
              </select>
            </div>
            <div>
              <label>Execution Mode</label>
              <select value={sendTx ? 'send' : 'sim'} onChange={(e) => setSendTx(e.target.value === 'send')}>
                <option value="sim">Live Testnet Simulation (keyless)</option>
                <option value="send">Signed Testnet Tx (authorized)</option>
              </select>
            </div>
          </div>

          {target === 'registry' && (
            <div>
              <label>Incident ID (64 hex chars)</label>
              <input className="mono" value={incidentIdHex} onChange={(e) => setIncidentIdHex(e.target.value)} />
            </div>
          )}

          <div>
            <label>260-Byte Groth16 Seal Hex (520 hex chars, prefix 2f34b762)</label>
            <textarea
              rows={4}
              className="mono"
              value={sealHex}
              onChange={(e) => setSealHex(e.target.value)}
              placeholder="Click 'Load Genuine Verified 3.2.0 Proof' above or paste a 260-byte seal..."
            />
          </div>

          <div className="form-grid">
            <div>
              <label>Guest Image ID (BytesN&lt;32&gt;)</label>
              <input className="mono" value={imageIdHex} onChange={(e) => setImageIdHex(e.target.value)} />
            </div>
            <div>
              <label>Journal Digest (SHA-256)</label>
              <input className="mono" value={journalDigestHex} onChange={(e) => setJournalDigestHex(e.target.value)} />
            </div>
          </div>

          {sendTx && health?.runtime_security?.write_auth_required && (
            <div>
              <label>Authorized Write Token (for --send=yes)</label>
              <input
                type="password"
                value={writeToken}
                onChange={(e) => setWriteToken(e.target.value)}
                placeholder="X-Airtrace-Write-Token"
              />
            </div>
          )}

          <div className="btn-row">
            <button type="button" className="btn primary" disabled={busy || !sealHex.trim()} onClick={handleVerify}>
              <ShieldCheck size={15} /> {busy ? 'Running Live BN254 Verification...' : 'Execute Live Testnet Verification'}
            </button>
          </div>

          {result && (
            <div className={`callout ${result.ok ? 'emerald' : 'red'}`}>
              {result.ok ? (
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <XCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>{result.msg}</strong>
                {result.txUrl && (
                  <div style={{ marginTop: 6 }}>
                    <a href={result.txUrl} target="_blank" rel="noreferrer">
                      View Transaction on Stellar Expert <ExternalLink size={12} />
                    </a>
                  </div>
                )}
                {result.raw && (
                  <pre className="code-box" style={{ marginTop: 8 }}>
                    {result.raw.slice(0, 750)}
                  </pre>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="card stack" style={{ gap: 14 }}>
          <h2>What Groth16 Verification Proves (and Does Not Prove)</h2>
          <div className="callout emerald">
            <div>
              <strong>Cryptographically Proven:</strong>
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                <li>The exact RISC Zero <code>3.2.0</code> guest ELF (<code>image_id</code>) executed cleanly to completion.</li>
                <li>The committed 123-byte <code>ATJRNLV1</code> journal matches <code>journal_digest</code>.</li>
                <li>The deterministic PM2.5 threshold classification was computed without tampering over inputs matching <code>dataset_commitment</code> and <code>policy_commitment</code>.</li>
              </ul>
            </div>
          </div>

          <div className="callout amber">
            <div>
              <strong>Explicitly NOT Proven by ZK Alone:</strong>
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                <li>Physical calibration or uncompromised hardware of upstream air-quality sensors (requires signed sensor attestations).</li>
                <li>Mainnet audit readiness (upstream <code>stellar-risc0-verifier</code> is unaudited; Testnet only).</li>
              </ul>
            </div>
          </div>

          {verifiedEvidence && (
            <div className="kv-list">
              <div className="kv-row">
                <div className="kv-label"><span>Live Verified Router Tx</span><span>Ok(())</span></div>
                <div className="kv-val">
                  <a
                    href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_router_verify_tx}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {verifiedEvidence.provenance.stellar_testnet_router_verify_tx} <ExternalLink size={11} />
                  </a>
                </div>
              </div>
              <div className="kv-row">
                <div className="kv-label"><span>Live Registry Proof Attachment Tx</span><span>proof_status: 1</span></div>
                <div className="kv-val">
                  <a
                    href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx} <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {verLogs.length > 0 && (
        <section className="card">
          <div className="card-header" style={{ marginBottom: 6 }}>
            <h2>Recent Live On-Chain Verification Audit Log ({verLogs.length})</h2>
            <span className="pill">Session Verification &amp; Red-Team History</span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--muted)' }}>
            Records every live Stellar Testnet verification call from this session—including both
            accepted genuine proofs and intentional negative/red-team attack rejections.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Target</th>
                  <th>Selector</th>
                  <th>Journal Digest</th>
                  <th>On-Chain Verifier Verdict</th>
                </tr>
              </thead>
              <tbody>
                {verLogs.slice(0, 10).map((l) => (
                  <tr key={l.id}>
                    <td>{l.target}</td>
                    <td className="mono">0x{l.selector_hex}</td>
                    <td className="mono">{shortHex(l.journal_digest_hex, 8)}</td>
                    <td>
                      {l.accepted ? (
                        <span className="pill emerald">Accepted On-Chain (Ok)</span>
                      ) : (
                        <span className="pill amber" title={l.soroban_error ?? 'Rejected on-chain'}>
                          Blocked On-Chain · {l.soroban_error ?? 'Rejected'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
