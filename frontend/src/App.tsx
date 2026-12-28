import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AirtraceProvider } from './context/AirtraceContext';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { LandingPage } from './pages/LandingPage';
import { GlobalIntelligencePage } from './pages/GlobalIntelligencePage';
import { TelemetryLabPage } from './pages/TelemetryLabPage';
import { PolicySimulatorPage } from './pages/PolicySimulatorPage';
import { IncidentExplorerPage } from './pages/IncidentExplorerPage';
import { ProofVerificationPage } from './pages/ProofVerificationPage';
import { SecurityCommandPage } from './pages/SecurityCommandPage';
import { ArchitectureImpactPage } from './pages/ArchitectureImpactPage';
import { TruthChallengePage } from './pages/TruthChallengePage';

export default function App() {
  return (
    <BrowserRouter>
      <AirtraceProvider>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route element={<AppShell />}>
            <Route path="/overview" element={<LandingPage />} />
            <Route path="/intelligence" element={<GlobalIntelligencePage />} />
            <Route path="/telemetry" element={<TelemetryLabPage />} />
            <Route path="/policy" element={<PolicySimulatorPage />} />
            <Route path="/incidents" element={<IncidentExplorerPage />} />
            <Route path="/incidents/:id" element={<IncidentExplorerPage />} />
            <Route path="/verify" element={<ProofVerificationPage />} />
            <Route path="/security" element={<SecurityCommandPage />} />
            <Route path="/architecture" element={<ArchitectureImpactPage />} />
            <Route path="/challenge" element={<TruthChallengePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AirtraceProvider>
    </BrowserRouter>
  );
}
