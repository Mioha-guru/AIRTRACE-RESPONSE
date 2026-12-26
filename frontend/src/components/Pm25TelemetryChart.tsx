import React, { useState } from 'react';
import { Pm25Reading, ThresholdPolicy, fmtPm25 } from '../api';

interface Props {
  readings: Pm25Reading[];
  policy: ThresholdPolicy;
  title?: string;
}

export function Pm25TelemetryChart({ readings, policy, title }: Props) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!readings.length) {
    return <div className="callout">No PM2.5 sensor readings loaded.</div>;
  }

  const maxData = Math.max(...readings.map((r) => r.pm25_ug_m3_x100), policy.critical_x100 * 1.08, 2000);
  const yMax = Math.ceil(maxData / 1000) * 1000;
  const W = 640;
  const H = 220;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const yPos = (val: number) => padT + chartH - (Math.min(val, yMax) / yMax) * chartH;
  const barGap = 10;
  const slotW = chartW / readings.length;
  const barW = Math.max(14, Math.min(54, slotW - barGap));

  function barColor(val: number): string {
    if (val >= policy.critical_x100) return '#ef4444';
    if (val >= policy.warning_x100) return '#f59e0b';
    if (val >= policy.advisory_x100) return '#22d3ee';
    return '#10b981';
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(yMax * f));
  const active = hoverIdx !== null ? readings[hoverIdx] : null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: '0.76rem', color: 'var(--muted)', fontWeight: 600 }}>
          {title ?? 'PM2.5 Concentration Profile (Fixed-Point ug/m3)'}
        </span>
        <div style={{ display: 'flex', gap: 12, fontSize: '0.72rem' }}>
          <span style={{ color: '#22d3ee' }}>--- Adv {(policy.advisory_x100 / 100).toFixed(0)}</span>
          <span style={{ color: '#f59e0b' }}>--- Warn {(policy.warning_x100 / 100).toFixed(0)}</span>
          <span style={{ color: '#ef4444' }}>--- Crit {(policy.critical_x100 / 100).toFixed(0)}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', background: '#060b14', borderRadius: 8, border: '1px solid var(--border)' }}
        role="img"
        aria-label="PM2.5 telemetry threshold chart"
      >
        {/* Horizontal gridlines */}
        {yTicks.map((t) => {
          const y = yPos(t);
          return (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#16243a" strokeWidth={1} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fill="#6f87aa" fontSize={10} fontFamily="monospace">
                {(t / 100).toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Policy Threshold Lines */}
        {[
          { val: policy.advisory_x100, color: '#22d3ee' },
          { val: policy.warning_x100, color: '#f59e0b' },
          { val: policy.critical_x100, color: '#ef4444' },
        ].map((line) => (
          <line
            key={line.color}
            x1={padL}
            x2={W - padR}
            y1={yPos(line.val)}
            y2={yPos(line.val)}
            stroke={line.color}
            strokeDasharray="5 4"
            strokeWidth={1.2}
            opacity={0.78}
          />
        ))}

        {/* Bars */}
        {readings.map((r, i) => {
          const cx = padL + slotW * i + slotW / 2;
          const x = cx - barW / 2;
          const y = yPos(r.pm25_ug_m3_x100);
          const h = Math.max(2, padT + chartH - y);
          const isHover = hoverIdx === i;
          return (
            <g
              key={`${r.sensor_id}-${i}`}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={3}
                fill={barColor(r.pm25_ug_m3_x100)}
                opacity={isHover ? 1 : 0.82}
                stroke={isHover ? '#ffffff' : 'none'}
                strokeWidth={1.2}
              />
              <text
                x={cx}
                y={y - 5}
                textAnchor="middle"
                fill="#dbeafe"
                fontSize={9.5}
                fontFamily="monospace"
              >
                {(r.pm25_ug_m3_x100 / 100).toFixed(1)}
              </text>
              <text
                x={cx}
                y={H - 16}
                textAnchor="middle"
                fill="#8ba2c2"
                fontSize={9}
                fontFamily="monospace"
              >
                {r.sensor_id.slice(-7)}
              </text>
            </g>
          );
        })}
      </svg>

      <div style={{ minHeight: 22, marginTop: 6, fontSize: '0.75rem', color: 'var(--text-secondary)' }} className="mono">
        {active ? (
          <>
            Selected: <strong>{active.sensor_id}</strong> · {fmtPm25(active.pm25_ug_m3_x100)} · lat{' '}
            {(active.lat_e6 / 1e6).toFixed(4)}, lon {(active.lon_e6 / 1e6).toFixed(4)}
          </>
        ) : (
          'Hover any reading bar to inspect exact fixed-point concentration and sensor coordinates.'
        )}
      </div>
    </div>
  );
}
