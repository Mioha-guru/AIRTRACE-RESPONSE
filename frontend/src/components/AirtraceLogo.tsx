import React from 'react';
import airtraceIcon from '../assets/airtrace-icon.png';
import airtraceFullLogo from '../assets/airtrace-logo.jpg';

interface AirtraceLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  variant?: 'icon' | 'full';
}

export function AirtraceLogo({
  size = 38,
  showWordmark = true,
  subtitle = 'Environmental Proof Protocol',
  variant = 'icon',
}: AirtraceLogoProps) {
  if (variant === 'full') {
    return (
      <img
        src={airtraceFullLogo}
        alt="AIRTRACE RESPONSE"
        width={size}
        height={size}
        style={{
          borderRadius: 12,
          border: '1px solid rgba(34, 211, 238, 0.28)',
          display: 'block',
          objectFit: 'cover',
        }}
      />
    );
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 11 }}>
      <img
        src={airtraceIcon}
        alt={showWordmark ? '' : 'AIRTRACE RESPONSE'}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: 9,
          border: '1px solid rgba(34, 211, 238, 0.36)',
          background: '#050a14',
          objectFit: 'cover',
          flexShrink: 0,
          display: 'block',
        }}
      />
      {showWordmark && (
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
          <span
            style={{
              fontSize: '0.92rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              color: '#eaf1fb',
            }}
          >
            AIRTRACE RESPONSE
          </span>
          {subtitle && (
            <span
              style={{
                fontSize: '0.68rem',
                color: '#7c93b4',
                letterSpacing: '0.02em',
                marginTop: 2,
              }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
