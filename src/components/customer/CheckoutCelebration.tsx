import { motion, useReducedMotion } from 'motion/react';

interface ConfettiPiece {
  id: number;
  x: number;
  y: number;
  rotate: number;
  isRed: boolean;
  size: number;
}

const CONFETTI_PIECES: ConfettiPiece[] = Array.from({ length: 24 }, (_, idx) => {
  const angle = (idx / 24) * Math.PI * 2;
  const distance = 68 + (idx % 3) * 28;
  return {
    id: idx,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance - 12,
    rotate: (idx * 47) % 360,
    isRed: idx % 2 === 0,
    size: idx % 3 === 0 ? 10 : 7,
  };
});

export function CheckoutCelebration() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
      {/* Red & White Confetti Burst */}
      {!reduceMotion &&
        CONFETTI_PIECES.map((p) => (
          <motion.span
            key={p.id}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
            animate={{
              x: p.x,
              y: p.y,
              scale: [0.6, 1.15, 0.7],
              opacity: [1, 1, 0],
              rotate: p.rotate,
            }}
            transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: p.size, height: p.size }}
            className={`absolute rounded-sm ${
              p.isRed ? 'bg-[#C9182B]' : 'bg-white border border-[#C9182B]/40'
            }`}
          />
        ))}

      {/* SVG Checkmark Draw */}
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#C9182B] shadow-[0_12px_30px_rgba(201,24,43,0.3)]"
      >
        <svg viewBox="0 0 48 48" className="h-11 w-11 fill-none stroke-white stroke-[4]">
          <motion.path
            d="M12 25L20.5 33.5L36 16"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduceMotion ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, delay: 0.12, ease: 'easeOut' }}
          />
        </svg>
      </motion.div>
    </div>
  );
}
