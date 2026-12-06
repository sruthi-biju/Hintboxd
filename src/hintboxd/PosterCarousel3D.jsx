import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { POSTER_MANIFEST } from '../lib/poster-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';

export function PosterCarousel3D({
  items,
  activeIndex,
  onChange,
  itemType = 'challenge',
  ariaLabel = 'Challenge poster carousel',
  renderRibbon,
}) {
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200,
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const canNavigate = items.length > 1;
  useEffect(() => {
    if (!canNavigate) return;
    const onKey = (event) => {
      if (event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'ArrowLeft') {
        onChange((activeIndex - 1 + items.length) % items.length);
      } else if (event.key === 'ArrowRight') {
        onChange((activeIndex + 1) % items.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, canNavigate, items.length, onChange]);

  const step = (dir) => {
    if (canNavigate) onChange((activeIndex + dir + items.length) % items.length);
  };

  // Responsive spacing so 320px/390px screens never overflow horizontally
  const xStep = viewportWidth <= 420 ? 92 : viewportWidth <= 760 ? 145 : 210;
  const active = items[activeIndex];

  return (
    <div className="hb-carousel-stage" role="region" aria-label={ariaLabel}>
      <div
        className="hb-carousel-glow"
        style={{ background: active.accent }}
        aria-hidden="true"
      />

      {canNavigate && (
        <motion.button
          type="button"
          className="hb-carousel-arrow left"
          onClick={() => step(-1)}
          whileTap={{ scale: 0.9 }}
          aria-label={`Previous ${itemType}`}
        >
          <ChevronLeft size={22} />
        </motion.button>
      )}

      {items.map((item, idx) => {
        let offset = idx - activeIndex;
        // Wrap circularly for smooth 5-card symmetry
        if (offset > items.length / 2) offset -= items.length;
        if (offset < -items.length / 2) offset += items.length;

        const abs = Math.abs(offset);
        const isActive = offset === 0;
        if (abs > 2) return null;

        const x = offset * xStep * (abs === 2 ? 0.88 : 1);
        const scale = isActive ? 1.04 : abs === 1 ? 0.84 : 0.69;
        const rotateY = offset * -17;
        const rotateZ = offset * 2.2;
        const y = isActive ? -6 : abs === 1 ? 10 : 24;
        const opacity = isActive ? 1 : abs === 1 ? 0.86 : 0.56;
        const zIndex = 20 - abs * 5;

        return (
          <motion.div
            key={item.id}
            className={`hb-poster-card ${isActive ? 'is-active' : ''}`}
            style={{ zIndex }}
            initial={false}
            animate={{
              x,
              y,
              scale,
              rotateY,
              rotateZ,
              opacity,
              filter: isActive ? 'brightness(1.03)' : `brightness(${abs === 1 ? 0.72 : 0.5})`,
            }}
            whileHover={
              isActive
                ? { scale: 1.07, y: -12 }
                : { scale: scale + 0.04, filter: 'brightness(0.9)' }
            }
            transition={{
              type: 'spring',
              stiffness: 240,
              damping: 26,
              mass: 0.9,
            }}
            drag={canNavigate ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={(_e, info) => {
              if (info.offset.x < -50) step(1);
              else if (info.offset.x > 50) step(-1);
            }}
            onClick={() => onChange(idx)}
            role="button"
            tabIndex={0}
            aria-label={`${item.title} (${item.badge})`}
            aria-pressed={isActive}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChange(idx);
              }
            }}
          >
            <ResponsiveImage
              className="hb-poster-img"
              src={item.poster}
              entry={item.imageEntry || POSTER_MANIFEST[item.poster]}
              alt=""
              sizes="(max-width: 640px) 72vw, 320px"
              loading={isActive ? 'eager' : 'lazy'}
              fetchPriority={isActive ? 'high' : undefined}
            />
            {renderRibbon ? renderRibbon(item) : (
              <div className={`hb-poster-ribbon ${item.playable ? 'live' : ''}`}>
                <span>{item.playable ? '● READY' : 'LOCKED'}</span>
                <span>{item.badge}</span>
              </div>
            )}
          </motion.div>
        );
      })}

      {canNavigate && (
        <motion.button
          type="button"
          className="hb-carousel-arrow right"
          onClick={() => step(1)}
          whileTap={{ scale: 0.9 }}
          aria-label={`Next ${itemType}`}
        >
          <ChevronRight size={22} />
        </motion.button>
      )}
    </div>
  );
}
