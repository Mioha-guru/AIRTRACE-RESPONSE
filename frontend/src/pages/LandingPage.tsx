import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  Globe2,
  Layers,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { shortHex } from '../api';

export function LandingPage() {
  const { health, incidents, verifiedEvidence } = useAirtrace();
  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';
  const verifiedCount = incidents.filter((i) => i.proof_status === 'VERIFIED_GROTH16').length;
  const awaitingCount = incidents.filter((i) => i.proof_status === 'AWAITING_GROTH16_PROOF').length;

  const modules = [
    {
      to: '/intelligence',
      title: 'Global Intelligence Centre',
      desc: 'Geospatial coordinate view of recorded Stellar Testnet incidents and demonstration PM2.5 plumes.',
      icon: Globe2,
    },
    {
      to: '/telemetry',
      title: 'Telemetry Laboratory',
      desc: 'Edit PM2.5 sensor batches, execute native Rust #![no_std] evaluation, and anchor commitments on Testnet.',
      icon: FlaskConical,
    },
    {
      to: '/policy',
      title: 'Policy Simulator',
      desc: 'Compare versioned threshold policies side-by-side and inspect deterministic SHA-256 commitment deltas.',
      icon: Scale,
    },
    {
      to: '/incidents',
      title: 'Incident Explorer',
      desc: 'Audit anchored & Groth16-verified records with live AirtraceIncidentRegistry Soroban readback.',
      icon: Database,
    },
    {
      to: '/verify',
      title: 'Proof Verification Centre',
      desc: 'Verify our genuine RISC Zero 3.2.0 Groth16 seal live on Stellar Protocol 30 Testnet BN254 host functions.',
      icon: ShieldCheck,
    },
    {
      to: '/security',
      title: 'Security Command Centre',
      desc: 'Inspect Timelock + EmergencyStop governance and execute live on-chain rejection proofs (0x73c457ba, forged seals).',
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="stack">
      <section className="hero-panel">
        <div className="page-eyebrow">Stellar Hacks Full Orbit 2026 · Environmental Verification Protocol</div>
        <h1>Proof-Backed Environmental Incident Intelligence on Stellar Protocol 30</h1>
        <p>
          AIRTRACE RESPONSE transforms raw PM2.5 particulate telemetry into deterministic, tamper-evident
          incident records. Every alert is computed in a <code>#![no_std]</code> fixed-point Rust core,
          compressed into a genuine <strong>RISC Zero 3.2.0 BN254 Groth16</strong> proof, and cryptographically
          verified on-chain through native Stellar Protocol 30 pairing host functions.
        </p>

        <div className="btn-row" style={{ marginTop: 20 }}>
          <Link to="/challenge" className="btn emerald">
            <Compass size={16} /> Start Environmental Truth Challenge <ArrowRight size={15} />
          </Link>
          <Link to="/verify" className="btn primary">
            <ShieldCheck size={16} /> Verify Genuine 3.2.0 Groth16 Proof Live
          </Link>
          <Link to="/architecture" className="btn">
            <Layers size={16} /> Architecture &amp; Trust Boundaries
          </Link>
        </div>
      </section>

      {verifiedEvidence && (
        <div className="callout emerald">
          <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Live On-Chain Groth16 Milestone Confirmed on Stellar Protocol 30 Testnet:</strong>{' '}
            Genuine RISC Zero <code>3.2.0</code> proof (selector <code>0x{verifiedEvidence.selector_hex}</code>,
            guest <code>{shortHex(verifiedEvidence.image_id_hex, 8)}</code>, generated in free GitHub Actions{' '}
            <a href={verifiedEvidence.provenance.github_actions_run_url} target="_blank" rel="noreferrer">
              Run #{verifiedEvidence.provenance.github_actions_run_id} <ExternalLink size={12} />
            </a>
            ) passed live BN254 pairing verification on{' '}
            <a
              href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_router_verify_tx}`}
              target="_blank"
              rel="noreferrer"
            >
              RiscZeroVerifierRouter <ExternalLink size={12} />
            </a>{' '}
            and upgraded incident <code>{shortHex(verifiedEvidence.provenance.incident_id_hex, 8)}</code> to{' '}
            <strong><code>VerifiedGroth16 (proof_status: 1)</code></strong> in tx{' '}
            <a
              href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx}`}
              target="_blank"
              rel="noreferrer"
            >
              {shortHex(verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx, 8)}{' '}
              <ExternalLink size={12} />
            </a>
            . Zero mocks, zero dev-mode receipts, <strong>$0.00</strong> infrastructure cost.
          </div>
        </div>
      )}

      <section className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Stellar Testnet Ledger</div>
          <div className="stat-value mono">
            {health?.testnet_rpc.latestLedger ? `#${health.testnet_rpc.latestLedger}` : 'Connecting...'}
          </div>
          <div className="stat-sub">
            Protocol {health?.testnet_rpc.protocolVersion ?? 30} · Native BN254 Pairing
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Groth16 Verifier Selector</div>
          <div className="stat-value mono" style={{ color: 'var(--cyan)' }}>
            0x{health?.contracts.risc0SelectorHex ?? '2f34b762'}
          </div>
          <div className="stat-sub">RISC Zero 3.2.0 · Setup 2026-12-01.1</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Recorded On-Chain Incidents</div>
          <div className="stat-value mono">
            {verifiedCount} Verified · {awaitingCount} Awaiting
          </div>
          <div className="stat-sub">Strict separation of proven vs unproven records</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Deployed Soroban Stack</div>
          <div className="stat-value mono">5 Contracts</div>
          <div className="stat-sub">Timelock · Router · EStop · Verifier · Registry</div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2><Cpu size={17} /> Three-Stage Verifiable Environmental Pipeline</h2>
          <span className="pill cyan">Bit-Identical Local &amp; zkVM Execution</span>
        </div>
        <div className="grid-3">
          <div className="card-subtle">
            <div className="page-eyebrow">Stage 1 · Deterministic Core</div>
            <strong style={{ display: 'block', marginBottom: 6 }}>Fixed-Point Rust (#![no_std])</strong>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <code>airtrace-core</code> validates strict physical bounds and monotonic timestamps using integer
              hundredths of ug/m3 (zero floating-point drift), committing SHA-256 dataset &amp; policy hashes into
              a canonical 123-byte <code>ATJRNLV1</code> journal.
            </p>
          </div>
          <div className="card-subtle">
            <div className="page-eyebrow">Stage 2 · Off-Server Proving</div>
            <strong style={{ display: 'block', marginBottom: 6 }}>RISC Zero 3.2.0 Groth16</strong>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Executes the guest ELF off-server (<code>disable-dev-mode</code> enforced at compile time) and
              compresses the STARK receipt into a 260-byte BN254 Groth16 seal prefixed with build-derived
              selector <code>0x2f34b762</code>.
            </p>
          </div>
          <div className="card-subtle">
            <div className="page-eyebrow">Stage 3 · On-Chain Settlement</div>
            <strong style={{ display: 'block', marginBottom: 6 }}>Stellar Protocol 30 Soroban</strong>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <code>AirtraceIncidentRegistry</code> checks allowlisted <code>image_id</code>, enforces replay
              protection, parses the 123-byte journal on-chain, and verifies the Groth16 proof through{' '}
              <code>Router → EmergencyStop → Groth16Verifier</code> (~32.26M CPU / 8.07% of budget).
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Platform Modules</h2>
        <div className="grid-3">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.to} to={m.to} className="card" style={{ display: 'block', color: 'inherit' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
                  <Icon size={18} color="#22d3ee" />
                  <strong style={{ fontSize: '0.94rem' }}>{m.title}</strong>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{m.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
