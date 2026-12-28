import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  ExternalLink,
  FlaskConical,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import {
  api,
  DemoPreset,
  EvalErrorResponse,
  EvalSuccessResponse,
  EvaluationInput,
  fmtPm25,
} from '../api';
import { Pm25TelemetryChart } from '../components/Pm25TelemetryChart';

export function TelemetryLabPage() {
  const { health, presets, policies, writeToken, setWriteToken, refreshIncidents } = useAirtrace();
  const [selectedPresetId, setSelectedPresetId] = useState('committed-warning-v1');
  const [input, setInput] = useState<EvaluationInput | null>(null);
  const [evalResult, setEvalResult] = useState<EvalSuccessResponse | EvalErrorResponse | null>(null);
  const [busyEval, setBusyEval] = useState(false);
  const [busyAnchor, setBusyAnchor] = useState(false);
  const [banner, setBanner] = useState<{ type: 'emerald' | 'red' | 'cyan'; text: string; url?: string | null; id?: string } | null>(null);

  useEffect(() => {
    if (!input && presets.length > 0) {
      setInput(structuredClone(presets[0].input));
      setSelectedPresetId(presets[0].id);
    }
  }, [presets, input]);

  function selectPreset(p: DemoPreset) {
    setSelectedPresetId(p.id);
    setInput(structuredClone(p.input));
    setEvalResult(null);
    setBanner(null);
  }

  function applyPolicy(ver: 'v1' | 'v2') {
    if (!input || !policies) return;
    setInput({ ...input, policy: structuredClone(policies[ver]) });
    setEvalResult(null);
    setBanner(null);
  }

  async function handleEvaluate() {
    if (!input) return;
    setBusyEval(true);
    setBanner(null);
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
    setBanner(null);
    try {
      const { status, body } = await api.createIncident(
        input,
        anchorOnTestnet,
        writeToken.trim() || undefined
      );
      if (status >= 200 && status < 300 && body.ok) {
        await refreshIncidents(false);
        if (anchorOnTestnet) {
          setBanner({
            type: 'emerald',
            text: `Anchored on Stellar Protocol 30 Testnet (status: AWAITING_GROTH16_PROOF — unproven deterministic commitment). Tx: ${body.tx_hash}`,
            url: body.explorer_url,
            id: body.incident?.incident_id_hex,
          });
        } else {
          setBanner({
            type: 'cyan',
            text: `Saved to local session cache (status: LOCAL_ONLY). Incident ID: ${body.incident?.incident_id_hex}`,
            id: body.incident?.incident_id_hex,
          });
        }
      } else {
        setBanner({ type: 'red', text: body.message ?? `Submission failed (HTTP ${status})` });
      }
    } catch (err) {
      setBanner({ type: 'red', text: String(err) });
    } finally {
      setBusyAnchor(false);
    }
  }

  function updateReading(idx: number, field: string, raw: string) {
    if (!input) return;
    const next = structuredClone(input);
    const r = next.dataset.readings[idx];
    if (field === 'sensor_id') {
      r.sensor_id = raw;
    } else {
      const n = Number(raw);
      if (!Number.isNaN(n)) (r as unknown as Record<string, number>)[field] = Math.trunc(n);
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

  if (!input) return <div className="callout">Loading telemetry presets...</div>;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Deterministic Rust #![no_std] Engine</div>
          <h1 className="page-title">Telemetry Laboratory</h1>
          <p className="page-desc">
            Construct or modify PM2.5 sensor batches, run native fixed-point Rust evaluation (identical to
            the RISC Zero 3.2.0 guest), inspect 123-byte <code>ATJRNLV1</code> commitments, and anchor on Stellar Testnet.
          </p>
        </div>
      </div>

      <div className="grid-asymmetric">
        <section className="card stack" style={{ gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2><FlaskConical size={17} /> Dataset &amp; Sensor Readings</h2>
            <span className="pill">Demonstration Inputs</span>
          </div>

          <div className="preset-grid">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-btn ${selectedPresetId === p.id ? 'selected' : ''}`}
                onClick={() => selectPreset(p)}
              >
                <strong>{p.label}</strong>
                <span>{p.expectedOutcome}</span>
              </button>
            ))}
          </div>

          <div className="form-grid">
            <div>
              <label>Dataset ID</label>
              <input
                value={input.dataset.dataset_id}
                onChange={(e) => {
                  setInput({ ...input, dataset: { ...input.dataset, dataset_id: e.target.value } });
                  setEvalResult(null);
                }}
              />
            </div>
            <div>
              <label>Region Code</label>
              <input
                value={input.dataset.region_code}
                onChange={(e) => {
                  setInput({ ...input, dataset: { ...input.dataset, region_code: e.target.value } });
                  setEvalResult(null);
                }}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ margin: 0 }}>Threshold Policy (ug/m3 x100)</h3>
              <div className="btn-row">
                <button
                  type="button"
                  className={`btn sm ${input.policy.policy_version === 1 ? 'primary' : ''}`}
                  onClick={() => applyPolicy('v1')}
                >
                  Policy v1 (15 / 35 / 75 · min 2)
                </button>
                <button
                  type="button"
                  className={`btn sm ${input.policy.policy_version === 2 ? 'primary' : ''}`}
                  onClick={() => applyPolicy('v2')}
                >
                  Policy v2 (12 / 25 / 55 · min 1)
                </button>
              </div>
            </div>
            <div className="form-grid">
              <div>
                <label>Version</label>
                <input
                  type="number"
                  value={input.policy.policy_version}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, policy_version: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Advisory</label>
                <input
                  type="number"
                  value={input.policy.advisory_x100}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, advisory_x100: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Warning</label>
                <input
                  type="number"
                  value={input.policy.warning_x100}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, warning_x100: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Critical</label>
                <input
                  type="number"
                  value={input.policy.critical_x100}
                  onChange={(e) =>
                    setInput({ ...input, policy: { ...input.policy, critical_x100: Number(e.target.value) } })
                  }
                />
              </div>
              <div>
                <label>Min Count</label>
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
          </div>

          <Pm25TelemetryChart readings={input.dataset.readings} policy={input.policy} />

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h3 style={{ margin: 0 }}>Readings Table ({input.dataset.readings.length})</h3>
              <button type="button" className="btn sm" onClick={addReading}>
                <Plus size={13} /> Add Reading
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Sensor ID</th>
                    <th>Timestamp (UTC sec)</th>
                    <th>PM2.5 (x100)</th>
                    <th>Display</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {input.dataset.readings.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <input value={r.sensor_id} onChange={(e) => updateReading(i, 'sensor_id', e.target.value)} />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={r.timestamp_sec}
                          onChange={(e) => updateReading(i, 'timestamp_sec', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={r.pm25_ug_m3_x100}
                          onChange={(e) => updateReading(i, 'pm25_ug_m3_x100', e.target.value)}
                        />
                      </td>
                      <td className="mono">{fmtPm25(r.pm25_ug_m3_x100)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn sm danger"
                          disabled={input.dataset.readings.length <= 1}
                          onClick={() => removeReading(i)}
                          aria-label="Remove reading"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {health?.runtime_security?.write_auth_required && health.runtime_security.signing_configured && (
            <div>
              <label>Authorized Write Token (required for signed Testnet anchoring)</label>
              <input
                type="password"
                value={writeToken}
                onChange={(e) => setWriteToken(e.target.value)}
                placeholder="X-Airtrace-Write-Token"
              />
            </div>
          )}

          <div className="btn-row">
            <button type="button" className="btn primary" onClick={handleEvaluate} disabled={busyEval}>
              <Cpu size={15} /> {busyEval ? 'Executing Rust airtrace-eval...' : 'Evaluate Deterministically (Rust)'}
            </button>
            <button
              type="button"
              className="btn emerald"
              onClick={() => handleAnchor(true)}
              disabled={busyAnchor}
            >
              <ShieldCheck size={15} /> {busyAnchor ? 'Anchoring...' : 'Anchor Commitment on Stellar Testnet'}
            </button>
            <button type="button" className="btn" onClick={() => handleAnchor(false)} disabled={busyAnchor}>
              Save Local Only
            </button>
          </div>

          {banner && (
            <div className={`callout ${banner.type}`}>
              <div>
                <div>{banner.text}</div>
                <div className="btn-row" style={{ marginTop: 8 }}>
                  {banner.url && (
                    <a href={banner.url} target="_blank" rel="noreferrer" className="btn sm">
                      Stellar Expert Tx <ExternalLink size={12} />
                    </a>
                  )}
                  {banner.id && (
                    <Link to={`/incidents/${banner.id}`} className="btn sm primary">
                      Open in Incident Explorer
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="card stack" style={{ gap: 14 }}>
          <h2><Cpu size={17} /> Deterministic Rust Output &amp; Commitments</h2>
          {!evalResult && (
            <div className="callout cyan">
              <div>
                Run <strong>Evaluate Deterministically (Rust)</strong> to execute the compiled{' '}
                <code>airtrace-eval</code> binary and inspect exact fixed-point outputs and SHA-256
                commitments.
              </div>
            </div>
          )}

          {evalResult && !evalResult.ok && (
            <div className="callout red">
              <XCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Validation Rejected ({evalResult.error_code})</strong>
                <div style={{ marginTop: 4 }}>{evalResult.message}</div>
              </div>
            </div>
          )}

          {evalResult && evalResult.ok && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className={`sev-badge sev-${evalResult.journal.severity}`}>
                  {evalResult.journal.severity} {evalResult.journal.incident_triggered ? '· Incident Triggered' : '· No Alert'}
                </span>
                <span className="pill amber">Unproven Local Rust Output</span>
              </div>

              <div className="grid-3">
                <div className="stat-card">
                  <div className="stat-label">Mean PM2.5</div>
                  <div className="stat-value mono">{fmtPm25(evalResult.journal.mean_pm25_x100)}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Peak PM2.5</div>
                  <div className="stat-value mono">{fmtPm25(evalResult.journal.max_pm25_x100)}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Exceedances A/W/C</div>
                  <div className="stat-value mono">
                    {evalResult.journal.advisory_exceedances} / {evalResult.journal.warning_exceedances} /{' '}
                    {evalResult.journal.critical_exceedances}
                  </div>
                </div>
              </div>

              <div className="kv-list">
                <div className="kv-row">
                  <div className="kv-label"><span>Deterministic Incident ID</span><span>32 bytes</span></div>
                  <div className="kv-val">{evalResult.incident_id_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Dataset Commitment (AIRTRACE.PM25.DATASET.V1)</span><span>SHA-256</span></div>
                  <div className="kv-val">{evalResult.dataset_commitment_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Policy Commitment (v{evalResult.journal.policy_version})</span><span>SHA-256</span></div>
                  <div className="kv-val">{evalResult.policy_commitment_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Journal Digest (Soroban Verifier Public Input)</span><span>SHA-256</span></div>
                  <div className="kv-val">{evalResult.journal_digest_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Canonical ATJRNLV1 Journal Hex</span><span>{evalResult.canonical_journal_len} bytes</span></div>
                  <div className="kv-val">{evalResult.canonical_journal_hex}</div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
