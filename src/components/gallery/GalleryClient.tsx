'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Shuffle } from 'lucide-react';
import type { PresetCategory } from '@/lib/domino-types';
import {
  PALETTES,
  PRESET_DEFINITIONS,
  generatePresetPaths,
} from '@/lib/presets-bridge';
import { loadGalleryState, saveGalleryState } from '@/lib/storage';
import { sitePath } from '@/lib/paths';
import { PlanViewSvg } from '@/components/three/WebGLFallback';

type FilterCategory = 'All' | PresetCategory;
type SortMode = 'featured' | 'count' | 'name';

const CATEGORIES: FilterCategory[] = ['All', 'Geometric', 'Organic', 'Patterns'];

function GalleryCard({
  slug,
  name,
  pieceCount,
  startsCount,
  palette,
  onBeforeNavigate,
}: {
  slug: string;
  name: string;
  pieceCount: number;
  startsCount: number;
  palette: keyof typeof PALETTES;
  onBeforeNavigate: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const fallbackTiles = useMemo(
    () => (imgFailed ? generatePresetPaths(slug, undefined, 'gal').flatMap((p) => p.tiles) : []),
    [imgFailed, slug]
  );

  const swatches = PALETTES[palette] ?? PALETTES.Rainbow;
  const href = `/playground/?preset=${slug}&palette=${encodeURIComponent(palette)}`;

  return (
    <article className="bento-card" data-testid={`gallery-card-${slug}`}>
      <Link
        href={href}
        onClick={onBeforeNavigate}
        style={{ display: 'block' }}
        aria-label={`Preview ${name} arrangement`}
      >
        <div className="bento-preview-frame">
          {!imgFailed ? (
            <img
              src={sitePath(`/thumbnails/${slug}.png`)}
              alt={`${name} 3D domino arrangement`}
              className="bento-preview-img"
              loading="lazy"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className="bento-preview-img">
              <PlanViewSvg tiles={fallbackTiles} ariaLabel={`${name} plan view`} />
            </div>
          )}
        </div>
      </Link>

      <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <h2 className="card-serif-title">{name}</h2>
            <p className="metrics" style={{ fontSize: '14px', color: 'var(--ink-muted)', marginTop: '2px' }}>
              {pieceCount} pieces
              {startsCount > 1 ? ` · ${startsCount} starts` : ''}
            </p>
          </div>

          <div
            aria-label={`${palette} palette swatches`}
            title={palette}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', paddingTop: '6px' }}
          >
            {swatches.slice(0, 5).map((hex, idx) => (
              <span
                key={idx}
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '999px',
                  background: hex,
                  border: hex === '#fafafa' ? '1px solid rgba(0,0,0,0.16)' : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <Link
          href={href}
          onClick={onBeforeNavigate}
          className="btn-outline btn-outline-sm"
          style={{ justifyContent: 'space-between', width: '100%' }}
        >
          <span>Remix in Playground</span>
          <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function GalleryClient() {
  const router = useRouter();
  const [category, setCategory] = useState<FilterCategory>('All');
  const [sort, setSort] = useState<SortMode>('featured');

  // Restore saved gallery filter, sort, and scroll position on return
  useEffect(() => {
    const saved = loadGalleryState();
    setCategory(saved.category);
    setSort(saved.sort);
    if (saved.scrollY > 0) {
      window.requestAnimationFrame(() => {
        window.scrollTo(0, saved.scrollY);
      });
    }
  }, []);

  const persistState = (nextCat = category, nextSort = sort) => {
    saveGalleryState({
      category: nextCat,
      sort: nextSort,
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    });
  };

  const handleCategoryChange = (next: FilterCategory) => {
    setCategory(next);
    persistState(next, sort);
  };

  const handleSortChange = (next: SortMode) => {
    setSort(next);
    persistState(category, next);
  };

  const filtered = useMemo(() => {
    const list =
      category === 'All'
        ? [...PRESET_DEFINITIONS]
        : PRESET_DEFINITIONS.filter((p) => p.category === category);

    if (sort === 'count') {
      list.sort((a, b) => a.pieceCount - b.pieceCount);
    } else if (sort === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [category, sort]);

  const handleSurpriseMe = () => {
    persistState();
    const pool = filtered.length > 0 ? filtered : PRESET_DEFINITIONS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/playground/?preset=${pick.slug}&palette=${encodeURIComponent(pick.palette)}`);
  };

  return (
    <main style={{ paddingTop: 'clamp(28px, 5vh, 52px)', paddingBottom: '96px' }}>
      <div className="wrap">
        {/* Header block */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '24px',
            marginBottom: '40px',
          }}
        >
          <div style={{ maxWidth: '580px' }}>
            <span className="capsule-sky" style={{ marginBottom: '14px' }}>
              12 curated arrangements
            </span>
            <h1 className="display-hero" style={{ marginBottom: '14px' }}>
              A little inspiration.
            </h1>
            <p className="lead-copy">
              Every layout is tested in live physics — from a single 20-piece line to a 200-piece
              simultaneous grand finale. Pick one to remix.
            </p>
          </div>

          <button
            type="button"
            className="cta"
            onClick={handleSurpriseMe}
            data-testid="gallery-surprise-btn"
          >
            <Shuffle size={16} aria-hidden="true" />
            Surprise me
          </button>
        </div>

        {/* Filter & Sort Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '28px',
          }}
        >
          <div className="segmented" role="group" aria-label="Filter arrangements by category">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className="segmented-btn"
                aria-pressed={category === cat}
                onClick={() => handleCategoryChange(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
            <label
              htmlFor="gallery-sort"
              style={{ fontSize: '14px', fontWeight: 500, color: 'var(--ink-muted)' }}
            >
              Sort
            </label>
            <select
              id="gallery-sort"
              value={sort}
              onChange={(e) => handleSortChange(e.target.value as SortMode)}
              style={{
                height: '40px',
                padding: '0 32px 0 14px',
                borderRadius: '14px',
                border: '1px solid var(--hairline)',
                background: '#ffffff',
                color: 'var(--ink-heading)',
                fontSize: '14px',
                fontWeight: 500,
              }}
            >
              <option value="featured">Featured</option>
              <option value="count">Piece count</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Responsive 3 -> 2 -> 1 Gallery Grid */}
        <div className="gallery">
          {filtered.map((item) => (
            <GalleryCard
              key={item.slug}
              slug={item.slug}
              name={item.name}
              pieceCount={item.pieceCount}
              startsCount={item.startsCount}
              palette={item.palette}
              onBeforeNavigate={() => persistState()}
            />
          ))}
        </div>
      </div>
    </main>
  );
}
