import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  DemoPreset,
  HealthResponse,
  ProofVerificationLogEntry,
  StoredIncident,
  ThresholdPolicy,
  VerifiedProofEvidence,
  VerifierStatusResponse,
} from '../api';

interface AirtraceContextValue {
  health: HealthResponse | null;
  verifierStatus: VerifierStatusResponse | null;
  presets: DemoPreset[];
  policies: { v1: ThresholdPolicy; v2: ThresholdPolicy } | null;
  incidents: StoredIncident[];
  verLogs: ProofVerificationLogEntry[];
  verifiedEvidence: VerifiedProofEvidence | null;
  writeToken: string;
  setWriteToken: (val: string) => void;
  loadingInitial: boolean;
  busyVerifier: boolean;
  error: string | null;
  refreshIncidents: (sync?: boolean) => Promise<void>;
  refreshVerifier: () => Promise<void>;
}

const AirtraceContext = createContext<AirtraceContextValue | null>(null);

export function AirtraceProvider({ children }: { children: React.ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [verifierStatus, setVerifierStatus] = useState<VerifierStatusResponse | null>(null);
  const [presets, setPresets] = useState<DemoPreset[]>([]);
  const [policies, setPolicies] = useState<{ v1: ThresholdPolicy; v2: ThresholdPolicy } | null>(null);
  const [incidents, setIncidents] = useState<StoredIncident[]>([]);
  const [verLogs, setVerLogs] = useState<ProofVerificationLogEntry[]>([]);
  const [verifiedEvidence, setVerifiedEvidence] = useState<VerifiedProofEvidence | null>(null);
  const [writeToken, setWriteToken] = useState('');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [busyVerifier, setBusyVerifier] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshIncidents = useCallback(async (sync = false) => {
    const res = await api.listIncidents(sync);
    setIncidents(res.incidents);
    setVerLogs(res.verification_logs);
  }, []);

  const refreshVerifier = useCallback(async () => {
    setBusyVerifier(true);
    try {
      const vs = await api.getVerifierStatus();
      setVerifierStatus(vs);
    } finally {
      setBusyVerifier(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [h, p, inc, ev] = await Promise.all([
          api.getHealth(),
          api.getPresets(),
          api.listIncidents(true),
          api.getVerifiedProofEvidence().catch(() => null),
        ]);
        if (!active) return;
        setHealth(h);
        setPresets(p.presets);
        setPolicies(p.policies);
        setIncidents(inc.incidents);
        setVerLogs(inc.verification_logs);
        setVerifiedEvidence(ev);
      } catch (err) {
        if (active) setError(String(err));
      } finally {
        if (active) setLoadingInitial(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AirtraceContext.Provider
      value={{
        health,
        verifierStatus,
        presets,
        policies,
        incidents,
        verLogs,
        verifiedEvidence,
        writeToken,
        setWriteToken,
        loadingInitial,
        busyVerifier,
        error,
        refreshIncidents,
        refreshVerifier,
      }}
    >
      {children}
    </AirtraceContext.Provider>
  );
}

export function useAirtrace() {
  const ctx = useContext(AirtraceContext);
  if (!ctx) throw new Error('useAirtrace must be used within AirtraceProvider');
  return ctx;
}
