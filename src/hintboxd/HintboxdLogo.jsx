import React from 'react';
import { motion } from 'framer-motion';

export function HintboxdLogo({ onClick }) {
  return (
    <motion.button
      type="button"
      className="hb-logo-btn"
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      aria-label="Hintboxd Home"
    >
      <svg
        className="hb-logo-svg"
        viewBox="0 0 215 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <text
          x="4"
          y="31"
          fill="#F4ECE0"
          fontFamily="'Playfair Display', Georgia, serif"
          fontStyle="italic"
          fontWeight="900"
          fontSize="31"
          letterSpacing="-0.5"
        >
          Hintboxd
        </text>
        <motion.path
          d="M14 39 C 72 45, 134 39, 178 30"
          stroke="url(#hbGoldGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
        <motion.path
          d="M182 22 L184.5 28.5 L191 31 L184.5 33.5 L182 40 L179.5 33.5 L173 31 L179.5 28.5 Z"
          fill="#F0C26C"
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: [0, 1.2, 1], rotate: 0 }}
          transition={{ duration: 0.7, delay: 0.45 }}
        />
        <defs>
          <linearGradient id="hbGoldGrad" x1="14" y1="39" x2="178" y2="30" gradientUnits="userSpaceOnUse">
            <stop stopColor="#C7692C" />
            <stop offset="0.6" stopColor="#E99A4B" />
            <stop offset="1" stopColor="#F6D58E" />
          </linearGradient>
        </defs>
      </svg>
    </motion.button>
  );
}
