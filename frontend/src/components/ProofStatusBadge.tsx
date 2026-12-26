import React from 'react';
import { Clock, Database, ShieldCheck } from 'lucide-react';
import { StoredIncident } from '../api';

export function ProofStatusBadge({ status }: { status: StoredIncident['proof_status'] }) {
  if (status === 'VERIFIED_GROTH16') {
    return (
      <span className="pill emerald" title="Cryptographically verified on Stellar Soroban via RiscZeroGroth16Verifier (0x2f34b762)">
        <ShieldCheck size={12} /> Verified Groth16
      </span>
    );
  }
  if (status === 'AWAITING_GROTH16_PROOF') {
    return (
      <span className="pill amber" title="Deterministic commitment anchored on Stellar Testnet; not yet cryptographically proven">
        <Clock size={12} /> Awaiting Groth16 Proof
      </span>
    );
  }
  return (
    <span className="pill" title="Evaluated deterministically in local session only; not anchored on-chain">
      <Database size={12} /> Local Only
    </span>
  );
}
