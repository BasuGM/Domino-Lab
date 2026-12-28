'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import { generatePresetPaths, getPresetDefinition } from '@/lib/presets-bridge';
import { sitePath } from '@/lib/paths';
import { PlanViewSvg } from '@/components/three/WebGLFallback';

const BENTO_SLUGS: Array<{ slug: string; wide: boolean }> = [
  // Row 1: 2 / 1 / 1
  { slug: 'rainbow-spiral', wide: true },
  { slug: 'heart', wide: false },
  { slug: 'infinity', wide: false },
  // Row 2: 1 / 1 / 2
  { slug: 'flower', wide: false },
  { slug: 'concentric-circles', wide: false },
  { slug: 'double-wave', wide: true },
];

function BentoPresetCard({ slug, wide }: { slug: string; wide: boolean }) {
  const def = getPresetDefinition(slug);
  const [imgFailed, setImgFailed] = useState(false);
  const fallbackTiles = useMemo(
    () => (imgFailed ? generatePresetPaths(slug, undefined, 'bento').flatMap((p) => p.tiles) : []),
    [imgFailed, slug]
  );

  if (!def) return null;

  return (
    <Link
      href={`/playground/?preset=${def.slug}&palette=${encodeURIComponent(def.palette)}`}
      className={`bento-card${wide ? ' wide' : ''}`}
      aria-label={`Open ${def.name} (${def.pieceCount} pieces) in Playground`}
    >
      <div className="bento-preview-frame">
        {!imgFailed ? (
          <img
            src={sitePath(`/thumbnails/${def.slug}.png`)}
            alt={`${def.name} 3D domino arrangement`}
            className="bento-preview-img"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="bento-preview-img">
            <PlanViewSvg tiles={fallbackTiles} ariaLabel={`${def.name} plan view`} />
          </div>
        )}
      </div>

      <div className="bento-card-footer">
        <div style={{ minWidth: 0 }}>
          <h3 className="card-serif-title">{def.name}</h3>
          <p
            className="metrics"
            style={{
              fontSize: '14px',
              color: 'var(--ink-muted)',
              marginTop: '2px',
            }}
          >
            {def.pieceCount} pieces
            {def.startsCount > 1 ? ` · ${def.startsCount} starts` : ''}
          </p>
        </div>
        <span className="card-arrow-badge" aria-hidden="true">
          <ArrowUpRight size={17} strokeWidth={2} />
        </span>
      </div>
    </Link>
  );
}

export function BentoShowcase() {
  return (
    <section aria-labelledby="bento-heading">
      <div className="wrap">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '20px',
            marginBottom: '32px',
          }}
        >
          <div>
            <span className="capsule-mint" style={{ marginBottom: '14px' }}>
              Arrangements
            </span>
            <h2 id="bento-heading" className="section-heading">
              Small pieces. Big ideas.
            </h2>
          </div>

          <Link href="/gallery/" className="btn-outline">
            Explore all 12
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>

        <div className="bento">
          {BENTO_SLUGS.map((item) => (
            <BentoPresetCard key={item.slug} slug={item.slug} wide={item.wide} />
          ))}
        </div>
      </div>
    </section>
  );
}
