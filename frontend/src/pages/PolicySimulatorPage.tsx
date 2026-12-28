import React, { useEffect, useState } from 'react';
import { CheckCircle2, Scale, Shuffle } from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { api, ComparePoliciesResponse, EvaluationInput, ThresholdPolicy, fmtPm25 } from '../api';
import { Pm25TelemetryChart } from '../components/Pm25TelemetryChart';

export function PolicySimulatorPage() {
  const { presets, policies } = useAirtrace();
  const [selectedPresetId, setSelectedPresetId] = useState('committed-warning-v1');
  const [dataset, setDataset] = useState<EvaluationInput['dataset'] | null>(null);
  const [policyA, setPolicyA] = useState<ThresholdPolicy | null>(null);
  const [policyB, setPolicyB] = useState<ThresholdPolicy | null>(null);
  const [result, setResult] = useState<ComparePoliciesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!dataset && presets.length > 0 && policies) {
      setDataset(structuredClone(presets[0].input.dataset));
      setPolicyA(structuredClone(policies.v1));
      setPolicyB(structuredClone(policies.v2));
    }
  }, [presets, policies, dataset]);

  async function runCompare() {
    if (!dataset || !policyA || !policyB) return;
    setBusy(true);
    setError(null);
    try {
      const resp = await api.comparePolicies({ dataset, policyA, policyB });
      if (resp.ok) {
        setResult(resp);
      } else {
        setResult(null);
        setError(resp.message);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (dataset && policyA && policyB && !result && !busy) {
      void runCompare();
    }
  }, [dataset, policyA, policyB]);

  if (!dataset || !policyA || !policyB) {
    return <div className="callout">Loading policy definitions...</div>;
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Deterministic Governance &amp; Rule Versioning</div>
          <h1 className="page-title">Policy Simulator</h1>
          <p className="page-desc">
            Evaluate the exact same PM2.5 dataset under two versioned threshold policies via real Rust{' '}
            <code>airtrace-core</code>. Observe how <code>dataset_commitment</code> stays bit-identical
            while <code>policy_commitment</code> and <code>journal_digest</code> change deterministically.
          </p>
        </div>
        <button type="button" className="btn primary" onClick={runCompare} disabled={busy}>
          <Shuffle size={15} /> {busy ? 'Running Rust Comparison...' : 'Run Policy Comparison'}
        </button>
      </div>

      <section className="card">
        <div className="card-header">
          <h2>Select Telemetry Dataset</h2>
          <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
            {dataset.dataset_id} · {dataset.region_code} ({dataset.readings.length} readings)
          </span>
        </div>
        <div className="btn-row">
          {presets
            .filter(
              (p, idx, arr) =>
                p.id !== 'invalid-non-monotonic' &&
                arr.findIndex((o) => o.input.dataset.dataset_id === p.input.dataset.dataset_id) ===
                  idx
            )
            .map((p) => (
              <button
                key={p.id}
                type="button"
                className={`btn sm ${selectedPresetId === p.id ? 'primary' : ''}`}
                onClick={() => {
                  setSelectedPresetId(p.id);
                  setDataset(structuredClone(p.input.dataset));
                  setResult(null);
                }}
              >
                {p.input.dataset.region_code} · {p.input.dataset.dataset_id}
              </button>
            ))}
        </div>
      </section>

      <div className="grid-2">
        {[
          { label: 'Policy A (Baseline)', policy: policyA, setPolicy: setPolicyA, out: result?.resultA },
          { label: 'Policy B (Candidate)', policy: policyB, setPolicy: setPolicyB, out: result?.resultB },
        ].map(({ label, policy, setPolicy, out }) => (
          <section className="card stack" style={{ gap: 12 }} key={label}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2><Scale size={16} /> {label} (v{policy.policy_version})</h2>
              {out && <span className={`sev-badge sev-${out.journal.severity}`}>{out.journal.severity}</span>}
            </div>
            <div className="form-grid">
              <div>
                <label>Version</label>
                <input
                  type="number"
                  value={policy.policy_version}
                  onChange={(e) => setPolicy({ ...policy, policy_version: Number(e.target.value) })}
                />
              </div>
              <div>
                <label>Advisory (x100)</label>
                <input
                  type="number"
                  value={policy.advisory_x100}
                  onChange={(e) => setPolicy({ ...policy, advisory_x100: Number(e.target.value) })}
                />
              </div>
              <div>
                <label>Warning (x100)</label>
                <input
                  type="number"
                  value={policy.warning_x100}
                  onChange={(e) => setPolicy({ ...policy, warning_x100: Number(e.target.value) })}
                />
              </div>
              <div>
                <label>Critical (x100)</label>
                <input
                  type="number"
                  value={policy.critical_x100}
                  onChange={(e) => setPolicy({ ...policy, critical_x100: Number(e.target.value) })}
                />
              </div>
              <div>
                <label>Min Count</label>
                <input
                  type="number"
                  value={policy.min_exceedance_count}
                  onChange={(e) => setPolicy({ ...policy, min_exceedance_count: Number(e.target.value) })}
                />
              </div>
            </div>
            <Pm25TelemetryChart readings={dataset.readings} policy={policy} title={`${label} Threshold Profile`} />
            {out && (
              <div className="kv-list">
                <div className="kv-row">
                  <div className="kv-label"><span>Exceedances (Adv / Warn / Crit)</span><span>Mean {fmtPm25(out.journal.mean_pm25_x100)}</span></div>
                  <div className="kv-val">
                    {out.journal.advisory_exceedances} / {out.journal.warning_exceedances} / {out.journal.critical_exceedances}
                  </div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Policy Commitment</span><span>SHA-256</span></div>
                  <div className="kv-val">{out.policy_commitment_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Journal Digest</span><span>SHA-256</span></div>
                  <div className="kv-val">{out.journal_digest_hex}</div>
                </div>
              </div>
            )}
          </section>
        ))}
      </div>

      {error && <div className="callout red">{error}</div>}

      {result && (
        <section className="card">
          <h2><CheckCircle2 size={17} color="#10b981" /> Cryptographic Policy Delta Proof</h2>
          <div className="grid-4" style={{ marginTop: 12 }}>
            <div className="stat-card">
              <div className="stat-label">Dataset Commitment</div>
              <div className="stat-value" style={{ color: 'var(--emerald)', fontSize: '1rem' }}>
                {result.comparison.dataset_commitment_identical ? 'BIT-IDENTICAL' : 'DIFFERENT'}
              </div>
              <div className="stat-sub">Same input telemetry proven</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Policy Commitment</div>
              <div className="stat-value" style={{ color: 'var(--cyan)', fontSize: '1rem' }}>
                {result.comparison.policy_commitment_changed ? 'CHANGED' : 'IDENTICAL'}
              </div>
              <div className="stat-sub">Cryptographically binds rule version</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Journal Digest</div>
              <div className="stat-value" style={{ color: 'var(--amber)', fontSize: '1rem' }}>
                {result.comparison.journal_digest_changed ? 'CHANGED' : 'IDENTICAL'}
              </div>
              <div className="stat-sub">Prevents cross-policy proof reuse</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Severity Transition</div>
              <div className="stat-value" style={{ fontSize: '1rem' }}>
                {result.comparison.severity_transition}
              </div>
              <div className="stat-sub">Deterministic fixed-point outcome</div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
