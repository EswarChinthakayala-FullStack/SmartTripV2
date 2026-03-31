import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimationFrame, useMotionValue, useTransform, animate } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Compass, MapPin, Home, ArrowLeft, Plane, Map } from 'lucide-react';

/* ─────────────────────────────────────────
   FLOATING PARTICLES (travel icons / dots)
───────────────────────────────────────── */
const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 4 + 2,
  duration: Math.random() * 14 + 10,
  delay: Math.random() * -20,
  opacity: Math.random() * 0.18 + 0.06,
}));

/* Travel emoji scattered in background */
const TRAVEL_EMOJIS = ['✈️', '🗺️', '🧳', '🏔️', '🌴', '⛵', '🚂', '🗼', '🌏', '⛺'];
const EMOJI_ITEMS = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  emoji: TRAVEL_EMOJIS[i],
  x: 5 + (i * 9.5),
  y: Math.random() * 70 + 15,
  duration: Math.random() * 10 + 14,
  delay: Math.random() * -15,
  rotate: Math.random() * 30 - 15,
  scale: Math.random() * 0.4 + 0.5,
}));

/* ─────────────────────────────────────────
   ANIMATED COMPASS NEEDLE
───────────────────────────────────────── */
const CompassRose = () => {
  const rotation = useMotionValue(0);

  useAnimationFrame((t) => {
    rotation.set(Math.sin(t / 1800) * 25 + t * 0.015);
  });

  return (
    <div className="relative w-40 h-40 mx-auto">
      {/* Outer ring */}
      <motion.div
        className="absolute inset-0 rounded-full border-2 border-[#d97757]/30"
        animate={{ rotate: 360 }}
        transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
      />
      {/* Middle ring with tick marks */}
      <motion.div
        className="absolute inset-3 rounded-full border border-dashed border-[#d97757]/20"
        animate={{ rotate: -360 }}
        transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
      />

      {/* Cardinal labels */}
      {['N', 'E', 'S', 'W'].map((dir, i) => {
        const angle = i * 90;
        const rad = (angle - 90) * (Math.PI / 180);
        const r = 54;
        return (
          <div
            key={dir}
            className="absolute text-[10px] font-bold text-[#7c7269] dark:text-[#8a8278]"
            style={{
              left: `calc(50% + ${r * Math.cos(rad)}px - 6px)`,
              top:  `calc(50% + ${r * Math.sin(rad)}px - 8px)`,
            }}
          >
            {dir}
          </div>
        );
      })}

      {/* Compass face */}
      <div className="absolute inset-6 rounded-full bg-white dark:bg-[#1c1b18] border border-black/[0.08] dark:border-white/[0.07] shadow-lg flex items-center justify-center">
        {/* Needle */}
        <motion.div
          className="absolute w-1 h-14 flex flex-col items-center"
          style={{ rotate: rotation, originX: '50%', originY: '100%', bottom: '50%' }}
        >
          <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[28px] border-l-transparent border-r-transparent border-b-[#d97757]" />
          <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[28px] border-l-transparent border-r-transparent border-t-[#7c7269]/40 mt-[-2px]" />
        </motion.div>
        {/* Center dot */}
        <div className="w-2.5 h-2.5 rounded-full bg-[#d97757] z-10 shadow-sm" />
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────
   FLYING PLANE PATH
───────────────────────────────────────── */
const FlyingPlane = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden">
    {/* Dashed flight path */}
    <svg className="absolute inset-0 w-full h-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
      <motion.path
        d="M -100 300 Q 400 100 500 250 Q 600 400 900 200 Q 1100 80 1400 300"
        fill="none"
        stroke="#d97757"
        strokeWidth="2"
        strokeDasharray="8 6"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 3, ease: 'easeInOut', delay: 1 }}
      />
    </svg>

    <motion.div
      className="absolute text-2xl"
      initial={{ x: -60, y: 300, rotate: 45, opacity: 0 }}
      animate={{
        x: ['-5vw', '15vw', '35vw', '55vw', '75vw', '105vw'],
        y: [300, 220, 250, 180, 200, 300],
        rotate: [35, 25, 35, 20, 30, 25],
        opacity: [0, 1, 1, 1, 1, 0],
      }}
      transition={{
        duration: 7,
        repeat: Infinity,
        repeatDelay: 5,
        ease: 'easeInOut',
        delay: 2,
      }}
    >
      ✈️
    </motion.div>
  </div>
);

/* ─────────────────────────────────────────
   CLOUD DRIFTS
───────────────────────────────────────── */
const Clouds = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden">
    {[
      { y: '12%', duration: 55, delay: 0,   size: 'text-5xl', opacity: 0.06 },
      { y: '30%', duration: 70, delay: -20, size: 'text-3xl', opacity: 0.05 },
      { y: '65%', duration: 45, delay: -35, size: 'text-4xl', opacity: 0.07 },
      { y: '80%', duration: 60, delay: -10, size: 'text-2xl', opacity: 0.04 },
    ].map((cloud, i) => (
      <motion.div
        key={i}
        className={`absolute ${cloud.size} select-none`}
        style={{ top: cloud.y, opacity: cloud.opacity }}
        initial={{ x: '-10vw' }}
        animate={{ x: '110vw' }}
        transition={{
          duration: cloud.duration,
          repeat: Infinity,
          ease: 'linear',
          delay: cloud.delay,
        }}
      >
        ☁️
      </motion.div>
    ))}
  </div>
);

/* ─────────────────────────────────────────
   MAIN 404 PAGE
───────────────────────────────────────── */
const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.3 } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen bg-[#fffdf5] dark:bg-[#121110] flex items-center justify-center overflow-hidden">

      {/* ── Background atmosphere ── */}
      <Clouds />
      <FlyingPlane />

      {/* Floating particles */}
      {PARTICLES.map(p => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-[#d97757]"
          style={{
            left: `${p.x}%`,
            top:  `${p.y}%`,
            width:  p.size,
            height: p.size,
            opacity: p.opacity,
          }}
          animate={{
            y: [0, -30, 0],
            x: [0, Math.random() > 0.5 ? 12 : -12, 0],
            opacity: [p.opacity, p.opacity * 2.5, p.opacity],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: p.delay,
          }}
        />
      ))}

      {/* Floating travel emojis */}
      {EMOJI_ITEMS.map(item => (
        <motion.div
          key={item.id}
          className="absolute select-none pointer-events-none"
          style={{
            left: `${item.x}%`,
            top:  `${item.y}%`,
            fontSize: `${item.scale * 1.6}rem`,
          }}
          animate={{
            y: [0, -18, 0],
            rotate: [item.rotate - 5, item.rotate + 5, item.rotate - 5],
            opacity: [0.12, 0.22, 0.12],
          }}
          transition={{
            duration: item.duration,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: item.delay,
          }}
        />
      ))}

      {/* Radial glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-[#d97757]/[0.04] blur-3xl" />
      </div>

      {/* ── Content ── */}
      <motion.div
        className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl w-full"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        {/* Compass */}
        <motion.div variants={fadeUp} className="mb-8">
          <CompassRose />
        </motion.div>

        {/* 404 number */}
        <motion.div variants={fadeUp} className="relative mb-4">
          <div
            className="text-[120px] font-black leading-none tracking-tighter select-none"
            style={{
              background: 'linear-gradient(135deg, #d97757 0%, #c46140 40%, #e8a98e 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              fontFamily: "'Georgia', serif",
            }}
          >
            404
          </div>
          {/* Shadow echo */}
          <div
            className="absolute inset-0 text-[120px] font-black leading-none tracking-tighter select-none opacity-[0.04] blur-sm"
            style={{
              fontFamily: "'Georgia', serif",
              color: '#d97757',
              transform: 'translate(4px, 4px)',
            }}
          >
            404
          </div>
        </motion.div>

        {/* Tagline */}
        <motion.div variants={fadeUp} className="mb-2">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="h-px w-12 bg-[#d97757]/30" />
            <MapPin className="w-4 h-4 text-[#d97757]" />
            <div className="h-px w-12 bg-[#d97757]/30" />
          </div>
          <h1
            className="text-2xl font-bold text-[#1a1816] dark:text-[#f0ede6] tracking-tight"
            style={{ fontFamily: "'Georgia', serif" }}
          >
            Lost in transit
          </h1>
        </motion.div>

        <motion.p
          variants={fadeUp}
          className="text-[14px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed mb-10 max-w-sm"
        >
          Looks like this destination doesn't exist on our map. The page you're looking for has wandered off the itinerary.
        </motion.p>

        {/* Location badge */}
        <motion.div variants={fadeUp} className="mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06] shadow-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-[12px] text-[#7c7269] dark:text-[#8a8278] font-medium">
              Current route: <span className="text-[#1a1816] dark:text-[#f0ede6] font-semibold">Unknown territory</span>
            </span>
          </div>
        </motion.div>

        {/* CTA buttons */}
        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <motion.button
            onClick={() => navigate('/')}
            className="flex items-center justify-center gap-2 px-6 h-11 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.35)] hover:shadow-[0_4px_24px_rgba(217,119,87,0.45)] transition-all duration-150"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <Home className="w-4 h-4" />
            Back to home
          </motion.button>

          <motion.button
            onClick={() => navigate(-1)}
            className="flex items-center justify-center gap-2 px-6 h-11 rounded-xl text-[13px] font-semibold bg-white dark:bg-[#1c1b18] text-[#1a1816] dark:text-[#f0ede6] border border-black/[0.08] dark:border-white/[0.07] shadow-sm hover:border-[#d97757]/30 hover:shadow-[0_2px_12px_rgba(217,119,87,0.10)] transition-all duration-150"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <ArrowLeft className="w-4 h-4" />
            Go back
          </motion.button>
        </motion.div>

        {/* Bottom hint */}
        <motion.div
          variants={fadeUp}
          className="mt-12 flex items-center gap-2 text-[11px] text-[#7c7269]/50 dark:text-[#8a8278]/50"
        >
          <Compass className="w-3.5 h-3.5 animate-spin-slow" />
          <span>Re-calibrating your journey…</span>
        </motion.div>
      </motion.div>

      {/* ── Decorative bottom map pin ── */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 opacity-20 pointer-events-none"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      >
        <MapPin className="w-5 h-5 text-[#d97757]" />
        <div className="w-1 h-8 bg-gradient-to-b from-[#d97757] to-transparent rounded-full" />
      </motion.div>

    </div>
  );
};

export default NotFound;