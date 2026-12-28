import React from 'react';
import { Cpu, Globe2, Layers, ShieldCheck } from 'lucide-react';

export function ArchitectureImpactPage() {
  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Environmental Accountability &amp; Systems Engineering</div>
          <h1 className="page-title">Global Impact &amp; Technical Architecture</h1>
          <p className="page-desc">
            Why cryptographically verifiable environmental reporting matters globally, how AIRTRACE
            RESPONSE runs BN254 Groth16 verification inside 8.07% of Stellar Protocol 30's CPU budget,
            and our explicit trust boundaries.
          </p>
        </div>
      </div>

      <section className="grid-3">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Globe2 size={18} color="#22d3ee" />
            <strong>Community &amp; Regulatory Trust</strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Particulate air pollution (PM2.5) causes millions of premature deaths annually, yet industrial
            exceedance reports are frequently disputed or silently edited. Committing datasets and policy
            versions to an immutable public ledger creates tamper-evident environmental accountability.
          </p>
        </div>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Cpu size={18} color="#10b981" />
            <strong>Zero-Float Deterministic Math</strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <code>airtrace-core</code> is <code>#![no_std]</code> with strictly checked fixed-point
            integers (<code>pm25_ug_m3_x100</code>). Identical telemetry and policy versions produce
            bit-identical SHA-256 commitments across Windows, Linux, and RISC Zero's <code>riscv32im</code> zkVM.
          </p>
        </div>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <ShieldCheck size={18} color="#f59e0b" />
            <strong>Stellar Protocol 30 Native BN254</strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Native Soroban BN254 pairing host functions reduce on-chain Groth16 verification to{' '}
            <strong>~32.26M CPU instructions (8.07% of 400M)</strong> and <strong>~216 KB RAM (0.52% of 40 MiB)</strong>,
            making zero-knowledge environmental verification practical at low settlement cost.
          </p>
        </div>
      </section>

      <section className="card">
        <h2><Layers size={17} /> Stellar Protocol 30 BN254 Verification Resource Footprint</h2>
        <div className="grid-2" style={{ marginTop: 14 }}>
          <div className="card-subtle">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
              <span>Soroban CPU Instructions (<code>verify()</code>)</span>
              <span className="mono">32,262,542 / 400,000,000 (8.07%)</span>
            </div>
            <div style={{ height: 10, background: '#0b1220', borderRadius: 999, overflow: 'hidden', border: '1px solid var(--border)' }}>
              <div style={{ width: '8.07%', height: '100%', background: 'var(--cyan)' }} />
            </div>
          </div>
          <div className="card-subtle">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 6 }}>
              <span>Soroban Memory Footprint (<code>verify()</code>)</span>
              <span className="mono">216,051 B / 41,943,040 B (0.52%)</span>
            </div>
            <div style={{ height: 10, background: '#0b1220', borderRadius: 999, overflow: 'hidden', border: '1px solid var(--border)' }}>
              <div style={{ width: '2%', height: '100%', background: 'var(--emerald)' }} />
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Explicit Security &amp; Trust Boundary Matrix</h2>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table>
            <thead>
              <tr>
                <th>Layer</th>
                <th>Verified Guarantee</th>
                <th>Explicit Limitation / Mitigation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Deterministic Core</strong></td>
                <td>Exact fixed-point PM2.5 aggregation &amp; monotonic timestamp checks</td>
                <td>Does not authenticate physical sensor hardware without signed feeds</td>
              </tr>
              <tr>
                <td><strong>RISC Zero 3.2.0 Groth16</strong></td>
                <td>Sound STARK→SNARK proof (<code>2026-12-01.1</code>, <code>0x2f34b762</code>); patches <code>&lt;= 3.1.0</code> CVEs</td>
                <td>Heavy proving runs strictly off-server (GitHub Actions / remote AVX2+ Linux)</td>
              </tr>
              <tr>
                <td><strong>Soroban Verifier Stack</strong></td>
                <td>Timelock-governed Router + EmergencyStop + stateless BN254 Verifier</td>
                <td>Upstream <code>stellar-risc0-verifier</code> is unaudited; Mainnet disabled pending audit</td>
              </tr>
              <tr>
                <td><strong>Web Server &amp; Storage</strong></td>
                <td>Non-root Docker, Read-Only default, timing-safe write auth, rate limiting</td>
                <td>Render free disk is ephemeral; Testnet ledger is permanent source of truth</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
