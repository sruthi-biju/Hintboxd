import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';

export function ScrollBackdrop() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    restDelta: 0.001,
  });

  // Smooth cinematic parallax, subtle zoom, and atmospheric depth shift as you scroll
  const bgY = useTransform(smoothProgress, [0, 1], ['0%', '-14%']);
  const bgScale = useTransform(smoothProgress, [0, 1], [1.06, 1.2]);
  const bgOpacity = useTransform(smoothProgress, [0, 0.45, 1], [0.58, 0.36, 0.28]);
  const veilOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0.42, 0.68, 0.78]);
  const orbY = useTransform(smoothProgress, [0, 1], ['0%', '22%']);

  return (
    <>
      {/* Sleek top golden scroll-progress hairline */}
      <motion.div
        className="hb-scroll-progress"
        style={{ scaleX: smoothProgress }}
        aria-hidden="true"
      />

      {/* Fixed parallax cinematic background layer */}
      <div className="hb-backdrop-wrap" aria-hidden="true">
        <motion.div
          className="hb-backdrop-img"
          style={{
            y: bgY,
            scale: bgScale,
            opacity: bgOpacity,
            backgroundImage: "url('/posters/hero-backdrop.jpg')",
          }}
        />
        <motion.div className="hb-backdrop-orb" style={{ y: orbY }} />
        <motion.div className="hb-backdrop-veil" style={{ opacity: veilOpacity }} />
      </div>
    </>
  );
}
