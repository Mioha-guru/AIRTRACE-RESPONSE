import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Database, ExternalLink, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { api, StoredIncident, fmtPm25, fmtUtc, shortHex } from '../api';
import { ProofStatusBadge } from '../components/ProofStatusBadge';

export function IncidentExplorerPage() {
  const { id: routeId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { incidents, refreshIncidents } = useAirtrace();

  const [search, setSearch] = useState('');
  const [sevFilter, setSevFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<StoredIncident | null>(null);
  const [onChainData, setOnChainData] = useState<unknown | null>(null);
  const [busySync, setBusySync] = useState(false);
  const [busyInspect, setBusyInspect] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (sevFilter !== 'ALL' && inc.severity !== sevFilter) return false;
      if (statusFilter !== 'ALL' && inc.proof_status !== statusFilter) return false;
      if (!q) return true;
      return (
        inc.dataset_id.toLowerCase().includes(q) ||
        inc.region_code.toLowerCase().includes(q) ||
        inc.incident_id_hex.toLowerCase().includes(q) ||
        inc.journal_digest_hex.toLowerCase().includes(q)
      );
    });
  }, [incidents, search, sevFilter, statusFilter]);

  async function inspectIncident(inc: StoredIncident) {
    setSelected(inc);
    setOnChainData(null);
    setBusyInspect(true);
    try {
      const resp = await api.getIncidentOnChain(inc.incident_id_hex);
      setOnChainData(resp.on_chain);
    } catch (err) {
      setOnChainData({ error: String(err) });
    } finally {
      setBusyInspect(false);
    }
  }

  useEffect(() => {
    if (routeId) {
      const found = incidents.find(
        (i) => i.incident_id_hex.toLowerCase() === routeId.toLowerCase()
      );
      if (found && selected?.incident_id_hex !== found.incident_id_hex) {
        void inspectIncident(found);
      }
    } else if (!selected && incidents.length > 0) {
      void inspectIncident(incidents[0]);
    }
  }, [routeId, incidents]);

  async function handleSync() {
    setBusySync(true);
    try {
      await refreshIncidents(true);
    } finally {
      setBusySync(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Immutable Audit Trail · AirtraceIncidentRegistry</div>
          <h1 className="page-title">Incident Explorer</h1>
          <p className="page-desc">
            Search recorded PM2.5 incident commitments, distinguish cryptographically verified Groth16
            records from unproven commitments, and query live Stellar Protocol 30 Testnet contract state.
          </p>
        </div>
        <button type="button" className="btn primary" onClick={handleSync} disabled={busySync}>
          <RefreshCw size={14} /> {busySync ? 'Syncing Testnet...' : 'Sync On-Chain Registry'}
        </button>
      </div>

      <section className="card">
        <div className="form-grid">
          <div>
            <label><Search size={11} /> Search dataset, region, or hash</label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="AIRTRACE-PM25, US-CA-BAY, 02a25470..."
            />
          </div>
          <div>
            <label>Severity Filter</label>
            <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value)}>
              <option value="ALL">All Severities</option>
              <option value="Normal">Normal</option>
              <option value="Advisory">Advisory</option>
              <option value="Warning">Warning</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <div>
            <label>Cryptographic Proof Status</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="VERIFIED_GROTH16">Verified Groth16 Only</option>
              <option value="AWAITING_GROTH16_PROOF">Awaiting Groth16 Proof</option>
              <option value="LOCAL_ONLY">Local Only</option>
            </select>
          </div>
        </div>
      </section>

      <div className="grid-asymmetric">
        <section className="card">
          <div className="card-header">
            <h2><Database size={17} /> Incident Records ({filtered.length})</h2>
          </div>
          {filtered.length === 0 ? (
            <div className="callout">No matching incident records found.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Dataset / Region</th>
                    <th>Severity</th>
                    <th>Peak</th>
                    <th>Proof Status</th>
                    <th>Testnet Tx</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((inc) => (
                    <tr
                      key={inc.incident_id_hex}
                      className={`clickable ${selected?.incident_id_hex === inc.incident_id_hex ? 'selected-row' : ''}`}
                      onClick={() => {
                        navigate(`/incidents/${inc.incident_id_hex}`);
                        void inspectIncident(inc);
                      }}
                    >
                      <td>
                        <strong>{inc.dataset_id}</strong>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                          {inc.region_code} · v{inc.policy_version} · {shortHex(inc.incident_id_hex, 5)}
                        </div>
                      </td>
                      <td>
                        <span className={`sev-badge sev-${inc.severity}`}>{inc.severity}</span>
                      </td>
                      <td className="mono">{fmtPm25(inc.max_pm25_x100)}</td>
                      <td>
                        <ProofStatusBadge status={inc.proof_status} />
                      </td>
                      <td className="mono">
                        {inc.verify_explorer_url ? (
                          <a
                            href={inc.verify_explorer_url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Verify Tx <ExternalLink size={11} />
                          </a>
                        ) : inc.anchor_explorer_url ? (
                          <a
                            href={inc.anchor_explorer_url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Anchor Tx <ExternalLink size={11} />
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card stack" style={{ gap: 14 }}>
          <h2><ShieldCheck size={17} /> Cryptographic Record &amp; Live Soroban State</h2>
          {!selected ? (
            <div className="callout">Select an incident row to inspect commitments and live Testnet contract data.</div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{selected.dataset_id}</strong>
                  <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
                    Window: {fmtUtc(selected.window_start_sec)} → {fmtUtc(selected.window_end_sec)}
                  </div>
                </div>
                <ProofStatusBadge status={selected.proof_status} />
              </div>

              <div className="kv-list">
                <div className="kv-row">
                  <div className="kv-label"><span>Incident ID (Replay Guard Key)</span><span>BytesN&lt;32&gt;</span></div>
                  <div className="kv-val">{selected.incident_id_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Journal Digest (SHA-256)</span><span>Public Input</span></div>
                  <div className="kv-val">{selected.journal_digest_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Dataset Commitment</span><span>SHA-256</span></div>
                  <div className="kv-val">{selected.dataset_commitment_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label"><span>Policy Commitment (v{selected.policy_version})</span><span>SHA-256</span></div>
                  <div className="kv-val">{selected.policy_commitment_hex}</div>
                </div>
                {selected.verified_image_id_hex && (
                  <div className="kv-row">
                    <div className="kv-label"><span>Verified RISC Zero Guest Image ID</span><span>Selector 0x{selected.verified_selector_hex}</span></div>
                    <div className="kv-val">{selected.verified_image_id_hex}</div>
                  </div>
                )}
              </div>

              <div className="btn-row">
                {selected.anchor_explorer_url && (
                  <a href={selected.anchor_explorer_url} target="_blank" rel="noreferrer" className="btn sm">
                    Anchor Tx <ExternalLink size={12} />
                  </a>
                )}
                {selected.verify_explorer_url && (
                  <a href={selected.verify_explorer_url} target="_blank" rel="noreferrer" className="btn emerald sm">
                    Verified Groth16 Tx <ExternalLink size={12} />
                  </a>
                )}
                <Link to="/verify" className="btn primary sm">
                  Open in Proof Verification Centre
                </Link>
              </div>

              <div>
                <h3 style={{ marginTop: 4 }}>Live On-Chain Readback (`AirtraceIncidentRegistry.get_incident`)</h3>
                {busyInspect ? (
                  <div className="callout cyan">Querying Stellar Protocol 30 Testnet RPC...</div>
                ) : onChainData ? (
                  <pre className="code-box">{JSON.stringify(onChainData, null, 2)}</pre>
                ) : (
                  <div className="callout">No on-chain record exists for this local-only incident.</div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
