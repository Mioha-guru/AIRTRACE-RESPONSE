import React, { useState } from 'react';

export interface GeoMarker {
  id: string;
  label: string;
  region: string;
  lat: number;
  lon: number;
  severity: 'Normal' | 'Advisory' | 'Warning' | 'Critical';
  peakPm25X100: number;
  sourceKind: 'ON_CHAIN_VERIFIED' | 'ON_CHAIN_AWAITING' | 'DEMO_PRESET';
  subtitle: string;
}

interface Props {
  markers: GeoMarker[];
  selectedId: string | null;
  onSelect: (marker: GeoMarker) => void;
}

type ViewportKey = 'global' | 'us-ca' | 'west-africa';

const VIEWPORTS: Record<
  ViewportKey,
  { label: string; lonMin: number; lonMax: number; latMin: number; latMax: number }
> = {
  global: { label: 'Global Coordinate Grid', lonMin: -180, lonMax: 180, latMin: -60, latMax: 78 },
  'us-ca': { label: 'US-CA-BAY (Verified Fixture)', lonMin: -130, lonMax: -114, latMin: 32, latMax: 42 },
  'west-africa': { label: 'NG-LA / NG-ABJ (Demo Presets)', lonMin: -2, lonMax: 14, latMin: 2, latMax: 13 },
};

// Simplified clean cartographic continent silhouettes (lon/lat degrees) for visual context
const CONTINENTS: Array<Array<[number, number]>> = [
  // North America
  [[-168, 66], [-140, 70], [-95, 72], [-60, 52], [-75, 35], [-81, 25], [-97, 26], [-105, 20], [-84, 9], [-118, 33], [-125, 49], [-150, 60]],
  // South America
  [[-80, 10], [-60, 6], [-35, -6], [-40, -23], [-58, -38], [-69, -54], [-75, -45], [-71, -18], [-81, -5]],
  // Europe
  [[-10, 36], [0, 44], [5, 52], [10, 58], [28, 70], [42, 66], [42, 46], [28, 41], [15, 38], [3, 40]],
  // Africa
  [[-17, 15], [-6, 35], [10, 37], [33, 31], [43, 12], [51, 11], [40, -10], [33, -26], [20, -35], [12, -16], [9, 4], [-8, 5]],
  // Asia
  [[42, 66], [90, 73], [142, 68], [160, 60], [140, 42], [122, 31], [109, 20], [100, 13], [80, 8], [67, 24], [56, 26], [36, 36], [42, 46]],
  // Australia
  [[114, -22], [130, -12], [143, -11], [153, -28], [147, -38], [131, -32], [115, -34]],
];

function severityColor(s: GeoMarker['severity']): string {
  if (s === 'Critical') return '#ef4444';
  if (s === 'Warning') return '#f59e0b';
  if (s === 'Advisory') return '#22d3ee';
  return '#10b981';
}

export function GeospatialIncidentMap({ markers, selectedId, onSelect }: Props) {
  const [view, setView] = useState<ViewportKey>('global');
  const vp = VIEWPORTS[view];
  const W = 820;
  const H = 370;

  const project = (lon: number, lat: number): [number, number] => {
    const x = ((lon - vp.lonMin) / (vp.lonMax - vp.lonMin)) * W;
    const y = ((vp.latMax - lat) / (vp.latMax - vp.latMin)) * H;
    return [x, y];
  };

  const lonStep = view === 'global' ? 30 : 2;
  const latStep = view === 'global' ? 20 : 2;
  const lonLines: number[] = [];
  for (let lo = Math.ceil(vp.lonMin / lonStep) * lonStep; lo <= vp.lonMax; lo += lonStep) lonLines.push(lo);
  const latLines: number[] = [];
  for (let la = Math.ceil(vp.latMin / latStep) * latStep; la <= vp.latMax; la += latStep) latLines.push(la);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <div className="btn-row">
          {(Object.keys(VIEWPORTS) as ViewportKey[]).map((k) => (
            <button
              key={k}
              type="button"
              className={`btn sm ${view === k ? 'primary' : ''}`}
              onClick={() => setView(k)}
            >
              {VIEWPORTS[k].label}
            </button>
          ))}
        </div>
        <span className="pill amber" style={{ fontSize: '0.7rem' }}>
          Recorded Testnet &amp; Demo Datasets Only — Not a Live Sensor Network
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{
          width: '100%',
          height: 'auto',
          background: '#050a13',
          borderRadius: 10,
          border: '1px solid var(--border)',
          display: 'block',
        }}
        role="img"
        aria-label="Geospatial environmental incident coordinate map"
      >
        {/* Graticules */}
        {lonLines.map((lo) => {
          const [x] = project(lo, vp.latMax);
          return (
            <g key={`lon-${lo}`}>
              <line x1={x} x2={x} y1={0} y2={H} stroke="#101d32" strokeWidth={1} />
              <text x={x + 3} y={H - 6} fill="#4d658a" fontSize={9} fontFamily="monospace">
                {lo}°
              </text>
            </g>
          );
        })}
        {latLines.map((la) => {
          const [, y] = project(vp.lonMin, la);
          return (
            <g key={`lat-${la}`}>
              <line x1={0} x2={W} y1={y} y2={y} stroke="#101d32" strokeWidth={1} />
              <text x={6} y={y - 3} fill="#4d658a" fontSize={9} fontFamily="monospace">
                {la}°
              </text>
            </g>
          );
        })}

        {/* Continent outlines */}
        {CONTINENTS.map((poly, idx) => {
          const pts = poly
            .map(([lo, la]) => project(lo, la))
            .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' ');
          return (
            <polygon
              key={idx}
              points={pts}
              fill="#0d1a2e"
              stroke="#1f3557"
              strokeWidth={1}
            />
          );
        })}

        {/* Plotted real dataset markers with collision-free smart label offsets */}
        {markers.map((m) => {
          const [x, y] = project(m.lon, m.lat);
          if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return null;
          const color = severityColor(m.severity);
          const isSelected = selectedId === m.id;
          // Prevent Lagos (NG-LA) & Abuja (NG-ABJ) labels colliding on global view
          const isAbujaGlobal = view === 'global' && m.region.startsWith('NG-ABJ');
          const isLagosGlobal = view === 'global' && m.region.startsWith('NG-LA');
          const dx = isLagosGlobal ? -148 : 14;
          const dy = isAbujaGlobal ? -28 : isLagosGlobal ? 18 : -16;
          const boxX = Math.max(8, Math.min(W - 156, x + dx));
          const boxY = Math.max(8, Math.min(H - 38, y + dy));
          return (
            <g
              key={m.id}
              onClick={() => onSelect(m)}
              style={{ cursor: 'pointer' }}
            >
              {(isAbujaGlobal || isLagosGlobal) && (
                <line
                  x1={x}
                  y1={y}
                  x2={isLagosGlobal ? boxX + 144 : boxX}
                  y2={boxY + 15}
                  stroke={color}
                  strokeOpacity={0.55}
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 17 : 12}
                fill={color}
                opacity={isSelected ? 0.28 : 0.16}
              />
              {m.sourceKind === 'ON_CHAIN_VERIFIED' && (
                <circle
                  cx={x}
                  cy={y}
                  r={10}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={1.6}
                  strokeDasharray="3 2"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 6.5 : 5}
                fill={color}
                stroke="#ffffff"
                strokeWidth={isSelected ? 2 : 1.2}
              />
              <rect
                x={boxX}
                y={boxY}
                width={146}
                height={30}
                rx={5}
                fill="#060b14"
                fillOpacity={0.88}
                stroke={isSelected ? color : '#1e3150'}
                strokeWidth={1}
              />
              <text
                x={boxX + 7}
                y={boxY + 12}
                fill="#eaf1fb"
                fontSize={10}
                fontWeight={600}
                fontFamily="monospace"
              >
                {m.region}
              </text>
              <text
                x={boxX + 7}
                y={boxY + 24}
                fill="#94a3b8"
                fontSize={8.5}
                fontFamily="monospace"
              >
                {(m.peakPm25X100 / 100).toFixed(1)} ug/m3 · {m.severity}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
