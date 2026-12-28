import React from 'react';
import { ExternalLink, PlayCircle } from 'lucide-react';

export const DEMO_VIDEO_ID = 'q4gGn9fMx4c';
export const DEMO_VIDEO_URL = `https://youtu.be/${DEMO_VIDEO_ID}`;
export const DEMO_VIDEO_EMBED_URL = `https://www.youtube-nocookie.com/embed/${DEMO_VIDEO_ID}?rel=0&modestbranding=1`;

interface DemoVideoPlayerProps {
  compact?: boolean;
}

export function DemoVideoPlayer({ compact = false }: DemoVideoPlayerProps) {
  return (
    <div style={{ width: '100%' }}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          background: '#060b14',
          borderRadius: compact ? 10 : 14,
          overflow: 'hidden',
          border: '1px solid #2c4670',
          boxShadow: compact
            ? '0 12px 32px rgba(0, 0, 0, 0.35)'
            : '0 28px 70px rgba(0, 0, 0, 0.45)',
        }}
      >
        <iframe
          src={DEMO_VIDEO_EMBED_URL}
          title="AIRTRACE RESPONSE — Official 3-Minute Hackathon Walkthrough Video"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            border: 0,
            display: 'block',
          }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginTop: 10,
          fontSize: '0.8rem',
          color: '#9fb4d1',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <PlayCircle size={14} color="#22d3ee" />
          Official Stellar Hacks: Full Orbit 2026 Walkthrough (03:00 · Live Testnet Demo)
        </span>
        <a
          href={DEMO_VIDEO_URL}
          target="_blank"
          rel="noreferrer"
          style={{
            color: '#22d3ee',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          Watch on YouTube <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
