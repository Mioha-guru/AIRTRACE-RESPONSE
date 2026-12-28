import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  Globe2,
  Home,
  Layers,
  LucideIcon,
  Menu,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAirtrace } from '../context/AirtraceContext';
import { AirtraceLogo } from './AirtraceLogo';

export function AppShell() {
  const { health } = useAirtrace();
  const [menuOpen, setMenuOpen] = useState(false);

  const navGroups: Array<{
    label: string;
    items: Array<{
      to: string;
      label: string;
      icon: LucideIcon;
      end?: boolean;
      highlight?: boolean;
    }>;
  }> = [
    {
      label: 'Overview & Experience',
      items: [
        { to: '/overview', label: 'Platform Overview', icon: Home, end: true },
        { to: '/challenge', label: 'Truth Challenge', icon: Compass, highlight: true },
      ],
    },
    {
      label: 'Environmental Intelligence',
      items: [
        { to: '/intelligence', label: 'Global Intelligence', icon: Globe2 },
        { to: '/telemetry', label: 'Telemetry Laboratory', icon: FlaskConical },
        { to: '/policy', label: 'Policy Simulator', icon: Scale },
      ],
    },
    {
      label: 'Stellar & Cryptographic Trust',
      items: [
        { to: '/incidents', label: 'Incident Explorer', icon: Database },
        { to: '/verify', label: 'Proof Verification', icon: ShieldCheck },
        { to: '/security', label: 'Security Command', icon: ShieldAlert },
        { to: '/architecture', label: 'Impact & Architecture', icon: Layers },
      ],
    },
  ];

  return (
    <div className="shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Link
            to="/"
            style={{ flex: 1, textDecoration: 'none' }}
            title="Return to AIRTRACE RESPONSE Homepage"
            onClick={() => setMenuOpen(false)}
          >
            <AirtraceLogo size={34} />
          </Link>
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {navGroups.map((g) => (
            <div key={g.label}>
              <div className="nav-section-label">{g.label}</div>
              {g.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `nav-link ${item.highlight ? 'challenge-link' : ''} ${isActive ? 'active' : ''}`
                    }
                  >
                    <Icon size={15} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.75rem',
              color: 'var(--cyan)',
              marginBottom: 8,
            }}
          >
            <ArrowLeft size={12} /> Public Homepage
          </Link>
          <div className="mono" style={{ color: 'var(--text-secondary)' }}>
            RISC Zero 3.2.0 · 0x2f34b762
          </div>
          <div>Stellar Protocol 30 Testnet Only</div>
          <div>Zero Mock Proofs · $0 Open Stack</div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation"
            >
              <Menu size={17} />
            </button>
            <span className="pill emerald">
              <span className={`pulse-dot ${health?.testnet_rpc.healthy ? '' : 'red'}`} />
              Stellar Testnet {health?.testnet_rpc.protocolVersion ? `P${health.testnet_rpc.protocolVersion}` : '...'}
              {health?.testnet_rpc.latestLedger ? ` · #${health.testnet_rpc.latestLedger}` : ''}
            </span>
          </div>

          <div className="topbar-pills">
            <span className="pill cyan">
              <ShieldCheck size={12} /> Verifier 0x{health?.contracts.risc0SelectorHex ?? '2f34b762'}
            </span>
            <span className="pill">
              <Cpu size={12} /> Rust airtrace-core #![no_std]
            </span>
            {health?.runtime_security && (
              <span className={`pill ${health.runtime_security.signing_configured ? 'cyan' : 'amber'}`}>
                <Activity size={12} />
                {!health.runtime_security.signing_configured
                  ? 'Read-Only & Simulate'
                  : health.runtime_security.write_auth_required
                    ? 'Write-Token Gated'
                    : 'Local Testnet Signing'}
              </span>
            )}
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
