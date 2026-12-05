import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronsDown, Sparkles } from 'lucide-react';

const PALETTE = ['#f7efe2', '#f4d38c', '#e99a4b', '#c7692c', '#9d8cff'];

export function ParticleHero({
  eyebrow = 'WELCOME TO',
  title = 'HINTBOXD',
  hook,
  ctaLabel = 'Pick a challenge',
  onCtaClick,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false, burst: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) {
      setReducedMotion(mq.matches);
      const handler = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.('change', handler);
      return () => mq.removeEventListener?.('change', handler);
    }
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    let animId = 0;
    let particles = [];
    let ambientDust = [];
    let width = 0;
    let height = 0;

    function buildParticles() {
      const rect = container.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(140, Math.floor(rect.height));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Offscreen rasterization of crisp display text to sample pixel-dust points
      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const octx = off.getContext('2d');

      const fontSize = Math.min(Math.max(width * 0.145, 50), 132);
      octx.clearRect(0, 0, width, height);
      octx.fillStyle = '#ffffff';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = `italic 900 ${fontSize}px "Playfair Display", Georgia, serif`;
      octx.fillText(title, width / 2, height / 2 + 4);

      const img = octx.getImageData(0, 0, width, height).data;
      const gap = width < 480 ? 3 : width < 820 ? 4 : 4;
      const next = [];

      for (let y = 0; y < height; y += gap) {
        for (let x = 0; x < width; x += gap) {
          const alpha = img[(y * width + x) * 4 + 3];
          if (alpha > 110) {
            const normX = x / width;
            const colorIdx =
              normX > 0.72 ? 2 : normX > 0.48 ? 1 : Math.random() > 0.88 ? 4 : 0;
            next.push({
              ox: x,
              oy: y,
              x: x + (Math.random() - 0.5) * 40,
              y: y + (Math.random() - 0.5) * 40,
              vx: 0,
              vy: 0,
              size: gap * (0.58 + Math.random() * 0.34),
              baseColor: PALETTE[colorIdx],
              sparkColor: PALETTE[Math.floor(Math.random() * PALETTE.length)],
              phase: Math.random() * Math.PI * 2,
              energy: 0,
            });
          }
        }
      }
      particles = next;

      ambientDust = Array.from({ length: 42 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.15 - Math.random() * 0.35,
        size: 1 + Math.random() * 2,
        alpha: 0.15 + Math.random() * 0.45,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      }));
    }

    buildParticles();

    // Rebuild once webfont finishes loading so Playfair Display pixels are razor sharp
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => buildParticles());
    }

    const onResize = () => buildParticles();
    window.addEventListener('resize', onResize);

    let tick = 0;
    function frame() {
      tick += 0.025;
      ctx.clearRect(0, 0, width, height);

      // Subtle floating ambient embers behind the letters
      for (let i = 0; i < ambientDust.length; i++) {
        const d = ambientDust[i];
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < -4) {
          d.y = height + 4;
          d.x = Math.random() * width;
        }
        if (d.x < -4) d.x = width + 4;
        if (d.x > width + 4) d.x = -4;
        ctx.globalAlpha = d.alpha * (0.65 + 0.35 * Math.sin(tick * 2 + i));
        ctx.fillStyle = d.color;
        ctx.fillRect(d.x, d.y, d.size, d.size);
      }

      const pointer = pointerRef.current;
      const radius = width < 480 ? 64 : 96;
      const radiusSq = radius * radius;
      const isBurst = pointer.burst > 0;
      if (pointer.burst > 0) pointer.burst -= 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Repel into swirling pixel-dust when hovered or clicked
        if (pointer.active || isBurst) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const effRadSq = isBurst ? radiusSq * 3.4 : radiusSq;
          if (distSq < effRadSq && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const effRad = isBurst ? radius * 1.85 : radius;
            const force = (effRad - dist) / effRad;
            const angle = Math.atan2(dy, dx);
            const swirl = angle + 0.45;
            const push = force * (isBurst ? 13 : 6.2);
            p.vx += Math.cos(swirl) * push + (Math.random() - 0.5) * force * 2.4;
            p.vy += Math.sin(swirl) * push + (Math.random() - 0.5) * force * 2.4;
            p.energy = Math.min(1, p.energy + force * 0.75);
          }
        }

        // Gentle spring return to crisp letterform with micro-shimmer
        const shimmerX = Math.sin(tick + p.phase) * 0.35;
        const shimmerY = Math.cos(tick * 1.1 + p.phase) * 0.35;
        p.vx += (p.ox + shimmerX - p.x) * 0.085;
        p.vy += (p.oy + shimmerY - p.y) * 0.085;
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;
        p.energy *= 0.93;

        // Render pixelated square dust particle (brightens & scales when energized)
        const s = p.size * (1 + p.energy * 0.65);
        ctx.globalAlpha = 0.88 + p.energy * 0.12;
        ctx.fillStyle = p.energy > 0.2 ? p.sparkColor : p.baseColor;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }

      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, [title, reducedMotion]);

  const updatePointer = (clientX, clientY, active) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerRef.current.x = clientX - rect.left;
    pointerRef.current.y = clientY - rect.top;
    pointerRef.current.active = active;
  };

  const triggerBurst = (clientX, clientY) => {
    updatePointer(clientX, clientY, true);
    pointerRef.current.burst = 14;
  };

  return (
    <section className="hb-stage-hero" aria-label="Hintboxd introduction">
      {/* Theatrical volumetric spotlight beams (inspired by Arcane hero) */}
      <div className="hb-hero-beams" aria-hidden="true">
        <div className="hb-beam hb-beam-left" />
        <div className="hb-beam hb-beam-center" />
        <div className="hb-beam hb-beam-right" />
      </div>

      {/* Subtle side editorial rails */}
      <div className="hb-hero-rail left" aria-hidden="true">
        <span className="hb-rail-dot" />
        <span className="hb-rail-line" />
        <span className="hb-rail-text">EXPLORE</span>
      </div>
      <div className="hb-hero-rail right" aria-hidden="true">
        <span className="hb-rail-text">PLAY · DECODE</span>
        <span className="hb-rail-line" />
        <span className="hb-rail-dot" />
      </div>

      <div className="hb-stage-hero-inner">
        <motion.div
          className="hb-hero-eyebrow"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Sparkles size={13} />
          <span>{eyebrow}</span>
        </motion.div>

        {/* Interactive Point-Dust / Pixel-Scatter Wordmark */}
        <div
          ref={containerRef}
          className="hb-dust-stage"
          onMouseMove={(e) => updatePointer(e.clientX, e.clientY, true)}
          onMouseLeave={() => {
            pointerRef.current.active = false;
          }}
          onClick={(e) => triggerBurst(e.clientX, e.clientY)}
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) triggerBurst(t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (t) updatePointer(t.clientX, t.clientY, true);
          }}
          onTouchEnd={() => {
            pointerRef.current.active = false;
          }}
          title="Hover or tap to scatter pixel dust"
        >
          <h1 className={reducedMotion ? 'hb-dust-fallback' : 'sr-only'}>{title}</h1>
          {!reducedMotion && <canvas ref={canvasRef} className="hb-dust-canvas" aria-hidden="true" />}
        </div>

        <motion.p
          className="hb-hero-hook"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.15 }}
        >
          {hook}
        </motion.p>

        <motion.div
          className="hb-hero-hint-tag"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          Hover or tap the title to scatter the dust
        </motion.div>

        <motion.div
          className="hb-hero-actions"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
        >
          <motion.button
            type="button"
            className="hb-btn-primary"
            whileHover={{ scale: 1.04, y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={onCtaClick}
          >
            {ctaLabel}
          </motion.button>
        </motion.div>

        <motion.button
          type="button"
          className="hb-scroll-cue"
          onClick={onCtaClick}
          animate={{ y: [0, 6, 0] }}
          transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
          aria-label="Scroll down to pick a challenge"
        >
          <ChevronsDown size={22} />
          <span>Scroll Down</span>
        </motion.button>
      </div>
    </section>
  );
}
