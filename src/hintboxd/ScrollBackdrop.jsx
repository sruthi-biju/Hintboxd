import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';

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
            backgroundImage: "url('/posters/gift-atelier-bg.jpg')",
          }}
        />
        <motion.div className="hb-backdrop-orb" style={{ y: orbY }} />
        <motion.div className="hb-backdrop-veil" style={{ opacity: veilOpacity }} />
      </div>
    </>
  );
}
