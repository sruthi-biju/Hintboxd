import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { POSTER_MANIFEST } from '../lib/poster-manifest.js';
import { ResponsiveImage } from '../components/ResponsiveImage.jsx';

export function ScrollBackdrop() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    restDelta: 0.001,
  });

  // Smooth parallax, gentle zoom, and velvet atmospheric depth shift on scroll
  const bgY = useTransform(smoothProgress, [0, 1], ['0%', '-13%']);
  const bgScale = useTransform(smoothProgress, [0, 1], [1.05, 1.18]);
  const bgOpacity = useTransform(smoothProgress, [0, 0.45, 1], [0.64, 0.4, 0.3]);
  const veilOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0.36, 0.66, 0.78]);
  const orbY = useTransform(smoothProgress, [0, 1], ['0%', '20%']);

  return (
    <>
      <motion.div
        className="hb-scroll-progress"
        style={{ scaleX: smoothProgress }}
        aria-hidden="true"
      />

      <div className="hb-backdrop-wrap" aria-hidden="true">
        <motion.div
          className="hb-backdrop-img"
          style={{
            y: bgY,
            scale: bgScale,
            opacity: bgOpacity,
          }}
        >
          <ResponsiveImage
            src="/posters/gift-atelier-bg.jpg"
            entry={POSTER_MANIFEST['/posters/gift-atelier-bg.jpg']}
            alt=""
            ariaHidden
            sizes="100vw"
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </motion.div>
        <motion.div className="hb-backdrop-orb" style={{ y: orbY }} />
        <motion.div className="hb-backdrop-veil" style={{ opacity: veilOpacity }} />
      </div>
    </>
  );
}
