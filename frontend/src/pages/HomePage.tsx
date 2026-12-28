import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe2,
  HeartPulse,
  Menu,
  Microscope,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Umbrella,
  X,
} from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { shortHex } from '../api';
import { AirtraceLogo } from '../components/AirtraceLogo';
import { DemoVideoPlayer, DEMO_VIDEO_URL } from '../components/DemoVideoPlayer';
import heroAtmosphere from '../assets/hero-atmosphere.jpg';
import shotChallenge from '../assets/screenshots/challenge.png';
import shotIntelligence from '../assets/screenshots/intelligence.png';
import shotTelemetry from '../assets/screenshots/telemetry.png';
import shotPolicy from '../assets/screenshots/policy.png';
import shotIncidents from '../assets/screenshots/incidents.png';
import shotVerify from '../assets/screenshots/verify.png';
import shotSecurity from '../assets/screenshots/security.png';
import '../landing.css';

const GITHUB_URL = 'https://github.com/Mioha-guru/AIRTRACE-RESPONSE';
const JUDGES_GUIDE_URL =
  'https://github.com/Mioha-guru/AIRTRACE-RESPONSE/blob/main/docs/AIRTRACE_RESPONSE_JUDGES_GUIDE.pdf';
const VERIFIED_ATTACH_TX =
  'd35daf5e4559820ac531c14842bbb9ba48249f80caa831cf2e8ff75c139e3966';

const SHOWCASE_MODULES = [
  {
    id: 'challenge',
    title: 'Environmental Truth Challenge',
    route: '/challenge',
    icon: Compass,
    screenshot: shotChallenge,
    alt: 'AIRTRACE RESPONSE Environmental Truth Challenge interactive 6-step verification screen',
    summary:
      'Run six live experiments in sequence: execute fixed-point Rust evaluation, mutate a single sensor by +0.01 ug/m3 to trigger a SHA-256 avalanche, compare Policy v1 vs v2, query Stellar Testnet, verify our genuine Groth16 seal live, and fire real adversarial attacks.',
  },
  {
    id: 'intelligence',
    title: 'Global Intelligence Centre',
    route: '/intelligence',
    icon: Globe2,
    screenshot: shotIntelligence,
    alt: 'AIRTRACE RESPONSE Global Intelligence Centre geospatial map and PM2.5 threshold chart',
    summary:
      'Inspect plotted coordinates, peak particulate levels, and cryptographic proof status for recorded Stellar Testnet incidents alongside clearly disclosed demonstration fixtures.',
  },
  {
    id: 'telemetry',
    title: 'Telemetry Laboratory',
    route: '/telemetry',
    icon: FlaskConical,
    screenshot: shotTelemetry,
    alt: 'AIRTRACE RESPONSE Telemetry Laboratory sensor editor and Rust evaluator output',
    summary:
      'Edit PM2.5 readings, switch between Policy v1 and v2, execute the compiled Linux airtrace-eval binary directly, and inspect canonical 123-byte ATJRNLV1 journals and SHA-256 commitments.',
  },
  {
    id: 'policy',
    title: 'Policy Simulator',
    route: '/policy',
    icon: Scale,
    screenshot: shotPolicy,
    alt: 'AIRTRACE RESPONSE Policy Simulator side-by-side policy comparison',
    summary:
      'Evaluate identical environmental telemetry under two versioned threshold policies simultaneously—proving dataset_commitment stays bit-identical while policy_commitment and journal_digest change.',
  },
  {
    id: 'incidents',
    title: 'Incident Explorer',
    route: '/incidents',
    icon: Database,
    screenshot: shotIncidents,
    alt: 'AIRTRACE RESPONSE Incident Explorer table with live Soroban contract readback',
    summary:
      'Search recorded incidents, distinguish VerifiedGroth16 records from AwaitingGroth16Proof commitments, and inspect live AirtraceIncidentRegistry.get_incident readback from Stellar Testnet.',
  },
  {
    id: 'verify',
    title: 'Proof Verification Centre',
    route: '/verify',
    icon: ShieldCheck,
    screenshot: shotVerify,
    alt: 'AIRTRACE RESPONSE Proof Verification Centre live BN254 Groth16 console',
    summary:
      'Load our genuine 260-byte RISC Zero 3.2.0 Groth16 seal in one click and execute a live keyless BN254 pairing verification against RiscZeroVerifierRouter or RiscZeroGroth16Verifier on Stellar Testnet.',
  },
  {
    id: 'security',
    title: 'Security Command Centre',
    route: '/security',
    icon: ShieldAlert,
    screenshot: shotSecurity,
    alt: 'AIRTRACE RESPONSE Security Command Centre governance stack and live red-team tests',
    summary:
      'Inspect all five deployed Soroban contracts live over RPC and trigger five real on-chain red-team rejection tests—including tampered seals, forged digests, replay attempts, and obsolete 0x73c457ba selectors.',
  },
] as const;

export function HomePage() {
  const { health, incidents, verifiedEvidence, loadingInitial, error } = useAirtrace();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModuleId, setActiveModuleId] = useState<string>(SHOWCASE_MODULES[0].id);

  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';
  const verifiedCount = incidents.filter((i) => i.proof_status === 'VERIFIED_GROTH16').length;
  const awaitingCount = incidents.filter((i) => i.proof_status === 'AWAITING_GROTH16_PROOF').length;
  const activeModule =
    SHOWCASE_MODULES.find((m) => m.id === activeModuleId) ?? SHOWCASE_MODULES[0];

  const liveAttachTx =
    verifiedEvidence?.provenance.stellar_testnet_attach_verified_proof_tx ?? VERIFIED_ATTACH_TX;

  return (
    <div className="lp-root">
      <a href="#main-content" className="lp-skip">
        Skip to content
      </a>

      {/* ── 1. Navigation ── */}
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <Link to="/" className="lp-nav-brand" aria-label="AIRTRACE RESPONSE Home">
            <AirtraceLogo size={34} subtitle="Environmental Proof Protocol" />
          </Link>

          <nav className="lp-nav-links" aria-label="Primary landing navigation">
            <a href="#demo" className="lp-nav-link">
              Demo
            </a>
            <a href="#product" className="lp-nav-link">
              Product
            </a>
            <a href="#how-it-works" className="lp-nav-link">
              How It Works
            </a>
            <a href="#live-evidence" className="lp-nav-link">
              Live Evidence
            </a>
            <a href="#impact" className="lp-nav-link">
              Impact
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="lp-nav-link">
              GitHub
            </a>
          </nav>

          <div className="lp-nav-actions">
            <Link to="/overview" className="lp-btn lp-btn-primary lp-btn-sm">
              Launch Application <ArrowRight size={14} />
            </Link>
          </div>

          <button
            type="button"
            className="lp-nav-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <nav className={`lp-mobile-drawer ${menuOpen ? 'lp-open' : ''}`} aria-label="Mobile navigation">
          <a href="#demo" className="lp-nav-link" onClick={() => setMenuOpen(false)}>
            Demo Video
          </a>
          <a href="#product" className="lp-nav-link" onClick={() => setMenuOpen(false)}>
            Product
          </a>
          <a href="#how-it-works" className="lp-nav-link" onClick={() => setMenuOpen(false)}>
            How It Works
          </a>
          <a href="#live-evidence" className="lp-nav-link" onClick={() => setMenuOpen(false)}>
            Live Evidence
          </a>
          <a href="#impact" className="lp-nav-link" onClick={() => setMenuOpen(false)}>
            Impact
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="lp-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            GitHub
          </a>
          <Link
            to="/overview"
            className="lp-btn lp-btn-primary"
            style={{ marginTop: 6 }}
            onClick={() => setMenuOpen(false)}
          >
            Launch Application <ArrowRight size={14} />
          </Link>
        </nav>
      </header>

      <main id="main-content">
        {/* ── 2. Hero Section ── */}
        <section className="lp-hero" aria-labelledby="hero-heading">
          <div className="lp-hero-bg" aria-hidden="true">
            <img src={heroAtmosphere} alt="" />
          </div>
          <div className="lp-hero-scrim" aria-hidden="true" />

          <div className="lp-container lp-hero-grid">
            <div>
              <div className="lp-eyebrow">
                <span
                  className={`lp-live-dot ${health?.testnet_rpc.healthy === false ? 'lp-dot-warn' : ''}`}
                />
                Stellar Hacks: Full Orbit 2026 · Protocol 30 Testnet
              </div>

              <h1 id="hero-heading" className="lp-hero-title">
                Don&apos;t just report environmental truth. <span>Prove it.</span>
              </h1>

              <p className="lp-hero-subtitle">
                Transform environmental data into independently verifiable evidence, powered by
                Stellar and zero-knowledge proofs.
              </p>

              <div className="lp-hero-ctas">
                <Link to="/challenge" className="lp-btn lp-btn-primary">
                  <Compass size={16} /> Experience the Truth Challenge <ArrowRight size={15} />
                </Link>
                <Link to="/overview" className="lp-btn lp-btn-secondary">
                  Launch Application
                </Link>
              </div>

              <div className="lp-hero-meta lp-mono">
                <span>RISC Zero 3.2.0 · 0x2f34b762</span>
                <span>Native BN254 Pairing</span>
                <span>Apache-2.0 Open Source</span>
              </div>
            </div>

            {/* Live Genuine Proof Preview Card */}
            <aside className="lp-proof-card" aria-label="Live Stellar Testnet verification snapshot">
              <div className="lp-proof-card-head">
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#7c93b4', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Live Stellar Testnet Snapshot
                  </div>
                  <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#f8fbff', marginTop: 2 }}>
                    Genuine Groth16 Verification
                  </div>
                </div>
                {loadingInitial ? (
                  <span className="lp-status-chip lp-cyan">Connecting RPC…</span>
                ) : error || !health ? (
                  <span className="lp-status-chip lp-amber">API Unavailable</span>
                ) : (
                  <span className="lp-status-chip">
                    <CheckCircle2 size={13} /> Verified On-Chain
                  </span>
                )}
              </div>

              {loadingInitial ? (
                <p style={{ margin: '10px 0', fontSize: '0.84rem', color: '#9fb4d1' }}>
                  Querying live Stellar Protocol 30 Testnet RPC and archived proof evidence…
                </p>
              ) : error || !health ? (
                <p style={{ margin: '10px 0', fontSize: '0.84rem', color: '#fcd34d', lineHeight: 1.55 }}>
                  Live backend telemetry is currently unreachable ({error ?? 'no response'}). You
                  can still inspect our deployed contracts directly on Stellar Expert or retry once
                  the container finishes waking.
                </p>
              ) : (
                <div className="lp-kv lp-mono">
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Network &amp; Ledger</span>
                    <span className="lp-kv-v">
                      Protocol {health.testnet_rpc.protocolVersion ?? 30} · #
                      {health.testnet_rpc.latestLedger ?? '—'}
                    </span>
                  </div>
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Verifier Selector</span>
                    <span className="lp-kv-v" style={{ color: '#22d3ee' }}>
                      0x{health.contracts.risc0SelectorHex} (v{health.contracts.risc0Version})
                    </span>
                  </div>
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Registry Records</span>
                    <span className="lp-kv-v">
                      {verifiedCount} Verified · {awaitingCount} Awaiting
                    </span>
                  </div>
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Verified Incident</span>
                    <span className="lp-kv-v">
                      {verifiedEvidence
                        ? shortHex(verifiedEvidence.provenance.incident_id_hex, 8)
                        : 'Unavailable'}
                    </span>
                  </div>
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Proof Seal Size</span>
                    <span className="lp-kv-v">
                      {verifiedEvidence
                        ? `${verifiedEvidence.seal_hex.length / 2} bytes (BN254 Groth16)`
                        : '—'}
                    </span>
                  </div>
                </div>
              )}

              <div className="lp-proof-card-foot">
                <Link to="/verify" style={{ color: '#22d3ee', fontWeight: 600 }}>
                  Verify Live on Router →
                </Link>
                <a
                  href={`${explorer}/tx/${liveAttachTx}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#6ee7b7', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  Stellar Expert Tx <ExternalLink size={12} />
                </a>
              </div>
            </aside>
          </div>
        </section>

        {/* ── 3. Evidence Strip ── */}
        <section className="lp-strip" aria-label="Verified protocol evidence">
          <div className="lp-container lp-strip-grid">
            <div className="lp-strip-item">
              <div className="lp-strip-num lp-mono">5 Contracts</div>
              <div className="lp-strip-label">Deployed on Stellar Testnet</div>
              <div className="lp-strip-sub">Timelock · Router · EmergencyStop · Verifier · Registry</div>
            </div>
            <div className="lp-strip-item">
              <div className="lp-strip-num lp-mono">6 Experiments</div>
              <div className="lp-strip-label">Interactive Truth Challenge</div>
              <div className="lp-strip-sub">Live Rust eval, tamper avalanche, policy delta &amp; attacks</div>
            </div>
            <div className="lp-strip-item">
              <div className="lp-strip-num lp-mono">260-Byte Seal</div>
              <div className="lp-strip-label">Genuine RISC Zero 3.2.0 Proof</div>
              <div className="lp-strip-sub">Selector 0x2f34b762 · Trusted setup 2026-12-01.1</div>
            </div>
            <div className="lp-strip-item">
              <div className="lp-strip-num lp-mono">8.07% CPU</div>
              <div className="lp-strip-label">Independently Verifiable Txs</div>
              <div className="lp-strip-sub">
                <a
                  href={`${explorer}/tx/${liveAttachTx}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#22d3ee' }}
                >
                  Inspect live proof tx {shortHex(liveAttachTx, 5)} ↗
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Problem & Solution ── */}
        <section className="lp-section" aria-labelledby="problem-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">The Accountability Gap</div>
              <h2 id="problem-heading" className="lp-section-title">
                Environmental data is too critical to live in unverified spreadsheets.
              </h2>
              <p className="lp-section-desc">
                Hazardous PM2.5 plumes trigger public health warnings, regulatory sanctions, and
                emergency responses—yet ordinary dashboards cannot prove a reading was never edited
                or a threshold policy was never swapped after the fact.
              </p>
            </div>

            <div className="lp-split">
              <div className="lp-panel">
                <h3>Why Traditional Reporting Fails</h3>
                <p>
                  Off-chain environmental portals ask regulators and communities to trust summary
                  labels blindly. Floating-point drift, quiet rounding, or undisclosed rule updates
                  can downgrade a Warning event without leaving a cryptographic trace.
                </p>
                <div className="lp-diff-box">
                  <div className="lp-diff-row">
                    <div className="lp-diff-top">
                      <span>Opaque Off-Chain Database</span>
                      <span style={{ color: '#f59e0b' }}>Unverifiable</span>
                    </div>
                    <div className="lp-diff-hash lp-mono" style={{ color: '#9fb4d1' }}>
                      Severity: &quot;Advisory&quot; — no commitment to raw readings or rule version
                    </div>
                  </div>
                  <div className="lp-diff-row lp-diff-tamper">
                    <div className="lp-diff-top">
                      <span>Silent Post-Hoc Edit</span>
                      <span style={{ color: '#fca5a5' }}>Undetected</span>
                    </div>
                    <div className="lp-diff-hash lp-mono" style={{ color: '#fca5a5' }}>
                      Single reading modified or threshold shifted with zero public audit trail
                    </div>
                  </div>
                </div>
              </div>

              <div className="lp-panel lp-panel-solution">
                <h3>How AIRTRACE Enforces Tamper-Evident Integrity</h3>
                <p>
                  Every sensor batch and threshold policy is hashed deterministically in fixed-point
                  Rust before proof generation. Even a covert{' '}
                  <strong style={{ color: '#eaf1fb' }}>+0.01 µg/m³</strong> edit avalanches the
                  commitment completely, while switching policies produces a distinct{' '}
                  <code className="lp-mono">policy_commitment</code> and{' '}
                  <code className="lp-mono">journal_digest</code>.
                </p>
                <div className="lp-diff-box">
                  <div className="lp-diff-row lp-diff-ok">
                    <div className="lp-diff-top">
                      <span>Committed Bay Area Fixture (Reading #1 = 14.20 µg/m³)</span>
                      <span style={{ color: '#6ee7b7' }}>Policy v1 · Warning</span>
                    </div>
                    <div className="lp-diff-hash lp-mono">
                      dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a76
                    </div>
                  </div>
                  <div className="lp-diff-row lp-diff-tamper">
                    <div className="lp-diff-top">
                      <span>Covert +0.01 µg/m³ Edit (Reading #1 = 14.21 µg/m³)</span>
                      <span style={{ color: '#fca5a5' }}>Avalanche Mismatch</span>
                    </div>
                    <div className="lp-diff-hash lp-mono" style={{ color: '#fca5a5' }}>
                      f631908f64849780afa9fb08277f2990f3bca2adf39422375d938eee38d8eabc
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 18 }}>
                  <Link to="/challenge" style={{ color: '#22d3ee', fontWeight: 600, fontSize: '0.88rem' }}>
                    Reproduce this exact tamper experiment live in /challenge →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 5. How It Works ── */}
        <section id="how-it-works" className="lp-section lp-section-alt" aria-labelledby="how-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">End-to-End Cryptographic Pipeline</div>
              <h2 id="how-heading" className="lp-section-title">
                From raw particulate telemetry to on-chain Stellar proof.
              </h2>
              <p className="lp-section-desc">
                Bit-identical Rust logic executes locally for instant evaluation and inside the RISC
                Zero 3.2.0 zkVM off-server—settling in a 260-byte proof verified natively on Stellar
                Protocol 30.
              </p>
            </div>

            <div className="lp-pipeline">
              <div className="lp-pipe-step">
                <div className="lp-pipe-step-num lp-mono">01 / TELEMETRY</div>
                <h3>Environmental Telemetry</h3>
                <p>
                  Sensor batches capture station IDs, monotonic UTC timestamps, micro-degree
                  coordinates, and PM2.5 readings in integer hundredths of µg/m³ paired with a
                  versioned policy.
                </p>
                <div className="lp-pipe-spec lp-mono">pm25_ug_m3_x100 · zero floats</div>
              </div>

              <div className="lp-pipe-step">
                <div className="lp-pipe-step-num lp-mono">02 / RUST CORE</div>
                <h3>Deterministic Computation</h3>
                <p>
                  <code>airtrace-core</code> (<code>#![no_std]</code>) validates bounds, computes
                  SHA-256 dataset &amp; policy commitments, classifies severity, and emits a compact
                  canonical binary journal.
                </p>
                <div className="lp-pipe-spec lp-mono">123-byte ATJRNLV1 journal</div>
              </div>

              <div className="lp-pipe-step">
                <div className="lp-pipe-step-num lp-mono">03 / ZK PROVING</div>
                <h3>RISC Zero Groth16 Proof</h3>
                <p>
                  Off-server Linux AVX2+ proving executes the compiled RISC-V guest ELF with dev
                  mode disabled, compressing execution into a BN254 Groth16 seal using trusted setup
                  2026-12-01.1.
                </p>
                <div className="lp-pipe-spec lp-mono">260-byte seal · 0x2f34b762</div>
              </div>

              <div className="lp-pipe-step">
                <div className="lp-pipe-step-num lp-mono">04 / STELLAR</div>
                <h3>On-Chain Verification</h3>
                <p>
                  <code>AirtraceIncidentRegistry</code> enforces guest <code>image_id</code>{' '}
                  allowlisting and replay protection, calling Stellar&apos;s native BN254 pairing
                  verifier through Timelock-governed contracts.
                </p>
                <div className="lp-pipe-spec lp-mono">ProofStatus: 0 → 1 VerifiedGroth16</div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Demo Video Walkthrough ── */}
        <section id="demo" className="lp-section" aria-labelledby="demo-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">Official Hackathon Walkthrough · 3 Minutes</div>
              <h2 id="demo-heading" className="lp-section-title">
                Watch AIRTRACE RESPONSE prove environmental truth live.
              </h2>
              <p className="lp-section-desc">
                See the end-to-end workflow in action—from fixed-point Rust PM2.5 evaluation and
                tamper detection to live RISC Zero 3.2.0 Groth16 verification on Stellar Protocol
                30 Testnet.
              </p>
            </div>
            <div style={{ maxWidth: 960, margin: '0 auto' }}>
              <DemoVideoPlayer />
            </div>
          </div>
        </section>

        {/* ── 6. Interactive Product Showcase ── */}
        <section id="product" className="lp-section lp-section-alt" aria-labelledby="product-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">Working Full-Stack Application</div>
              <h2 id="product-heading" className="lp-section-title">
                Inspect every module of the live deployed platform.
              </h2>
              <p className="lp-section-desc">
                Select any workspace module below to preview actual screens captured from AIRTRACE
                RESPONSE and launch straight into that live route.
              </p>
            </div>

            <div className="lp-showcase">
              <div className="lp-tab-list" role="tablist" aria-label="AIRTRACE application modules">
                {SHOWCASE_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const selected = mod.id === activeModule.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      role="tab"
                      id={`tab-${mod.id}`}
                      aria-selected={selected}
                      aria-controls={`panel-${mod.id}`}
                      className="lp-tab"
                      onClick={() => setActiveModuleId(mod.id)}
                    >
                      <Icon
                        size={17}
                        style={{
                          color: selected ? '#22d3ee' : '#7c93b4',
                          marginTop: 2,
                          flexShrink: 0,
                        }}
                      />
                      <span>
                        <span className="lp-tab-title">{mod.title}</span>
                        <span className="lp-tab-route lp-mono">{mod.route}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                className="lp-browser-frame"
                role="tabpanel"
                id={`panel-${activeModule.id}`}
                aria-labelledby={`tab-${activeModule.id}`}
              >
                <div className="lp-browser-bar">
                  <span className="lp-browser-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="lp-browser-url lp-mono">
                    airtrace-response.onrender.com{activeModule.route}
                  </span>
                  <Link
                    to={activeModule.route}
                    style={{ fontSize: '0.76rem', color: '#22d3ee', fontWeight: 600 }}
                  >
                    Open Live ↗
                  </Link>
                </div>

                <div className="lp-browser-img-wrap">
                  <img src={activeModule.screenshot} alt={activeModule.alt} loading="lazy" />
                </div>

                <div className="lp-browser-caption">
                  <div>
                    <h3>{activeModule.title}</h3>
                    <p>{activeModule.summary}</p>
                  </div>
                  <Link to={activeModule.route} className="lp-btn lp-btn-primary lp-btn-sm">
                    Open Module <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 7. Why Stellar ── */}
        <section className="lp-section lp-section-alt" aria-labelledby="stellar-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">Why Stellar Protocol 30</div>
              <h2 id="stellar-heading" className="lp-section-title">
                Native BN254 cryptography makes on-chain environmental proofs practical.
              </h2>
              <p className="lp-section-desc">
                Stellar isn&apos;t a decorative ledger bolted onto a dashboard—Soroban Protocol 30
                provides the exact cryptographic host functions, low-cost execution budget, and
                composable governance primitives required to settle zero-knowledge verification.
              </p>
            </div>

            <div className="lp-stellar-grid">
              <div className="lp-meter-card">
                <div>
                  <div style={{ fontSize: '0.74rem', color: '#22d3ee', textTransform: 'uppercase', letterSpacing: '0.09em', fontWeight: 700 }}>
                    Measured Soroban Transaction Footprint
                  </div>
                  <h3 style={{ margin: '6px 0 4px', fontSize: '1.1rem', color: '#f8fbff' }}>
                    Native BN254 Pairing Verification
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#9fb4d1', lineHeight: 1.55 }}>
                    Actual resource usage measured when verifying a genuine RISC Zero 3.2.0 Groth16
                    proof on our deployed <code>wasm32v1-none</code> Soroban verifier.
                  </p>
                </div>

                <div>
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Soroban CPU Instructions</span>
                    <span className="lp-kv-v lp-mono" style={{ color: '#22d3ee' }}>
                      32,262,542 / 400M (8.07%)
                    </span>
                  </div>
                  <div className="lp-meter-track">
                    <div className="lp-meter-fill-cyan" />
                  </div>
                </div>

                <div>
                  <div className="lp-kv-row">
                    <span className="lp-kv-k">Soroban Memory Footprint</span>
                    <span className="lp-kv-v lp-mono" style={{ color: '#6ee7b7' }}>
                      216,051 B / 40 MiB (0.52%)
                    </span>
                  </div>
                  <div className="lp-meter-track">
                    <div className="lp-meter-fill-emerald" />
                  </div>
                </div>

                <div style={{ fontSize: '0.78rem', color: '#7c93b4', borderTop: '1px solid #1e3150', paddingTop: 14 }}>
                  Leaves over 91% of Soroban&apos;s CPU limit free for downstream registry indexing,
                  compliance logic, or parametric payout contracts.
                </div>
              </div>

              <div className="lp-pillar-list">
                <div className="lp-pillar">
                  <h3>1. Native BN254 Host Functions</h3>
                  <p>
                    Protocol 30 executes elliptic-curve scalar multiplication and multi-pairing
                    checks natively in host code, verifying 260-byte RISC Zero 3.2.0 seals cleanly
                    on-chain.
                  </p>
                </div>
                <div className="lp-pillar">
                  <h3>2. Honest On-Chain Proof Lifecycle</h3>
                  <p>
                    <code>AirtraceIncidentRegistry</code> stores parsed <code>ATJRNLV1</code>{' '}
                    commitments with explicit <code>ProofStatus</code> separation—unproven records
                    stay at <code>AwaitingGroth16Proof (0)</code> until verified to{' '}
                    <code>VerifiedGroth16 (1)</code>.
                  </p>
                </div>
                <div className="lp-pillar">
                  <h3>3. Replay Protection &amp; Guest Allowlisting</h3>
                  <p>
                    Unique incident IDs, verified journal-digest tracking, and governance-approved{' '}
                    <code>image_id</code> allowlists block duplicate submissions, proof replay, and
                    untrusted guest programs.
                  </p>
                </div>
                <div className="lp-pillar">
                  <h3>4. Timelock &amp; EmergencyStop Governance</h3>
                  <p>
                    <code>RiscZeroVerifierRouter</code> is owned by an OpenZeppelin{' '}
                    <code>TimelockController</code> and routes selector <code>0x2f34b762</code>{' '}
                    through a guardian <code>EmergencyStop</code> proxy, rejecting vulnerable legacy
                    selectors like <code>0x73c457ba</code>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 8. Global Impact ── */}
        <section id="impact" className="lp-section" aria-labelledby="impact-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">Potential Real-World Applications</div>
              <h2 id="impact-heading" className="lp-section-title">
                Designed for high-stakes environmental accountability worldwide.
              </h2>
              <p className="lp-section-desc">
                AIRTRACE RESPONSE is an open-source protocol prototype built for Stellar Hacks: Full
                Orbit 2026. Below are the real-world domains where verifiable incident proofs can
                eliminate reporting disputes—without claiming existing commercial deployments.
              </p>
            </div>

            <div className="lp-impact-grid">
              <div className="lp-impact-card">
                <Building2 size={20} color="#22d3ee" />
                <h3>Environmental Regulators</h3>
                <p>
                  Audit whether facility exceedance reports applied the legally mandated policy
                  version without exposing proprietary operational logs.
                </p>
              </div>
              <div className="lp-impact-card">
                <HeartPulse size={20} color="#10b981" />
                <h3>Emergency Responders</h3>
                <p>
                  Act on cryptographically committed wildfire-smoke and industrial plume severity
                  tiers backed by verifiable calculation trails.
                </p>
              </div>
              <div className="lp-impact-card">
                <Microscope size={20} color="#22d3ee" />
                <h3>Research Institutions</h3>
                <p>
                  Publish reproducible environmental classification benchmarks pinned to exact
                  SHA-256 dataset commitments and versioned Rust rules.
                </p>
              </div>
              <div className="lp-impact-card">
                <Globe2 size={20} color="#10b981" />
                <h3>Affected Communities</h3>
                <p>
                  Independently verify on a public Stellar ledger that hazardous air-quality
                  thresholds were not quietly edited after exposure events.
                </p>
              </div>
              <div className="lp-impact-card">
                <Umbrella size={20} color="#22d3ee" />
                <h3>Climate-Risk Organizations</h3>
                <p>
                  Connect deterministic, proof-verified severity journals to transparent parametric
                  relief funds and climate-risk assessment workflows.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 9. Live Evidence ── */}
        <section id="live-evidence" className="lp-section lp-section-alt" aria-labelledby="evidence-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">Independently Auditable On-Chain Proof</div>
              <h2 id="evidence-heading" className="lp-section-title">
                Live Stellar Testnet verification evidence.
              </h2>
              <p className="lp-section-desc">
                Every hash below comes directly from our live verification artifact and deployed
                Stellar Protocol 30 Testnet contracts—zero mock verifiers and zero dev-mode
                receipts.
              </p>
            </div>

            {loadingInitial ? (
              <div className="lp-panel">
                <p style={{ margin: 0, color: '#9fb4d1' }}>
                  Loading live verification evidence from <code>/api/evidence/verified-proof</code>…
                </p>
              </div>
            ) : !verifiedEvidence ? (
              <div className="lp-panel" style={{ borderColor: 'rgba(245, 158, 11, 0.45)' }}>
                <h3 style={{ color: '#fcd34d' }}>Live Evidence Endpoint Currently Unavailable</h3>
                <p style={{ marginBottom: 0 }}>
                  Could not load <code>/api/evidence/verified-proof</code> from the backend API
                  {error ? ` (${error})` : ''}. You can still inspect the committed artifact directly
                  in the{' '}
                  <a
                    href={`${GITHUB_URL}/blob/main/docs/evidence/sample_pm25_groth16_proof_3_2_0.json`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: '#22d3ee' }}
                  >
                    GitHub repository
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="lp-evidence-grid">
                <div className="lp-panel" style={{ padding: 20, overflowX: 'auto' }}>
                  <h3 style={{ marginBottom: 14 }}>Verified RISC Zero 3.2.0 Groth16 Proof Record</h3>
                  <table className="lp-table">
                    <thead>
                      <tr>
                        <th>Artifact / Milestone</th>
                        <th>Verified Value &amp; Independent Link</th>
                      </tr>
                    </thead>
                    <tbody className="lp-mono">
                      <tr>
                        <td>Off-Server Prover Run</td>
                        <td>
                          <a
                            href={verifiedEvidence.provenance.github_actions_run_url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#22d3ee' }}
                          >
                            GitHub Actions Run #{verifiedEvidence.provenance.github_actions_run_id}{' '}
                            <ExternalLink size={11} />
                          </a>
                          <div style={{ fontSize: '0.73rem', color: '#7c93b4', marginTop: 2 }}>
                            dev_mode: {String(verifiedEvidence.provenance.dev_mode)} · mock_proof:{' '}
                            {String(verifiedEvidence.provenance.mock_proof)} · $0.00 cost
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td>Selector &amp; Setup</td>
                        <td>
                          0x{verifiedEvidence.selector_hex} · RISC Zero {verifiedEvidence.risc0_version}{' '}
                          ({verifiedEvidence.trusted_setup})
                        </td>
                      </tr>
                      <tr>
                        <td>Guest Image ID</td>
                        <td>{shortHex(verifiedEvidence.image_id_hex, 12)}</td>
                      </tr>
                      <tr>
                        <td>Journal Digest (SHA-256)</td>
                        <td>{shortHex(verifiedEvidence.journal_digest_hex, 12)}</td>
                      </tr>
                      <tr>
                        <td>Router verify() Accepted</td>
                        <td>
                          <a
                            href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_router_verify_tx}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#6ee7b7' }}
                          >
                            {shortHex(verifiedEvidence.provenance.stellar_testnet_router_verify_tx, 10)}{' '}
                            (Ok) <ExternalLink size={11} />
                          </a>
                        </td>
                      </tr>
                      <tr>
                        <td>Image ID Allowlisted</td>
                        <td>
                          <a
                            href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_allowlist_tx}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#22d3ee' }}
                          >
                            {shortHex(verifiedEvidence.provenance.stellar_testnet_allowlist_tx, 10)}{' '}
                            <ExternalLink size={11} />
                          </a>
                        </td>
                      </tr>
                      <tr>
                        <td>Registry VerifiedGroth16</td>
                        <td>
                          <a
                            href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#6ee7b7' }}
                          >
                            {shortHex(
                              verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx,
                              10
                            )}{' '}
                            (proof_status: 1) <ExternalLink size={11} />
                          </a>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="lp-panel" style={{ padding: 20 }}>
                  <h3 style={{ marginBottom: 14 }}>Deployed Stellar Testnet Contracts</h3>
                  {health ? (
                    <div className="lp-kv lp-mono" style={{ gap: 12 }}>
                      {[
                        ['TimelockController', health.contracts.timelockId],
                        ['RiscZeroVerifierRouter', health.contracts.routerId],
                        ['EmergencyStop Proxy', health.contracts.emergencyStopId],
                        ['RiscZeroGroth16Verifier', health.contracts.groth16VerifierId],
                        ['AirtraceIncidentRegistry', health.contracts.incidentRegistryId],
                      ].map(([name, cid]) => (
                        <div
                          key={name}
                          style={{
                            paddingBottom: 10,
                            borderBottom: '1px solid rgba(30, 49, 80, 0.7)',
                          }}
                        >
                          <div style={{ fontSize: '0.73rem', color: '#7c93b4', marginBottom: 3 }}>
                            {name}
                          </div>
                          <a
                            href={`${explorer}/contract/${cid}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: '0.76rem', color: '#22d3ee', wordBreak: 'break-all' }}
                          >
                            {cid} <ExternalLink size={11} />
                          </a>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ margin: 0, fontSize: '0.84rem', color: '#9fb4d1' }}>
                      Contract addresses will populate once `/api/health` is reachable.
                    </p>
                  )}

                  <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link to="/verify" className="lp-btn lp-btn-secondary lp-btn-sm">
                      Run Live Verification
                    </Link>
                    <Link to="/security" className="lp-btn lp-btn-sm">
                      Run Red-Team Tests
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ── 10. Trust & Transparency ── */}
        <section className="lp-section" aria-labelledby="trust-heading">
          <div className="lp-container">
            <div className="lp-section-head">
              <div className="lp-eyebrow">Engineering Honesty &amp; Explicit Boundaries</div>
              <h2 id="trust-heading" className="lp-section-title">
                Clear about what zero-knowledge proves—and what it does not.
              </h2>
              <p className="lp-section-desc">
                Credible security engineering defines its trust boundaries explicitly rather than
                overstating guarantees.
              </p>
            </div>

            <div className="lp-trust-grid">
              <div className="lp-trust-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                  <ShieldCheck size={19} color="#10b981" />
                  <h3 style={{ margin: 0 }}>What Is Cryptographically Proven</h3>
                </div>
                <ul>
                  <li>
                    The exact compiled RISC Zero <code>3.2.0</code> guest ELF (<code>image_id</code>
                    ) executed faithfully on inputs matching <code>dataset_commitment</code> and{' '}
                    <code>policy_commitment</code>.
                  </li>
                  <li>
                    Severity classifications and exceedance counts match the 123-byte{' '}
                    <code>ATJRNLV1</code> journal anchored on Stellar Testnet.
                  </li>
                  <li>
                    Tampered seals, altered digests, replayed submissions, and vulnerable{' '}
                    <code>&lt;= 3.1.0</code> selectors (<code>0x73c457ba</code>) are rejected
                    on-chain.
                  </li>
                  <li>
                    Unproven anchored commitments are always labeled{' '}
                    <code>AwaitingGroth16Proof</code>—never falsely presented as verified.
                  </li>
                </ul>
              </div>

              <div className="lp-trust-card lp-trust-boundary">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                  <AlertTriangle size={19} color="#f59e0b" />
                  <h3 style={{ margin: 0 }}>Explicit Scope &amp; Limitations</h3>
                </div>
                <ul>
                  <li>
                    <strong>Sensor Authenticity:</strong> Zero-knowledge proofs verify computation
                    and policy integrity—they do <em>not</em> certify physical sensor calibration or
                    uncompromised hardware without upstream signed sensor feeds.
                  </li>
                  <li>
                    <strong>Demonstration Datasets:</strong> Regional telemetry presets (
                    <code>US-CA-BAY</code>, <code>NG-LA</code>, <code>NG-ABJ</code>) are documented
                    demonstration fixtures, not a live global IoT sensor network.
                  </li>
                  <li>
                    <strong>Stellar Testnet Only:</strong> Upstream{' '}
                    <code>NethermindEth/stellar-risc0-verifier</code> is unaudited; Mainnet is
                    hard-disabled in code pending an independent security audit and 7-day Timelock
                    governance.
                  </li>
                  <li>
                    <strong>Off-Server Proving &amp; Read-Only Web Runtime:</strong> Heavy Groth16
                    proving runs off-server; the public Render app runs with zero secret keys in
                    Read-Only &amp; Live Simulation mode.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ── 11. Final CTA ── */}
        <section className="lp-cta-section" aria-labelledby="cta-heading">
          <div className="lp-container">
            <div className="lp-eyebrow" style={{ justifyContent: 'center' }}>
              <Cpu size={14} /> Ready for Independent Inspection
            </div>
            <h2 id="cta-heading" className="lp-cta-title">
              The future of environmental accountability is verifiable.
            </h2>
            <p className="lp-cta-sub">
              Explore the interactive dashboard, verify our genuine RISC Zero 3.2.0 Groth16 proof
              live on Stellar Protocol 30 Testnet, inspect every line of source code, or follow our
              5-page Judges&apos; Guide.
            </p>
            <div className="lp-cta-actions">
              <Link to="/overview" className="lp-btn lp-btn-primary">
                Launch Application <ArrowRight size={15} />
              </Link>
              <Link to="/verify" className="lp-btn lp-btn-secondary">
                <ShieldCheck size={15} /> Inspect Proofs
              </Link>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="lp-btn">
                View Source Code <ExternalLink size={14} />
              </a>
              <a href={JUDGES_GUIDE_URL} target="_blank" rel="noreferrer" className="lp-btn">
                <FileText size={15} /> Judges&apos; Guide (PDF)
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* ── 12. Professional Footer ── */}
      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-top">
            <div>
              <AirtraceLogo size={32} subtitle="Stellar Protocol 30 · RISC Zero 3.2.0" />
              <p style={{ margin: '10px 0 0', fontSize: '0.82rem', color: '#7c93b4', maxWidth: 380 }}>
                Open-source environmental incident verification protocol combining fixed-point Rust,
                BN254 Groth16 zero-knowledge proofs, and Stellar Soroban smart contracts.
              </p>
            </div>

            <div className="lp-footer-links" aria-label="Footer links">
              <Link to="/overview">Application Overview</Link>
              <Link to="/challenge">Truth Challenge</Link>
              <Link to="/verify">Proof Centre</Link>
              <Link to="/security">Security Command</Link>
              <a href={DEMO_VIDEO_URL} target="_blank" rel="noreferrer">
                Demo Video
              </a>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={JUDGES_GUIDE_URL} target="_blank" rel="noreferrer">
                Judges&apos; Guide PDF
              </a>
              <a
                href={`${GITHUB_URL}/blob/main/LICENSE`}
                target="_blank"
                rel="noreferrer"
              >
                Apache-2.0 License
              </a>
              <a
                href={`${GITHUB_URL}/blob/main/THIRD_PARTY_NOTICES.md`}
                target="_blank"
                rel="noreferrer"
              >
                Third-Party Notices
              </a>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <span>
              Copyright © 2026 Mioha-guru (AIRTRACE RESPONSE) · Licensed under Apache License 2.0
              (trade name reserved under Section 6).
            </span>
            <span>Built for Stellar Hacks: Full Orbit 2026 · Testnet Only</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
