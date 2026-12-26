import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Globe2, MapPin, ShieldCheck } from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { GeospatialIncidentMap, GeoMarker } from '../components/GeospatialIncidentMap';
import { Pm25TelemetryChart } from '../components/Pm25TelemetryChart';
import { ProofStatusBadge } from '../components/ProofStatusBadge';
import { fmtPm25, shortHex } from '../api';

export function GlobalIntelligencePage() {
  const { incidents, presets, policies } = useAirtrace();

  const markers = useMemo<GeoMarker[]>(() => {
    const out: GeoMarker[] = [];

    for (const inc of incidents) {
      const readings = inc.raw_input?.dataset.readings;
      if (readings && readings.length > 0) {
        const avgLat = readings.reduce((s, r) => s + r.lat_e6, 0) / readings.length / 1e6;
        const avgLon = readings.reduce((s, r) => s + r.lon_e6, 0) / readings.length / 1e6;
        out.push({
          id: `inc:${inc.incident_id_hex}`,
          label: inc.dataset_id,
          region: inc.region_code,
          lat: avgLat,
          lon: avgLon,
          severity: inc.severity,
          peakPm25X100: inc.max_pm25_x100,
          sourceKind:
            inc.proof_status === 'VERIFIED_GROTH16' ? 'ON_CHAIN_VERIFIED' : 'ON_CHAIN_AWAITING',
          subtitle: `${inc.reading_count} readings · Policy v${inc.policy_version}`,
        });
      }
    }

    // Add valid demonstration presets whose region is not already represented on-chain
    const representedRegions = new Set(out.map((m) => m.region));
    for (const preset of presets) {
      if (preset.id === 'invalid-non-monotonic') continue;
      if (representedRegions.has(preset.input.dataset.region_code)) continue;
      const rs = preset.input.dataset.readings;
      if (!rs.length) continue;
      const avgLat = rs.reduce((s, r) => s + r.lat_e6, 0) / rs.length / 1e6;
      const avgLon = rs.reduce((s, r) => s + r.lon_e6, 0) / rs.length / 1e6;
      const peak = Math.max(...rs.map((r) => r.pm25_ug_m3_x100));
      const sev: GeoMarker['severity'] =
        peak >= preset.input.policy.critical_x100
          ? 'Critical'
          : peak >= preset.input.policy.warning_x100
            ? 'Warning'
            : peak >= preset.input.policy.advisory_x100
              ? 'Advisory'
              : 'Normal';
      out.push({
        id: `preset:${preset.id}`,
        label: preset.input.dataset.dataset_id,
        region: preset.input.dataset.region_code,
        lat: avgLat,
        lon: avgLon,
        severity: sev,
        peakPm25X100: peak,
        sourceKind: 'DEMO_PRESET',
        subtitle: `Demonstration Preset · ${rs.length} readings`,
      });
      representedRegions.add(preset.input.dataset.region_code);
    }

    return out;
  }, [incidents, presets]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeMarker = markers.find((m) => m.id === selectedId) ?? markers[0] ?? null;

  const activeIncident = activeMarker?.id.startsWith('inc:')
    ? incidents.find((i) => `inc:${i.incident_id_hex}` === activeMarker.id) ?? null
    : null;
  const activePreset = activeMarker?.id.startsWith('preset:')
    ? presets.find((p) => `preset:${p.id}` === activeMarker.id) ?? null
    : null;

  const chartReadings = activeIncident?.raw_input?.dataset.readings ?? activePreset?.input.dataset.readings ?? [];
  const chartPolicy =
    activeIncident?.raw_input?.policy ?? activePreset?.input.policy ?? policies?.v1 ?? null;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Geospatial &amp; Regional Environmental Telemetry</div>
          <h1 className="page-title">Global Intelligence Centre</h1>
          <p className="page-desc">
            Inspect spatial coordinates, peak particulate concentrations, and on-chain verification status
            for recorded Stellar Testnet incidents alongside curated demonstration PM2.5 datasets.
          </p>
        </div>
        <Link to="/telemetry" className="btn primary">
          Open Telemetry Laboratory
        </Link>
      </div>

      <div className="callout amber">
        <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Data Provenance Disclosure:</strong> This map visualizes <strong>only</strong> actual
          recorded Stellar Testnet incident records and documented demonstration fixtures from this
          repository. AIRTRACE RESPONSE does not claim a live global IoT sensor network; markers clearly
          distinguish on-chain verified records from local demonstration presets.
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <h2><Globe2 size={17} /> Incident &amp; Demonstration Coordinate Grid</h2>
          <div style={{ display: 'flex', gap: 10, fontSize: '0.74rem', color: 'var(--muted)' }}>
            <span>Dashed Emerald Ring = Groth16 Verified On-Chain</span>
            <span>·</span>
            <span>{markers.length} Plotted Dataset Clusters</span>
          </div>
        </div>
        <GeospatialIncidentMap
          markers={markers}
          selectedId={activeMarker?.id ?? null}
          onSelect={(m) => setSelectedId(m.id)}
        />
      </section>

      <div className="grid-asymmetric">
        <section className="card">
          <div className="card-header">
            <h2><MapPin size={17} /> Selected Cluster Telemetry Profile</h2>
            {activeMarker && <span className={`sev-badge sev-${activeMarker.severity}`}>{activeMarker.severity}</span>}
          </div>

          {activeMarker ? (
            <div className="stack" style={{ gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: '0.96rem' }}>{activeMarker.label}</strong>
                  <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                    Region: {activeMarker.region} · Centroid: {activeMarker.lat.toFixed(4)}°, {activeMarker.lon.toFixed(4)}°
                  </div>
                </div>
                {activeIncident ? (
                  <ProofStatusBadge status={activeIncident.proof_status} />
                ) : (
                  <span className="pill">Demonstration Fixture (Not Anchored)</span>
                )}
              </div>

              {chartReadings.length > 0 && chartPolicy && (
                <Pm25TelemetryChart readings={chartReadings} policy={chartPolicy} />
              )}

              {activeIncident && (
                <div className="btn-row">
                  <Link to={`/incidents/${activeIncident.incident_id_hex}`} className="btn primary sm">
                    <ShieldCheck size={14} /> Inspect On-Chain Record ({shortHex(activeIncident.incident_id_hex, 6)})
                  </Link>
                  {activeIncident.verify_explorer_url && (
                    <a
                      href={activeIncident.verify_explorer_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn emerald sm"
                    >
                      Verified Groth16 Tx <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="callout">No geospatial dataset clusters available.</div>
          )}
        </section>

        <section className="card">
          <h2>Tracked Dataset Clusters</h2>
          <div className="stack" style={{ gap: 8, marginTop: 12 }}>
            {markers.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`preset-btn ${activeMarker?.id === m.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(m.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <strong>{m.region} · {m.label}</strong>
                  <span className={`sev-badge sev-${m.severity}`}>{m.severity}</span>
                </div>
                <span className="mono" style={{ marginTop: 4 }}>
                  Peak {fmtPm25(m.peakPm25X100)} · {m.lat.toFixed(2)}°, {m.lon.toFixed(2)}° ·{' '}
                  {m.sourceKind === 'ON_CHAIN_VERIFIED'
                    ? 'On-Chain Groth16 Verified'
                    : m.sourceKind === 'ON_CHAIN_AWAITING'
                      ? 'On-Chain Awaiting Proof'
                      : 'Demo Preset'}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
