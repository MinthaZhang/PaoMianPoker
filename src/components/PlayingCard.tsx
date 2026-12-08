import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useRef, useState } from 'react';
import { ENHANCEMENT_LABEL, FACE_SVG, SUIT_SVG, TERMS, isFace } from '../data';
import type { Card } from '../types';

interface Props {
  card: Card;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
  highlight?: boolean;
  badge?: string | null;
  disabled?: boolean;
  layoutId?: string;
}

const SIZE: Record<string, string> = {
  sm: 'w-[46px] h-[66px] text-[10px]',
  md: 'w-[62px] h-[88px] text-[12px] sm:w-[74px] sm:h-[104px] sm:text-[14px]',
  lg: 'w-[72px] h-[102px] text-[13px] sm:w-[88px] sm:h-[124px] sm:text-[16px]',
};

const PIP_COLS: Record<string, string> = {
  '2': 'grid-cols-1', '3': 'grid-cols-1', '4': 'grid-cols-2', '5': 'grid-cols-2',
  '6': 'grid-cols-2', '7': 'grid-cols-2', '8': 'grid-cols-2', '9': 'grid-cols-3', '10': 'grid-cols-3',
};

const ENH_STYLE: Record<string, string> = {
  bonus: 'ring-2 ring-blue-400 bg-blue-50',
  mult: 'ring-2 ring-red-400 bg-red-50',
  wild: 'ring-2 ring-purple-400 bg-purple-50',
  glass: 'ring-2 ring-cyan-300 bg-cyan-50/70',
  steel: 'ring-2 ring-slate-400 bg-slate-100',
  stone: 'ring-2 ring-stone-400 bg-stone-200',
  gold: 'ring-2 ring-amber-400 bg-amber-50',
  lucky: 'ring-2 ring-pink-400 bg-pink-50',
};

export function PlayingCard({ card, selected, onClick, size = 'md', highlight, badge, disabled, layoutId }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const [glare, setGlare] = useState({ x: 50, y: 50, on: false });
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [14, -14]), { stiffness: 260, damping: 22 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-16, 16]), { stiffness: 260, damping: 22 });

  const suit = TERMS.suits[card.suit];
  const color = suit.color;
  const rank = card.rank;
  const face = isFace(rank);
  const count = Number(rank);
  const pipN = Number.isFinite(count) ? count : 0;

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    mx.set(x);
    my.set(y);
    setGlare({ x: (x + 0.5) * 100, y: (y + 0.5) * 100, on: true });
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
    setGlare((g) => ({ ...g, on: false }));
  };

  const editionFx =
    card.edition === 'foil'
      ? 'after:absolute after:inset-0 after:rounded-lg after:bg-gradient-to-tr after:from-blue-300/40 after:to-transparent'
      : card.edition === 'holographic'
        ? 'after:absolute after:inset-0 after:rounded-lg after:bg-gradient-to-tr after:from-red-300/35 after:via-transparent after:to-blue-300/35'
        : card.edition === 'polychrome'
          ? 'after:absolute after:inset-0 after:rounded-lg after:bg-gradient-to-r after:from-pink-400/35 after:via-amber-300/35 after:to-emerald-300/35'
          : '';

  return (
    <motion.div
      layout={layoutId ? true : false}
      layoutId={layoutId}
      style={{ perspective: 700 }}
      className="relative shrink-0"
    >
      <motion.button
        ref={ref}
        type="button"
        disabled={disabled}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onClick={onClick}
        animate={{
          y: selected ? -18 : 0,
          scale: selected ? 1.07 : 1,
          rotate: selected ? -1.5 : 0,
        }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        className={`relative block rounded-lg border-2 border-ink bg-white shadow-[0_4px_0_#1d2433] transition-shadow select-none ${SIZE[size]} ${
          selected ? 'ring-4 ring-amber-400 shadow-[0_10px_14px_rgba(0,0,0,.35)]' : ''
        } ${highlight ? 'ring-4 ring-sky-400' : ''} ${card.enhancement ? ENH_STYLE[card.enhancement] : ''} ${
          card.debuffed ? 'grayscale opacity-60' : ''
        } ${editionFx} ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
      >
        {/* 左上角 */}
        <div className="absolute top-0.5 left-1 flex flex-col items-center leading-none" style={{ color }}>
          <span className="font-black">{rank}</span>
          <span
            className="w-[0.75em] h-[0.75em] [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: SUIT_SVG[card.suit] }}
          />
        </div>
        {/* 右下角 */}
        <div
          className="absolute bottom-0.5 right-1 flex flex-col items-center leading-none rotate-180"
          style={{ color }}
        >
          <span className="font-black">{rank}</span>
          <span
            className="w-[0.75em] h-[0.75em] [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: SUIT_SVG[card.suit] }}
          />
        </div>

        {/* 中部 */}
        <div className="absolute inset-0 flex items-center justify-center p-[18%]">
          {face ? (
            <div
              className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
              style={{ color }}
              dangerouslySetInnerHTML={{ __html: FACE_SVG[rank as 'J' | 'Q' | 'K'] }}
            />
          ) : rank === 'A' ? (
            <div
              className="w-[62%] [&>svg]:w-full [&>svg]:h-full"
              style={{ color }}
              dangerouslySetInnerHTML={{ __html: SUIT_SVG[card.suit] }}
            />
          ) : (
            <div className={`grid ${PIP_COLS[rank] ?? 'grid-cols-2'} gap-[2px] w-full h-full place-items-center`}>
              {Array.from({ length: pipN }).map((_, i) => (
                <span
                  key={i}
                  className="w-[0.7em] h-[0.7em] [&>svg]:w-full [&>svg]:h-full"
                  style={{ color }}
                  dangerouslySetInnerHTML={{ __html: SUIT_SVG[card.suit] }}
                />
              ))}
            </div>
          )}
        </div>

        {card.enhancement && (
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded bg-ink/85 px-1 text-[8px] font-bold text-white whitespace-nowrap">
            {ENHANCEMENT_LABEL[card.enhancement]}
          </span>
        )}
        {card.debuffed && (
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-ink/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
            失效
          </span>
        )}

        {/* 高光 */}
        {glare.on && (
          <span
            className="pointer-events-none absolute inset-0 rounded-lg"
            style={{
              background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,.55), transparent 55%)`,
            }}
          />
        )}
      </motion.button>

      {badge && (
        <motion.div
          key={badge}
          initial={{ opacity: 0, y: 6, scale: 0.7 }}
          animate={{ opacity: 1, y: -8, scale: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[11px] font-black text-amber-300 shadow"
        >
          {badge}
        </motion.div>
      )}
    </motion.div>
  );
}
