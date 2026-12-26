import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  FileCheck2,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  api,
  DemoPreset,
  EvalErrorResponse,
  EvalSuccessResponse,
  EvaluationInput,
  HealthResponse,
  ProofVerificationLogEntry,
  StoredIncident,
  ThresholdPolicy,
  VerifierStatusResponse,
} from './api';

type Tab = 'lab' | 'history' | 'verifier';

function fmtPm25(x100: number): string {
  return `${(x100 / 100).toFixed(2)} ug/m3`;
}

function shortHex(hex: string, n = 10): string {
  if (hex.length <= n * 2 + 3) return hex;
  return `${hex.slice(0, n)}...${hex.slice(-n)}`;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('lab');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [verifierStatus, setVerifierStatus] = useState<VerifierStatusResponse | null>(null);
  const [presets, setPresets] = useState<DemoPreset[]>([]);
  const [policies, setPolicies] = useState<{ v1: ThresholdPolicy; v2: ThresholdPolicy } | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('committed-warning-v1');
  const [input, setInput] = useState<EvaluationInput | null>(null);

  const [evalResult, setEvalResult] = useState<EvalSuccessResponse | EvalErrorResponse | null>(null);
  const [busyEval, setBusyEval] = useState(false);
  const [busyAnchor, setBusyAnchor] = useState(false);
  const [writeToken, setWriteToken] = useState('');
  const [anchorBanner, setAnchorBanner] = useState<{ type: 'success' | 'error' | 'info'; text: string; url?: string | null } | null>(null);

  const [incidents, setIncidents] = useState<StoredIncident[]>([]);
  const [verLogs, setVerLogs] = useState<ProofVerificationLogEntry[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<StoredIncident | null>(null);
  const [onChainInspection, setOnChainInspection] = useState<unknown | null>(null);
  const [busyOnChain, setBusyOnChain] = useState(false);

  // Proof Console state
  const [proofTarget, setProofTarget] = useState<'router' | 'verifier' | 'registry'>('router');
  const [proofSealHex, setProofSealHex] = useState('');
  const [proofImageIdHex, setProofImageIdHex] = useState(
    'a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d'
  );
  const [proofJournalDigestHex, setProofJournalDigestHex] = useState(
    '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210'
  );
  const [proofIncidentIdHex, setProofIncidentIdHex] = useState(
    '02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561'
  );
  const [proofSendTx, setProofSendTx] = useState(false);
  const [busyVerify, setBusyVerify] = useState(false);
  const [verifyOutput, setVerifyOutput] = useState<{
    ok: boolean;
    message: string;
    txUrl?: string | null;
    raw?: string;
  } | null>(null);
  const [busyVerifierRefresh, setBusyVerifierRefresh] = useState(false);

  async function loadInitial() {
    try {
      const [h, p, inc] = await Promise.all([
        api.getHealth(),
        api.getPresets(),
        api.listIncidents(),
      ]);
      setHealth(h);
      setPresets(p.presets);
      setPolicies(p.policies);
      setIncidents(inc.incidents);
      setVerLogs(inc.verification_logs);
      if (p.presets.length > 0 && !input) {
        setInput(structuredClone(p.presets[0].input));
        setSelectedPresetId(p.presets[0].id);
      }
    } catch (err) {
      setAnchorBanner({ type: 'error', text: `Failed to reach AIRTRACE backend: ${String(err)}` });
    }
  }

  async function refreshVerifier() {
    setBusyVerifierRefresh(true);
    try {
      const vs = await api.getVerifierStatus();
      setVerifierStatus(vs);
    } finally {
      setBusyVerifierRefresh(false);
    }
  }

  async function refreshIncidents() {
    const inc = await api.listIncidents();
    setIncidents(inc.incidents);
    setVerLogs(inc.verification_logs);
  }

  useEffect(() => {
    void loadInitial();
  }, []);

  useEffect(() => {
    if (tab === 'verifier' && !verifierStatus) {
      void refreshVerifier();
    }
  }, [tab]);

  function selectPreset(preset: DemoPreset) {
    setSelectedPresetId(preset.id);
    setInput(structuredClone(preset.input));
    setEvalResult(null);
    setAnchorBanner(null);
  }

  function applyBuiltInPolicy(version: 'v1' | 'v2') {
    if (!input || !policies) return;
    setInput({ ...input, policy: structuredClone(policies[version]) });
    setEvalResult(null);
    setAnchorBanner(null);
  }

  async function handleEvaluate() {
    if (!input) return;
    setBusyEval(true);
    setAnchorBanner(null);
    try {
      const res = await api.evaluate(input);
      setEvalResult(res);
    } catch (err) {
      setEvalResult({ ok: false, error_code: 'NETWORK_ERROR', message: String(err) });
    } finally {
      setBusyEval(false);
    }
  }

  async function handleAnchor(anchorOnTestnet: boolean) {
    if (!input) return;
    setBusyAnchor(true);
    setAnchorBanner(null);
    try {
      const { status, body } = await api.createIncident(
        input,
        anchorOnTestnet,
        writeToken.trim() || undefined
      );
      if (status >= 200 && status < 300 && body.ok) {
        await refreshIncidents();
        const inc = body.incident as StoredIncident;
        setSelectedIncident(inc);
        if (anchorOnTestnet) {
          setAnchorBanner({
            type: 'success',
            text: `Anchored on Stellar Protocol 30 Testnet (status: AWAITING_GROTH16_PROOF — unproven commitment). Tx: ${body.tx_hash}`,
            url: body.explorer_url,
          });
        } else {
          setAnchorBanner({
            type: 'info',
            text: `Saved locally (${inc.incident_id_hex.slice(0, 12)}..., status: LOCAL_ONLY).`,
          });
        }
      } else {
        setAnchorBanner({
          type: 'error',
          text: body.message ?? `Submission failed (HTTP ${status})`,
        });
      }
    } catch (err) {
      setAnchorBanner({ type: 'error', text: String(err) });
    } finally {
      setBusyAnchor(false);
    }
  }

  async function handleInspectOnChain(inc: StoredIncident) {
    setSelectedIncident(inc);
    setOnChainInspection(null);
    setBusyOnChain(true);
    try {
      const resp = await api.getIncidentOnChain(inc.incident_id_hex);
      setOnChainInspection(resp.on_chain);
    } catch (err) {
      setOnChainInspection({ error: String(err) });
    } finally {
      setBusyOnChain(false);
    }
  }

  async function runNegativeVector(kind: 'obsolete-selector-router' | 'obsolete-selector-verifier' | 'forged-seal-320') {
    const oldSeal = `73c457ba${'00'.repeat(256)}`;
    const forged320Seal = `2f34b762${'00'.repeat(256)}`;
    const target = kind === 'obsolete-selector-verifier' ? 'verifier' : 'router';
    const seal = kind === 'forged-seal-320' ? forged320Seal : oldSeal;
    const imgId = '11'.repeat(32);
    const jDigest =
      selectedIncident?.journal_digest_hex ??
      '9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210';

    setProofTarget(target);
    setProofSealHex(seal);
    setProofImageIdHex(imgId);
    setProofJournalDigestHex(jDigest);
    setProofSendTx(false);

    await executeVerifyCall({
      target,
      seal_hex: seal,
      image_id_hex: imgId,
      journal_digest_hex: jDigest,
      sendTransaction: false,
    });
  }

  function loadVerifiedSampleProof() {
    setProofTarget('router');
    setProofSealHex(
      '2f34b7620477171e6b1c27ed343fd1faf17fa061c23a86780e28f656eec0e050dbdb99d0086dca8f83d7cc01a47ef47c30acc0ed926808d24956cd6f056d7dc223b25c2304d27ac07c8a6ea66347235bcaaba20247234acf7730c9c05efaef4048c8a2ef16aabe0e496d660c27b3a9df738d5e3290c100dc4342eb1bdba413749c9e15a629ead65c4241e4fca6b4fb116fa7fe60a8ca2403f7e0f067ebe5faede287882829532685828263a652aaa60ff5a4e921e8ab4e54b2d023beb28b99ae2a9d1ac7146af16c64f782f6373301e891222d0ee61de406ab0b7474a67c2b00f84588792b5d01dc57763dce9bdb260406eaab998ce51769de2dc8a45f9cd7d9407bca55'
    );
    setProofImageIdHex('a06a9a010aea4f1283ff4733892f21b2697c6346e5a4781d843ce74243012d3d');
    setProofJournalDigestHex('9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210');
    setProofIncidentIdHex('02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561');
    setProofSendTx(false);
    setVerifyOutput(null);
  }

  async function executeVerifyCall(payload: {
    target: 'router' | 'verifier' | 'registry';
    seal_hex: string;
    image_id_hex: string;
    journal_digest_hex: string;
    incident_id_hex?: string;
    sendTransaction: boolean;
  }) {
    setBusyVerify(true);
    setVerifyOutput(null);
    try {
      const { body } = await api.verifyProof({
        ...payload,
        writeToken: payload.sendTransaction ? writeToken.trim() || undefined : undefined,
      });
      await refreshIncidents();
      if (body.accepted) {
        setVerifyOutput({
          ok: true,
          message: `ACCEPTED by live Stellar Protocol 30 Testnet ${payload.target} (${body.target_contract_id})`,
          txUrl: body.explorer_url,
          raw: body.log?.raw_output,
        });
      } else {
        setVerifyOutput({
          ok: false,
          message: `REJECTED on-chain by live Stellar Testnet ${payload.target}: ${body.soroban_error ?? body.message}`,
          raw: body.log?.raw_output,
        });
      }
    } catch (err) {
      setVerifyOutput({ ok: false, message: String(err) });
    } finally {
      setBusyVerify(false);
    }
  }

  function updateReading(index: number, field: string, rawVal: string) {
    if (!input) return;
    const next = structuredClone(input);
    const r = next.dataset.readings[index];
    if (field === 'sensor_id') {
      r.sensor_id = rawVal;
    } else {
      const parsed = Number(rawVal);
      if (!Number.isNaN(parsed)) {
        (r as unknown as Record<string, number>)[field] = Math.trunc(parsed);
      }
    }
    setInput(next);
    setEvalResult(null);
  }

  function addReading() {
    if (!input) return;
    const next = structuredClone(input);
    const last = next.dataset.readings[next.dataset.readings.length - 1];
    next.dataset.readings.push({
      sensor_id: `AQ-STATION-0${next.dataset.readings.length + 1}`,
      timestamp_sec: (last?.timestamp_sec ?? 1766570400) + 300,
      lat_e6: last?.lat_e6 ?? 37774900,
      lon_e6: last?.lon_e6 ?? -122419400,
      pm25_ug_m3_x100: 3600,
    });
    setInput(next);
    setEvalResult(null);
  }

  function removeReading(idx: number) {
    if (!input || input.dataset.readings.length <= 1) return;
    const next = structuredClone(input);
    next.dataset.readings.splice(idx, 1);
    setInput(next);
    setEvalResult(null);
  }

  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">AT</div>
          <div>
            <h1>AIRTRACE RESPONSE</h1>
            <p>Deterministic PM2.5 Incident Intelligence · RISC Zero 3.2.0 Verifier on Stellar Protocol 30 Testnet</p>
          </div>
        </div>
        <div className="status-pills">
          <span className={`pill ${health?.testnet_rpc.healthy ? 'green' : 'red'}`}>
            <Activity size={13} />
            Stellar Testnet {health?.testnet_rpc.protocolVersion ? `Protocol ${health.testnet_rpc.protocolVersion}` : 'Checking...'}
            {health?.testnet_rpc.latestLedger ? ` · #${health.testnet_rpc.latestLedger}` : ''}
          </span>
          <span className="pill blue">
            <ShieldCheck size={13} />
            RISC Zero 3.2.0 · Selector 0x{health?.contracts.risc0SelectorHex ?? '2f34b762'}
          </span>
          <span className="pill amber">
            <Cpu size={13} />
            Zero Mock Proofs
          </span>
          {health?.runtime_security && (
            <span className={`pill ${health.runtime_security.signing_configured ? 'blue' : 'amber'}`}>
              {!health.runtime_security.signing_configured
                ? 'Read-Only & Simulate Mode'
                : health.runtime_security.write_auth_required
                  ? 'Write-Token Protected'
                  : 'Local Testnet Signing'}
            </span>
          )}
        </div>
      </header>

      <div className="honesty-banner">
        <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Cryptographic & Runtime Status:</strong> Deterministic evaluation executes the real{' '}
          <code>airtrace-core</code> Rust <code>#![no_std]</code> fixed-point engine (identical to the RISC Zero{' '}
          <code>3.2.0</code> guest), and the adapted BN254 Groth16 verifier stack (<code>0x2f34b762</code>, trusted
          setup <code>2026-12-01.1</code>) plus <code>AirtraceIncidentRegistry</code> are <strong>LIVE on Stellar
          Protocol 30 Testnet</strong> (Mainnet disabled). Expensive Groth16 proving runs strictly off-server —
          dev-mode and mock receipts are prohibited.
          {health?.runtime_security?.storage?.note ? ` ${health.runtime_security.storage.note}` : ''}
        </div>
      </div>

      {health?.runtime_security?.write_auth_required && health.runtime_security.signing_configured && (
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10, maxWidth: 460 }}>
          <label style={{ margin: 0, whiteSpace: 'nowrap' }}>Authorized Write Token (optional):</label>
          <input
            type="password"
            placeholder="X-Airtrace-Write-Token for signed Testnet tx"
            value={writeToken}
            onChange={(e) => setWriteToken(e.target.value)}
          />
        </div>
      )}

      <nav className="tabs">
        <button className={`tab-btn ${tab === 'lab' ? 'active' : ''}`} onClick={() => setTab('lab')}>
          <Activity size={16} /> 1. Telemetry & Policy Lab
        </button>
        <button className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          <Database size={16} /> 2. Incident Registry ({incidents.length})
        </button>
        <button className={`tab-btn ${tab === 'verifier' ? 'active' : ''}`} onClick={() => setTab('verifier')}>
          <ShieldCheck size={16} /> 3. Live Testnet Verifier & Security Console
        </button>
      </nav>

      {tab === 'lab' && input && (
        <div className="grid-2">
          <section className="card">
            <h2><FileCheck2 size={18} /> Environmental PM2.5 Telemetry Input</h2>
            <div className="preset-grid">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-card ${selectedPresetId === p.id ? 'selected' : ''}`}
                  onClick={() => selectPreset(p)}
                >
                  <strong>{p.label}</strong>
                  <span>{p.expectedOutcome}</span>
                </button>
              ))}
            </div>

            <div className="form-row">
              <div>
                <label>Dataset ID (ASCII 1..64)</label>
                <input
                  value={input.dataset.dataset_id}
                  onChange={(e) => {
                    setInput({ ...input, dataset: { ...input.dataset, dataset_id: e.target.value } });
                    setEvalResult(null);
                  }}
                />
              </div>
              <div>
                <label>Region Code (ASCII 1..32)</label>
                <input
                  value={input.dataset.region_code}
                  onChange={(e) => {
                    setInput({ ...input, dataset: { ...input.dataset, region_code: e.target.value } });
                    setEvalResult(null);
                  }}
                />
              </div>
            </div>

            <h3>Versioned Threshold Policy (Fixed-Point ug/m3 x100)</h3>
            <div className="btn-row" style={{ marginTop: 0, marginBottom: 10 }}>
              <button
                type="button"
                className={`btn sm ${input.policy.policy_version === 1 ? 'primary' : ''}`}
                onClick={() => applyBuiltInPolicy('v1')}
              >
                Policy v1 (Adv 15 / Warn 35 / Crit 75 · min 2)
              </button>
              <button
                type="button"
                className={`btn sm ${input.policy.policy_version === 2 ? 'primary' : ''}`}
                onClick={() => applyBuiltInPolicy('v2')}
              >
                Policy v2 (Adv 12 / Warn 25 / Crit 55 · min 1)
              </button>
            </div>

            <div className="form-row">
              <div>
                <label>Policy Version</label>
                <input
                  type="number"
                  value={input.policy.policy_version}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, policy_version: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Advisory (x100)</label>
                <input
                  type="number"
                  value={input.policy.advisory_x100}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, advisory_x100: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Warning (x100)</label>
                <input
                  type="number"
                  value={input.policy.warning_x100}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, warning_x100: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Critical (x100)</label>
                <input
                  type="number"
                  value={input.policy.critical_x100}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, critical_x100: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Min Exceedances</label>
                <input
                  type="number"
                  value={input.policy.min_exceedance_count}
                  onChange={(e) =>
                    setInput({
                      ...input,
                      policy: { ...input.policy, min_exceedance_count: Number(e.target.value) },
                    })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Sensor Readings ({input.dataset.readings.length})</h3>
              <button type="button" className="btn sm" onClick={addReading}>
                <Plus size={14} /> Add Reading
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Sensor ID</th>
                    <th>Timestamp (UTC sec)</th>
                    <th>PM2.5 (x100)</th>
                    <th>Value</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {input.dataset.readings.map((r, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          value={r.sensor_id}
                          onChange={(e) => updateReading(idx, 'sensor_id', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={r.timestamp_sec}
                          onChange={(e) => updateReading(idx, 'timestamp_sec', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={r.pm25_ug_m3_x100}
                          onChange={(e) => updateReading(idx, 'pm25_ug_m3_x100', e.target.value)}
                        />
                      </td>
                      <td className="mono">{fmtPm25(r.pm25_ug_m3_x100)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn sm danger"
                          onClick={() => removeReading(idx)}
                          disabled={input.dataset.readings.length <= 1}
                          title="Remove reading"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="btn-row">
              <button type="button" className="btn primary" onClick={handleEvaluate} disabled={busyEval}>
                <Cpu size={15} /> {busyEval ? 'Running Rust airtrace-core...' : 'Evaluate Deterministically (Rust)'}
              </button>
              <button
                type="button"
                className="btn success"
                onClick={() => handleAnchor(true)}
                disabled={busyAnchor}
              >
                <ShieldCheck size={15} />
                {busyAnchor ? 'Submitting to Stellar Testnet...' : 'Anchor Commitment on Stellar Testnet'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => handleAnchor(false)}
                disabled={busyAnchor}
              >
                Save Local Only
              </button>
            </div>

            {anchorBanner && (
              <div className={`alert ${anchorBanner.type}`}>
                {anchorBanner.text}
                {anchorBanner.url && (
                  <div style={{ marginTop: 6 }}>
                    <a href={anchorBanner.url} target="_blank" rel="noreferrer">
                      View live transaction on Stellar Expert <ExternalLink size={13} />
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="card">
            <h2><Cpu size={18} /> Deterministic Rust Output & Canonical Journal</h2>
            {!evalResult && (
              <div className="alert info">
                Click <strong>Evaluate Deterministically (Rust)</strong> to execute the compiled{' '}
                <code>airtrace-eval</code> binary (<code>airtrace-core #![no_std]</code> fixed-point engine) and
                inspect the canonical 123-byte <code>ATJRNLV1</code> journal, SHA-256 dataset/policy commitments, and
                exact threshold exceedances.
              </div>
            )}

            {evalResult && !evalResult.ok && (
              <div className="alert error">
                <strong><XCircle size={15} /> Validation Rejected ({evalResult.error_code})</strong>
                <div style={{ marginTop: 6 }}>{evalResult.message}</div>
              </div>
            )}

            {evalResult && evalResult.ok && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span className={`severity-badge sev-${evalResult.journal.severity}`}>
                    Severity: {evalResult.journal.severity.toUpperCase()}
                    {evalResult.journal.incident_triggered ? ' (INCIDENT TRIGGERED)' : ' (NO ALERT)'}
                  </span>
                  <span className="pill amber">Unproven Deterministic Output</span>
                </div>

                <div className="metric-grid">
                  <div className="metric-box">
                    <div className="label">Mean PM2.5 (floor)</div>
                    <div className="value">{fmtPm25(evalResult.journal.mean_pm25_x100)}</div>
                  </div>
                  <div className="metric-box">
                    <div className="label">Peak PM2.5</div>
                    <div className="value">{fmtPm25(evalResult.journal.max_pm25_x100)}</div>
                  </div>
                  <div className="metric-box">
                    <div className="label">Exceedances (A / W / C)</div>
                    <div className="value">
                      {evalResult.journal.advisory_exceedances} / {evalResult.journal.warning_exceedances} /{' '}
                      {evalResult.journal.critical_exceedances}
                    </div>
                  </div>
                </div>

                <div className="kv-list">
                  <div className="kv-item">
                    <div className="k">Deterministic Incident ID (SHA-256 domain-separated)</div>
                    <div className="v">{evalResult.incident_id_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Dataset Commitment (AIRTRACE.PM25.DATASET.V1)</div>
                    <div className="v">{evalResult.dataset_commitment_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Policy Commitment (AIRTRACE.PM25.POLICY.V1 · v{evalResult.journal.policy_version})</div>
                    <div className="v">{evalResult.policy_commitment_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Journal Digest — SHA-256(123-byte ATJRNLV1) expected by Soroban Verifier</div>
                    <div className="v">{evalResult.journal_digest_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Canonical 123-Byte Journal Hex (ATJRNLV1)</div>
                    <div className="v">{evalResult.canonical_journal_hex}</div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'history' && (
        <div className="grid-2">
          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2><Database size={18} /> Incident Records & On-Chain Anchors</h2>
              <button type="button" className="btn sm" onClick={refreshIncidents}>
                <RefreshCw size={13} /> Refresh
              </button>
            </div>
            {incidents.length === 0 ? (
              <div className="alert info">
                No incidents recorded yet. Go to <strong>Telemetry & Policy Lab</strong> to evaluate and anchor a
                PM2.5 incident on Stellar Protocol 30 Testnet.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Dataset / Region</th>
                      <th>Severity</th>
                      <th>Peak</th>
                      <th>Proof Status</th>
                      <th>Stellar Testnet</th>
                    </tr>
                  </thead>
                  <tbody>
                    {incidents.map((inc) => (
                      <tr
                        key={inc.incident_id_hex}
                        onClick={() => handleInspectOnChain(inc)}
                        style={{
                          cursor: 'pointer',
                          background:
                            selectedIncident?.incident_id_hex === inc.incident_id_hex
                              ? 'rgba(56, 189, 248, 0.1)'
                              : undefined,
                        }}
                      >
                        <td>
                          <strong>{inc.dataset_id}</strong>
                          <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                            {inc.region_code} · Policy v{inc.policy_version}
                          </div>
                        </td>
                        <td>
                          <span className={`severity-badge sev-${inc.severity}`}>{inc.severity}</span>
                        </td>
                        <td className="mono">{fmtPm25(inc.max_pm25_x100)}</td>
                        <td>
                          {inc.proof_status === 'VERIFIED_GROTH16' ? (
                            <span className="pill green">Verified Groth16</span>
                          ) : inc.proof_status === 'AWAITING_GROTH16_PROOF' ? (
                            <span className="pill amber">Awaiting Groth16 Proof</span>
                          ) : (
                            <span className="pill">Local Only</span>
                          )}
                        </td>
                        <td>
                          {inc.anchor_explorer_url ? (
                            <a
                              href={inc.anchor_explorer_url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {shortHex(inc.anchor_tx_hash ?? '', 6)} <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span style={{ color: 'var(--muted)' }}>—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <h2><FileCheck2 size={18} /> Incident Evidence & Live Soroban Inspection</h2>
            {!selectedIncident ? (
              <div className="alert info">Select an incident row on the left to inspect commitments and query live Stellar Testnet state.</div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong>{selectedIncident.dataset_id}</strong>
                  <span className={`severity-badge sev-${selectedIncident.severity}`}>{selectedIncident.severity}</span>
                </div>
                <div className="kv-list">
                  <div className="kv-item">
                    <div className="k">Incident ID</div>
                    <div className="v">{selectedIncident.incident_id_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Journal Digest (SHA-256)</div>
                    <div className="v">{selectedIncident.journal_digest_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Dataset Commitment</div>
                    <div className="v">{selectedIncident.dataset_commitment_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Policy Commitment (v{selectedIncident.policy_version})</div>
                    <div className="v">{selectedIncident.policy_commitment_hex}</div>
                  </div>
                  <div className="kv-item">
                    <div className="k">Proof Status (Honest Classification)</div>
                    <div className="v">
                      {selectedIncident.proof_status}
                      {selectedIncident.anchor_tx_hash ? ` · Anchor Tx: ${selectedIncident.anchor_tx_hash}` : ''}
                    </div>
                  </div>
                </div>

                <h3>Live On-Chain State (`AirtraceIncidentRegistry.get_incident`)</h3>
                {busyOnChain ? (
                  <div className="alert info">Querying Stellar Protocol 30 Testnet RPC...</div>
                ) : onChainInspection ? (
                  <pre
                    className="mono"
                    style={{
                      background: '#0d1522',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      overflowX: 'auto',
                      maxHeight: 240,
                    }}
                  >
                    {JSON.stringify(onChainInspection, null, 2)}
                  </pre>
                ) : (
                  <div className="alert info">Not anchored on-chain (or click row to refresh).</div>
                )}

                <div className="btn-row">
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => {
                      setProofTarget('registry');
                      setProofIncidentIdHex(selectedIncident.incident_id_hex);
                      setProofJournalDigestHex(selectedIncident.journal_digest_hex);
                      setTab('verifier');
                    }}
                  >
                    Attach Real Groth16 Proof in Console
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'verifier' && (
        <div className="grid-2">
          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2><ShieldCheck size={18} /> Live Stellar Protocol 30 Verifier Stack</h2>
              <button type="button" className="btn sm" onClick={refreshVerifier} disabled={busyVerifierRefresh}>
                <RefreshCw size={13} /> {busyVerifierRefresh ? 'Querying RPC...' : 'Query Live On-Chain'}
              </button>
            </div>

            {health && (
              <div className="kv-list">
                {[
                  ['TimelockController (Governance Owner)', health.contracts.timelockId],
                  ['RiscZeroVerifierRouter (Selector Dispatch)', health.contracts.routerId],
                  ['RiscZeroVerifierEmergencyStop (Guardian)', health.contracts.emergencyStopId],
                  ['RiscZeroGroth16Verifier (RISC Zero 3.2.0 / 0x2f34b762)', health.contracts.groth16VerifierId],
                  ['AirtraceIncidentRegistry (App Contract)', health.contracts.incidentRegistryId],
                ].map(([label, cid]) => (
                  <div className="kv-item" key={label}>
                    <div className="k">{label}</div>
                    <div className="v">
                      {cid !== 'PENDING_DEPLOY' ? (
                        <a href={`${explorer}/contract/${cid}`} target="_blank" rel="noreferrer">
                          {cid} <ExternalLink size={12} />
                        </a>
                      ) : (
                        cid
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {verifierStatus && (
              <div className="alert success">
                <strong><CheckCircle2 size={15} /> Live On-Chain RPC Verification ({verifierStatus.live_on_chain.checkedAt})</strong>
                <div className="mono" style={{ marginTop: 6 }}>
                  Groth16Verifier.selector() = 0x{verifierStatus.live_on_chain.selectorHex ?? '—'}
                  <br />
                  Groth16Verifier.version() = {verifierStatus.live_on_chain.version ?? '—'}
                  <br />
                  Router.get_verifier_by_selector(0x2f34b762) ={' '}
                  {verifierStatus.live_on_chain.routerTargetForSelector ?? '—'}
                  <br />
                  IncidentRegistry.incident_count() ={' '}
                  {verifierStatus.live_on_chain.registryIncidentCount ?? '—'}
                </div>
              </div>
            )}

            <h3>Live On-Chain Security Rejection Tests (Real Testnet RPC)</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 0 }}>
              Execute real Soroban contract simulations against our deployed Testnet contracts to prove vulnerable
              RISC Zero <code>&lt;= 3.1.0</code> selectors and forged BN254 seals are cryptographically rejected.
            </p>
            <div className="btn-row">
              <button
                type="button"
                className="btn danger sm"
                disabled={busyVerify}
                onClick={() => runNegativeVector('obsolete-selector-router')}
              >
                <ShieldAlert size={14} /> Test Vulnerable Selector 0x73c457ba (Router)
              </button>
              <button
                type="button"
                className="btn danger sm"
                disabled={busyVerify}
                onClick={() => runNegativeVector('obsolete-selector-verifier')}
              >
                <ShieldAlert size={14} /> Test Vulnerable Selector 0x73c457ba (Direct Verifier)
              </button>
              <button
                type="button"
                className="btn danger sm"
                disabled={busyVerify}
                onClick={() => runNegativeVector('forged-seal-320')}
              >
                <ShieldAlert size={14} /> Test Forged 0x2f34b762 Seal (InvalidProof)
              </button>
            </div>
          </section>

          <section className="card">
            <h2><FileCheck2 size={18} /> Submit Real RISC Zero 3.2.0 Groth16 Proof</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 0 }}>
              Paste a genuine 260-byte Groth16 seal produced by <code>airtrace-host</code> on a remote Linux{' '}
              <code>x86_64</code> AVX2+ prover (<code>2026-12-01.1</code>, prefix <code>2f34b762</code>) to verify
              against live Stellar Protocol 30 Testnet contracts.
            </p>

            <div className="form-row">
              <div>
                <label>Target Contract</label>
                <select
                  value={proofTarget}
                  onChange={(e) => setProofTarget(e.target.value as 'router' | 'verifier' | 'registry')}
                >
                  <option value="router">RiscZeroVerifierRouter.verify()</option>
                  <option value="verifier">RiscZeroGroth16Verifier.verify()</option>
                  <option value="registry">AirtraceIncidentRegistry.attach_verified_proof()</option>
                </select>
              </div>
              <div>
                <label>Execution Mode</label>
                <select
                  value={proofSendTx ? 'send' : 'sim'}
                  onChange={(e) => setProofSendTx(e.target.value === 'send')}
                >
                  <option value="sim">Simulate on Testnet RPC (--send=no)</option>
                  <option value="send">Submit Signed Testnet Transaction (--send=yes)</option>
                </select>
              </div>
            </div>

            {proofTarget === 'registry' && (
              <div style={{ marginBottom: 10 }}>
                <label>Anchored Incident ID (64 hex chars)</label>
                <input
                  className="mono"
                  value={proofIncidentIdHex}
                  onChange={(e) => setProofIncidentIdHex(e.target.value)}
                  placeholder="64-character hex incident_id"
                />
              </div>
            )}

            <div style={{ marginBottom: 10 }}>
              <label>260-Byte Groth16 Seal Hex (520 hex chars, prefix 2f34b762)</label>
              <textarea
                rows={3}
                className="mono"
                value={proofSealHex}
                onChange={(e) => setProofSealHex(e.target.value.trim())}
                placeholder="2f34b762..."
              />
            </div>

            <div className="form-row">
              <div>
                <label>Guest Image ID (32 bytes / 64 hex)</label>
                <input
                  className="mono"
                  value={proofImageIdHex}
                  onChange={(e) => setProofImageIdHex(e.target.value.trim())}
                />
              </div>
              <div>
                <label>Journal Digest (SHA-256 / 64 hex)</label>
                <input
                  className="mono"
                  value={proofJournalDigestHex}
                  onChange={(e) => setProofJournalDigestHex(e.target.value.trim())}
                />
              </div>
            </div>

            <div className="btn-row">
              <button
                type="button"
                className="btn success sm"
                disabled={busyVerify}
                onClick={loadVerifiedSampleProof}
              >
                <CheckCircle2 size={14} /> Load Genuine Verified RISC Zero 3.2.0 Proof (Run 51934505275)
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busyVerify || !proofSealHex}
                onClick={() =>
                  executeVerifyCall({
                    target: proofTarget,
                    seal_hex: proofSealHex,
                    image_id_hex: proofImageIdHex,
                    journal_digest_hex: proofJournalDigestHex,
                    incident_id_hex: proofTarget === 'registry' ? proofIncidentIdHex : undefined,
                    sendTransaction: proofSendTx,
                  })
                }
              >
                <ShieldCheck size={15} /> {busyVerify ? 'Invoking Stellar Testnet...' : 'Verify on Stellar Testnet'}
              </button>
            </div>

            {verifyOutput && (
              <div className={`alert ${verifyOutput.ok ? 'success' : 'error'}`}>
                <strong>{verifyOutput.message}</strong>
                {verifyOutput.txUrl && (
                  <div style={{ marginTop: 6 }}>
                    <a href={verifyOutput.txUrl} target="_blank" rel="noreferrer">
                      View Transaction on Stellar Expert <ExternalLink size={12} />
                    </a>
                  </div>
                )}
                {verifyOutput.raw && (
                  <pre className="mono" style={{ marginTop: 8, whiteSpace: 'pre-wrap', fontSize: '0.73rem' }}>
                    {verifyOutput.raw.slice(0, 700)}
                  </pre>
                )}
              </div>
            )}

            {verLogs.length > 0 && (
              <>
                <h3>Recent Live On-Chain Verification Attempts ({verLogs.length})</h3>
                <table>
                  <thead>
                    <tr>
                      <th>Target</th>
                      <th>Selector</th>
                      <th>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {verLogs.slice(0, 6).map((l) => (
                      <tr key={l.id}>
                        <td>{l.target}</td>
                        <td className="mono">0x{l.selector_hex}</td>
                        <td>
                          {l.accepted ? (
                            <span className="pill green">Accepted</span>
                          ) : (
                            <span className="pill red">{l.soroban_error ?? 'Rejected'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
