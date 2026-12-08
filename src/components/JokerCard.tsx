import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useRef, useState } from 'react';
import { EDITION_LABEL, RARITY_LABEL } from '../data';

interface Props {
  name: string;
  desc?: string;
  svgContent: string;
  rarity?: string;
  rarityLabel?: string;
  price?: number;
  edition?: string;
  size?: 'sm' | 'md';
  selected?: boolean;
  onClick?: () => void;
  badge?: string | null;
  slotLabel?: string;
  disabled?: boolean;
}

const RARITY_RING: Record<string, string> = {
  common: 'border-slate-300',
  uncommon: 'border-emerald-400',
  rare: 'border-rose-400',
  legendary: 'border-amber-400',
};

const RARITY_BG: Record<string, string> = {
  common: 'from-slate-50 to-slate-100',
  uncommon: 'from-emerald-50 to-emerald-100',
  rare: 'from-rose-50 to-rose-100',
  legendary: 'from-amber-50 to-amber-100',
};

const SIZE: Record<string, string> = {
  sm: 'w-[78px] sm:w-[96px]',
  md: 'w-[96px] sm:w-[118px]',
};

export function JokerCard({
  name, desc, svgContent, rarity = 'common', rarityLabel, price, edition, size = 'md',
  selected, onClick, badge, slotLabel, disabled,
}: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const [glare, setGlare] = useState({ x: 50, y: 50, on: false });
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [12, -12]), { stiffness: 260, damping: 22 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 260, damping: 22 });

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
    edition === 'foil'
      ? 'ring-2 ring-sky-300'
      : edition === 'holographic'
        ? 'ring-2 ring-rose-300'
        : edition === 'polychrome'
          ? 'ring-2 ring-amber-300'
          : edition === 'negative'
            ? 'ring-2 ring-purple-400 invert-[.12]'
            : '';

  return (
    <motion.div
      layout
      className={`relative shrink-0 ${SIZE[size]}`}
      initial={{ opacity: 0, y: 12, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
    >
      <motion.button
        ref={ref}
        type="button"
        disabled={disabled}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onClick={onClick}
        whileTap={{ scale: 0.95 }}
        animate={{ y: selected ? -8 : 0, scale: selected ? 1.05 : 1 }}
        style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        className={`w-full rounded-xl border-2 bg-gradient-to-b ${
          RARITY_BG[rarity] ?? RARITY_BG.common
        } ${RARITY_RING[rarity] ?? RARITY_RING.common} p-1 text-left shadow-[0_4px_0_rgba(0,0,0,.45)] select-none ${
          selected ? 'ring-4 ring-amber-400' : ''
        } ${editionFx} ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
      >
        <div
          className="w-full aspect-square overflow-hidden rounded-lg [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
        <div className="mt-1 px-0.5">
          <div className="truncate text-[11px] font-black leading-tight text-ink sm:text-xs">{name}</div>
          <div className="flex items-center justify-between text-[9px] font-bold text-ink/60 sm:text-[10px]">
            <span>{rarityLabel ?? RARITY_LABEL[rarity] ?? ''}</span>
            {price !== undefined && <span className="text-amber-600">¥{price}</span>}
          </div>
        </div>
        {edition && (
          <span className="absolute top-1 left-1 rounded bg-ink/85 px-1 text-[8px] font-bold text-white">
            {EDITION_LABEL[edition]}
          </span>
        )}
        {slotLabel && (
          <span className="absolute top-1 right-1 rounded bg-ink/70 px-1 text-[8px] font-bold text-white">
            {slotLabel}
          </span>
        )}
        {glare.on && (
          <span
            className="pointer-events-none absolute inset-0 rounded-xl"
            style={{
              background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,.6), transparent 55%)`,
            }}
          />
        )}
      </motion.button>

      {badge && (
        <motion.div
          key={badge}
          initial={{ opacity: 0, y: 8, scale: 0.7 }}
          animate={{ opacity: 1, y: -6, scale: 1 }}
          className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[10px] font-black text-amber-300 shadow"
        >
          {badge}
        </motion.div>
      )}
      {desc && <span className="sr-only">{desc}</span>}
    </motion.div>
  );
}
