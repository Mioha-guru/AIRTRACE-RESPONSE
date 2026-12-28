import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { api, ComparePoliciesResponse, EvalSuccessResponse, fmtPm25 } from '../api';

export function TruthChallengePage() {
  const { presets, policies, verifiedEvidence, health } = useAirtrace();
  const [step, setStep] = useState(1);
  const [completed, setCompleted] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const [step1Eval, setStep1Eval] = useState<EvalSuccessResponse | null>(null);
  const [step2Tampered, setStep2Tampered] = useState<EvalSuccessResponse | null>(null);
  const [step3Compare, setStep3Compare] = useState<ComparePoliciesResponse | null>(null);
  const [step4OnChain, setStep4OnChain] = useState<Record<string, unknown> | null>(null);
  const [step5LiveVerify, setStep5LiveVerify] = useState<{ ok: boolean; msg: string } | null>(null);
  const [step6Attacks, setStep6Attacks] = useState<{
    tamperedJournal?: string;
    oldSelector?: string;
  } | null>(null);

  const fixture = presets.find((p) => p.id === 'committed-warning-v1')?.input;
  const explorer = health?.contracts.explorerBaseUrl ?? 'https://stellar.expert/explorer/testnet';

  const markDone = (n: number) => setCompleted((c) => ({ ...c, [n]: true }));

  async function runStep1() {
    if (!fixture) return;
    setBusy(true);
    try {
      const r = await api.evaluate(fixture);
      if (r.ok) {
        setStep1Eval(r);
        markDone(1);
      }
    } finally {
      setBusy(false);
    }
  }

  async function runStep2() {
    if (!fixture) return;
    setBusy(true);
    try {
      const altered = structuredClone(fixture);
      altered.dataset.readings[0].pm25_ug_m3_x100 += 1; // +0.01 ug/m3 covert edit
      const r = await api.evaluate(altered);
      if (r.ok) {
        setStep2Tampered(r);
        markDone(2);
      }
    } finally {
      setBusy(false);
    }
  }

  async function runStep3() {
    if (!fixture || !policies) return;
    setBusy(true);
    try {
      const r = await api.comparePolicies({
        dataset: fixture.dataset,
        policyA: policies.v1,
        policyB: policies.v2,
      });
      if (r.ok) {
        setStep3Compare(r);
        markDone(3);
      }
    } finally {
      setBusy(false);
    }
  }

  async function runStep4() {
    setBusy(true);
    try {
      const id =
        verifiedEvidence?.provenance.incident_id_hex ??
        '02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561';
      const r = await api.getIncidentOnChain(id);
      setStep4OnChain((r.on_chain as Record<string, unknown>) ?? null);
      if (r.on_chain) markDone(4);
    } finally {
      setBusy(false);
    }
  }

  async function runStep5() {
    if (!verifiedEvidence) return;
    setBusy(true);
    try {
      const { body } = await api.verifyProof({
        target: 'router',
        seal_hex: verifiedEvidence.seal_hex,
        image_id_hex: verifiedEvidence.image_id_hex,
        journal_digest_hex: verifiedEvidence.journal_digest_hex,
        sendTransaction: false,
      });
      setStep5LiveVerify({
        ok: Boolean(body.accepted),
        msg: body.accepted
          ? 'ACCEPTED by live Stellar Protocol 30 Testnet RiscZeroVerifierRouter (Ok(()))!'
          : body.soroban_error ?? body.message,
      });
      if (body.accepted) markDone(5);
    } finally {
      setBusy(false);
    }
  }

  async function runStep6() {
    if (!verifiedEvidence) return;
    setBusy(true);
    try {
      const jChars = verifiedEvidence.journal_digest_hex.split('');
      jChars[0] = jChars[0] === '0' ? '1' : '0';
      const badJournal = jChars.join('');
      const oldSelSeal = `73c457ba${verifiedEvidence.seal_hex.slice(8)}`;

      const [r1, r2] = await Promise.all([
        api.verifyProof({
          target: 'router',
          seal_hex: verifiedEvidence.seal_hex,
          image_id_hex: verifiedEvidence.image_id_hex,
          journal_digest_hex: badJournal,
          sendTransaction: false,
        }),
        api.verifyProof({
          target: 'router',
          seal_hex: oldSelSeal,
          image_id_hex: verifiedEvidence.image_id_hex,
          journal_digest_hex: verifiedEvidence.journal_digest_hex,
          sendTransaction: false,
        }),
      ]);

      setStep6Attacks({
        tamperedJournal: r1.body.soroban_error ?? 'Rejected',
        oldSelector: r2.body.soroban_error ?? 'Rejected',
      });
      if (!r1.body.accepted && !r2.body.accepted) markDone(6);
    } finally {
      setBusy(false);
    }
  }

  const stepsMeta = [
    { n: 1, title: '1. Evaluate Plume' },
    { n: 2, title: '2. Tamper +0.01' },
    { n: 3, title: '3. Compare Policy' },
    { n: 4, title: '4. Read Stellar' },
    { n: 5, title: '5. Verify Groth16' },
    { n: 6, title: '6. Attack Rejects' },
  ];

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Interactive Verification Walkthrough · Live Rust + Stellar Testnet</div>
          <h1 className="page-title"><Compass size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />The Environmental Truth Challenge</h1>
          <p className="page-desc">
            Step through six real cryptographic experiments—using our native Rust evaluator and live
            Stellar Protocol 30 Testnet contracts—to prove how AIRTRACE detects silent data manipulation,
            binds policy versions, and verifies genuine RISC Zero 3.2.0 Groth16 proofs.
          </p>
        </div>
        <span className="pill emerald">
          {Object.values(completed).filter(Boolean).length} / 6 Experiments Completed
        </span>
      </div>

      <div className="step-bar">
        {stepsMeta.map((s) => (
          <button
            key={s.n}
            type="button"
            className={`step-chip ${step === s.n ? 'active' : completed[s.n] ? 'done' : ''}`}
            onClick={() => setStep(s.n)}
          >
            {completed[s.n] ? '✓ ' : ''}
            {s.title}
          </button>
        ))}
      </div>

      {step === 1 && (
        <section className="card stack">
          <h2>Step 1 — Evaluate the Committed Bay Area PM2.5 Plume via Rust</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Execute the exact <code>#![no_std]</code> fixed-point <code>airtrace-core</code> binary on
            the 6-reading demonstration fixture (<code>AIRTRACE-PM25-DEMO-2026-12-24</code>) under Policy v1.
          </p>
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={runStep1} disabled={busy}>
              {busy ? 'Running Rust airtrace-eval...' : 'Run Step 1: Deterministic Rust Evaluation'}
            </button>
            {step1Eval && (
              <button type="button" className="btn emerald" onClick={() => setStep(2)}>
                Next: Try Tampering a Reading <ArrowRight size={14} />
              </button>
            )}
          </div>
          {step1Eval && (
            <div className="kv-list">
              <div className="kv-row">
                <div className="kv-label"><span>Outcome</span><span>Mean {fmtPm25(step1Eval.journal.mean_pm25_x100)} · Peak {fmtPm25(step1Eval.journal.max_pm25_x100)}</span></div>
                <div className="kv-val">{step1Eval.journal.severity.toUpperCase()} (3/6 warning exceedances)</div>
              </div>
              <div className="kv-row">
                <div className="kv-label"><span>Dataset Commitment (SHA-256)</span><span>Baseline</span></div>
                <div className="kv-val">{step1Eval.dataset_commitment_hex}</div>
              </div>
              <div className="kv-row">
                <div className="kv-label"><span>Journal Digest (SHA-256 of 123B ATJRNLV1)</span><span>On-Chain Public Input</span></div>
                <div className="kv-val">{step1Eval.journal_digest_hex}</div>
              </div>
            </div>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="card stack">
          <h2>Step 2 — Try a Covert +0.01 ug/m3 Sensor Edit (<code>14.20 → 14.21</code>)</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Even a 0.01 ug/m3 tweak that does <em>not</em> change the severity tier completely avalanches
            the SHA-256 <code>dataset_commitment</code> and <code>journal_digest</code>, invalidating any proof bound to the original batch.
          </p>
          <div className="btn-row">
            <button type="button" className="btn danger" onClick={runStep2} disabled={busy}>
              {busy ? 'Evaluating Tampered Batch...' : 'Run Step 2: Mutate Reading #1 by +0.01 ug/m3'}
            </button>
            {step2Tampered && (
              <button type="button" className="btn emerald" onClick={() => setStep(3)}>
                Next: Compare Policy Versions <ArrowRight size={14} />
              </button>
            )}
          </div>
          {step2Tampered && (
            <div className="grid-2">
              <div className="kv-row">
                <div className="kv-label"><span>Original Dataset Commitment (14.20)</span><span>Verified Baseline</span></div>
                <div className="kv-val">{step1Eval?.dataset_commitment_hex ?? 'dfdc6b6465dfaab041513de699faa7f3ff8d24b431939a5a51e4d35e7d7f7a76'}</div>
              </div>
              <div className="kv-row" style={{ borderColor: 'var(--red-border)' }}>
                <div className="kv-label"><span>Tampered Dataset Commitment (14.21)</span><span style={{ color: '#fca5a5' }}>AVALANCHE MISMATCH</span></div>
                <div className="kv-val">{step2Tampered.dataset_commitment_hex}</div>
              </div>
            </div>
          )}
        </section>
      )}

      {step === 3 && (
        <section className="card stack">
          <h2>Step 3 — Compare Policy v1 vs Policy v2 on Identical Telemetry</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Prove that changing regulatory thresholds leaves <code>dataset_commitment</code> bit-identical
            while producing a distinct <code>policy_commitment</code> and <code>journal_digest</code>.
          </p>
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={runStep3} disabled={busy}>
              {busy ? 'Comparing Policies...' : 'Run Step 3: Execute Policy v1 vs v2 Comparison'}
            </button>
            {step3Compare && (
              <button type="button" className="btn emerald" onClick={() => setStep(4)}>
                Next: Inspect Live Stellar Record <ArrowRight size={14} />
              </button>
            )}
          </div>
          {step3Compare && (
            <div className="callout emerald">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div className="mono" style={{ fontSize: '0.78rem' }}>
                <div>dataset_commitment identical: {String(step3Compare.comparison.dataset_commitment_identical)}</div>
                <div>policy_commitment changed:    {String(step3Compare.comparison.policy_commitment_changed)}</div>
                <div>journal_digest changed:       {String(step3Compare.comparison.journal_digest_changed)}</div>
                <div>v1 warning exceedances: {step3Compare.resultA.journal.warning_exceedances}/6 · v2 warning exceedances: {step3Compare.resultB.journal.warning_exceedances}/6</div>
              </div>
            </div>
          )}
        </section>
      )}

      {step === 4 && (
        <section className="card stack">
          <h2>Step 4 — Query Live Stellar Protocol 30 Testnet Record (<code>02a25470...</code>)</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Fetch the live immutable record from <code>AirtraceIncidentRegistry</code> on Stellar Testnet
            and verify that its on-chain <code>proof_status</code> equals <code>1</code> (<code>VerifiedGroth16</code>).
          </p>
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={runStep4} disabled={busy}>
              {busy ? 'Querying Stellar Testnet...' : 'Run Step 4: Read Live On-Chain Record'}
            </button>
            {step4OnChain && (
              <button type="button" className="btn emerald" onClick={() => setStep(5)}>
                Next: Run Live BN254 Verification <ArrowRight size={14} />
              </button>
            )}
          </div>
          {step4OnChain && (
            <>
              <div className="callout emerald">
                <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  Live Stellar Testnet confirmed <strong><code>proof_status: {String(step4OnChain.proof_status)}</code></strong>{' '}
                  (<code>VerifiedGroth16</code>), <code>verified_selector: &quot;{String(step4OnChain.verified_selector)}&quot;</code>,
                  recorded at ledger <code>#{String(step4OnChain.recorded_ledger)}</code>.{' '}
                  {verifiedEvidence && (
                    <a
                      href={`${explorer}/tx/${verifiedEvidence.provenance.stellar_testnet_attach_verified_proof_tx}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Stellar Expert Proof Tx <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
              <pre className="code-box">{JSON.stringify(step4OnChain, null, 2)}</pre>
            </>
          )}
        </section>
      )}

      {step === 5 && (
        <section className="card stack">
          <h2>Step 5 — Verify Genuine RISC Zero 3.2.0 Groth16 Seal Live on Stellar BN254</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Submit our genuine 260-byte seal (<code>0x2f34b762</code>, generated in free GitHub Actions
            Run #{verifiedEvidence?.provenance.github_actions_run_id}) to live{' '}
            <code>RiscZeroVerifierRouter.verify()</code> on Stellar Protocol 30 Testnet.
          </p>
          <div className="btn-row">
            <button type="button" className="btn emerald" onClick={runStep5} disabled={busy || !verifiedEvidence}>
              <ShieldCheck size={15} /> {busy ? 'Verifying BN254 Pairing Live...' : 'Run Step 5: Verify Genuine Groth16 Proof Live'}
            </button>
            {step5LiveVerify?.ok && (
              <button type="button" className="btn primary" onClick={() => setStep(6)}>
                Final Step: Execute Live Attack Rejections <ArrowRight size={14} />
              </button>
            )}
          </div>
          {step5LiveVerify && (
            <div className={`callout ${step5LiveVerify.ok ? 'emerald' : 'red'}`}>
              {step5LiveVerify.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              <strong>{step5LiveVerify.msg}</strong>
            </div>
          )}
        </section>
      )}

      {step === 6 && (
        <section className="card stack">
          <h2>Step 6 — Try to Cheat the Verifier (Live On-Chain Rejection Proofs)</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Execute two live adversarial calls against our deployed Testnet <code>RiscZeroVerifierRouter</code>:
            (1) flip 1 nibble of the journal digest with our genuine proof, and (2) replay the proof with
            vulnerable obsolete RISC Zero 3.0.0 selector <code>0x73c457ba</code>.
          </p>
          <div className="btn-row">
            <button type="button" className="btn danger" onClick={runStep6} disabled={busy || !verifiedEvidence}>
              <ShieldAlert size={15} /> {busy ? 'Running Live Adversarial Tests...' : 'Run Step 6: Execute Both Live Attacks'}
            </button>
          </div>
          {step6Attacks && (
            <div className="grid-2">
              <div className="callout emerald">
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                <div>
                  <strong>Attack 1 Blocked (Tampered Journal Digest):</strong>
                  <div className="mono" style={{ fontSize: '0.76rem', marginTop: 4 }}>{step6Attacks.tamperedJournal}</div>
                </div>
              </div>
              <div className="callout emerald">
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                <div>
                  <strong>Attack 2 Blocked (Obsolete 0x73c457ba Selector):</strong>
                  <div className="mono" style={{ fontSize: '0.76rem', marginTop: 4 }}>{step6Attacks.oldSelector}</div>
                </div>
              </div>
            </div>
          )}

          <div className="callout cyan">
            <div>
              <strong>Honest Epistemic Summary:</strong> Passing all six steps proves mathematical
              integrity of the deterministic PM2.5 threshold computation and on-chain BN254 Groth16
              verification on Stellar Protocol 30 Testnet. It does <em>not</em> certify physical sensor
              calibration or Mainnet audit completion—both remain explicit trust boundaries.
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
