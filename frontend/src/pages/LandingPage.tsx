import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  ExternalLink,
  FlaskConical,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { shortHex } from '../api';
import { DemoVideoPlayer, DEMO_VIDEO_URL } from '../components/DemoVideoPlayer';

export function LandingPage() {
  const { health, incidents, verifiedEvidence } = useAirtrace();
  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';
  const verifiedCount = incidents.filter((i) => i.proof_status === 'VERIFIED_GROTH16').length;
  const awaitingCount = incidents.filter((i) => i.proof_status === 'AWAITING_GROTH16_PROOF').length;

  const workflows = [
    {
      to: '/challenge',
      title: 'Run the 6-Step Truth Challenge',
      desc: 'Execute deterministic Rust math, trigger a +0.01 ug/m3 hash avalanche, and run live BN254 verification.',
      icon: Compass,
      accent: '#10b981',
    },
    {
      to: '/telemetry',
      title: 'Evaluate Custom PM2.5 Telemetry',
      desc: 'Edit sensor readings, test Policy v1 vs v2 cutoffs, and inspect 123-byte ATJRNLV1 commitments.',
      icon: FlaskConical,
      accent: '#22d3ee',
    },
    {
      to: '/security',
      title: 'Audit Governance & Red-Team Rejections',
      desc: 'Inspect all five Stellar Testnet contracts live and verify rejection of forged proofs and 0x73c457ba.',
      icon: ShieldAlert,
      accent: '#f59e0b',
    },
  ];

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Operational Console · Stellar Protocol 30 Testnet</div>
          <h1 className="page-title">Platform Overview</h1>
          <p className="page-desc">
            Live protocol telemetry, verified Groth16 proof status, and direct entry to core
            verification workflows.
          </p>
        </div>
        <div className="btn-row">
          <Link to="/challenge" className="btn emerald">
            <Compass size={15} /> Start Truth Challenge <ArrowRight size={14} />
          </Link>
          <Link to="/verify" className="btn primary">
            <ShieldCheck size={15} /> Verify Proof
          </Link>
        </div>
      </div>

      <section className="grid-4" aria-label="Live protocol telemetry">
        <div className="stat-card">
          <div className="stat-label">Stellar Testnet Ledger</div>
          <div className="stat-value mono">
            {health?.testnet_rpc.latestLedger ? `#${health.testnet_rpc.latestLedger}` : 'Connecting…'}
          </div>
          <div className="stat-sub">
            Protocol {health?.testnet_rpc.protocolVersion ?? 30} · Native BN254
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Verifier Selector</div>
          <div className="stat-value mono" style={{ color: 'var(--cyan)' }}>
            0x{health?.contracts.risc0SelectorHex ?? '2f34b762'}
          </div>
          <div className="stat-sub">RISC Zero 3.2.0 · 2026-12-01.1</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Registry Incident Status</div>
          <div className="stat-value mono">
            {verifiedCount} Verified · {awaitingCount} Awaiting
          </div>
          <div className="stat-sub">Proven vs unproven records separated</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Deployed Soroban Stack</div>
          <div className="stat-value mono">5 Contracts</div>
          <div className="stat-sub">8.07% CPU · 0.52% RAM per verify</div>
        </div>
      </section>

      <div className="grid-2">
        <section className="card stack" style={{ gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2>
              <ShieldCheck size={17} color="#10b981" /> Latest Verified On-Chain Proof
            </h2>
            <span className="pill emerald">VerifiedGroth16 (1)</span>
          </div>

          {verifiedEvidence ? (
            <>
              <div className="kv-list">
                <div className="kv-row">
                  <div className="kv-label">
                    <span>Incident ID</span>
                    <span>Bay Area PM2.5 · Warning</span>
                  </div>
                  <div className="kv-val">{verifiedEvidence.provenance.incident_id_hex}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label">
                    <span>Guest Image ID</span>
                    <span>RISC Zero {verifiedEvidence.risc0_version}</span>
                  </div>
                  <div className="kv-val">{shortHex(verifiedEvidence.image_id_hex, 12)}</div>
                </div>
                <div className="kv-row">
                  <div className="kv-label">
                    <span>Prover Provenance</span>
                    <span>Zero mocks · $0.00</span>
                  </div>
                  <div className="kv-val">
                    <a
                      href={verifiedEvidence.provenance.github_actions_run_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      GitHub Actions Run #{verifiedEvidence.provenance.github_actions_run_id}{' '}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              </div>

              <div className="btn-row">
                <Link
                  to={`/incidents/${verifiedEvidence.provenance.incident_id_hex}`}
                  className="btn primary sm"
                >
                  Inspect On-Chain Record <ArrowRight size={13} />
                </Link>
                <a
                  href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn sm"
                >
                  Stellar Expert Tx <ExternalLink size={12} />
                </a>
              </div>
            </>
          ) : (
            <div className="callout amber">
              Verified proof evidence is currently loading or unavailable from the backend API.
            </div>
          )}
        </section>

        <section className="card stack" style={{ gap: 12 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2>Focused Workflows</h2>
            <span className="pill">3 Primary Actions</span>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            {workflows.map((w) => {
              const Icon = w.icon;
              return (
                <Link
                  key={w.to}
                  to={w.to}
                  className="card-subtle"
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    color: 'inherit',
                    textDecoration: 'none',
                  }}
                >
                  <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
                    <Icon size={18} color={w.accent} style={{ marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <strong style={{ fontSize: '0.88rem', display: 'block', marginBottom: 3 }}>
                        {w.title}
                      </strong>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {w.desc}
                      </span>
                    </div>
                  </div>
                  <ArrowRight size={15} color="var(--muted)" style={{ marginTop: 4, flexShrink: 0 }} />
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      <section className="card stack" style={{ gap: 14 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2>
            <PlayCircle size={17} color="#22d3ee" /> Official 3-Minute Walkthrough Video
          </h2>
          <a href={DEMO_VIDEO_URL} target="_blank" rel="noreferrer" className="btn sm">
            Open on YouTube <ExternalLink size={12} />
          </a>
        </div>
        <div style={{ maxWidth: 880 }}>
          <DemoVideoPlayer compact />
        </div>
      </section>
    </div>
  );
}
