import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from './audio/sfx';
import { JokerCard } from './components/JokerCard';
import { BlindPanel, BlindSelect, DetailDrawer, ScoreBox, Shop } from './components/Panels';
import type { Detail } from './components/Panels';
import { PlayingCard } from './components/PlayingCard';
import {
  CATEGORY_NAME,
  CONSUMABLE_DEFS,
  HAND_BY_KEY,
  JOKER_DEFS,
  RULES,
  SUIT_SVG,
  TERMS,
  UNIT_NAME,
} from './data';
import { sortByRank, sortBySuit } from './engine/cards';
import {
  blindLabel,
  buyConsumable,
  buyJoker,
  discardCards,
  finishScoring,
  moveJoker,
  newRun,
  nextBlind,
  playCards,
  rerollShop,
  sellConsumable,
  sellJoker,
  startBlind,
  useConsumable,
} from './engine/game';
import { evaluateHand } from './engine/hands';
import { collectRuleMods } from './engine/scoring';
import type { Card, RunState, ScoreEvent, Suit } from './types';

interface Fx {
  uid?: string;
  jokerUid?: string;
  parts: string[];
  key: number;
}

export default function App() {
  const [run, setRun] = useState<RunState>(() => newRun());
  const [selected, setSelected] = useState<string[]>([]);
  const [sortMode, setSortMode] = useState<'rank' | 'suit'>('rank');
  const [played, setPlayed] = useState<Card[]>([]);
  const [disp, setDisp] = useState<{ chips: number; mult: number; score: number; name?: string; level?: number }>({
    chips: 0, mult: 0, score: 0,
  });
  const [fx, setFx] = useState<Fx | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [showDeck, setShowDeck] = useState(false);
  const [bestAnte, setBestAnte] = useState<number>(() => Number(localStorage.getItem('pm_best_ante') || 1));
  const timers = useRef<number[]>([]);

  const mods = useMemo(() => collectRuleMods(run.jokers), [run.jokers]);

  // 结算动画期间展示结算后的手牌，避免与出牌区重复
  const displayHand = run.phase === 'scoring' && run.afterScoring ? run.afterScoring.hand : run.hand;
  const handSorted = useMemo(
    () => (sortMode === 'rank' ? sortByRank(displayHand) : sortBySuit(displayHand)),
    [displayHand, sortMode],
  );

  const selectedCards = useMemo(
    () => handSorted.filter((c) => selected.includes(c.uid)),
    [handSorted, selected],
  );

  const preview = useMemo(() => {
    if (!selectedCards.length) return null;
    const { handKey } = evaluateHand(selectedCards, mods);
    const def = HAND_BY_KEY[handKey];
    const lv = run.handLevels[handKey] ?? 1;
    return {
      name: def.name,
      level: lv,
      chips: def.chips + def.levelChips * (lv - 1),
      mult: def.mult + def.levelMult * (lv - 1),
    };
  }, [selectedCards, mods, run.handLevels]);

  // 仅开发环境：控制台调试钩子（window.__pm）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__pm = {
      money: (n: number) => setRun((s) => ({ ...s, money: n })),
      set: (patch: Partial<RunState>) => setRun((s) => ({ ...s, ...patch })),
      give: (id: string) =>
        setRun((s) => {
          const def = JOKER_DEFS.find((d) => d.id === id);
          if (!def) return s;
          return {
            ...s,
            jokers: [...s.jokers, { uid: `dbg_${id}_${s.jokers.length}`, def, state: { ...def.state } }],
          };
        }),
      giveConsumable: (id: string) =>
        setRun((s) => {
          const def = CONSUMABLE_DEFS.find((c) => c.id === id);
          if (!def) return s;
          return { ...s, consumables: [...s.consumables, { uid: `dbgk_${id}`, def }] };
        }),
      toShop: () =>
        setRun((s) =>
          finishScoring({
            ...s,
            phase: 'scoring',
            scoreAnim: [],
            afterScoring: { ...s, roundScore: s.targetScore },
          }),
        ),
    };
  }, []);

  useEffect(() => {
    if (run.ante > bestAnte) {
      setBestAnte(run.ante);
      localStorage.setItem('pm_best_ante', String(run.ante));
    }
  }, [run.ante, bestAnte]);

  // ---------------- 结算动画：严格按事件顺序逐条播放 ----------------
  useEffect(() => {
    if (run.phase !== 'scoring' || !run.scoreAnim) return;
    const events = run.scoreAnim;
    let i = 0;
    let cancelled = false;
    const clearAll = () => timers.current.forEach((t) => window.clearTimeout(t));

    const step = () => {
      if (cancelled) return;
      const e: ScoreEvent | undefined = events[i];
      if (!e) {
        setRun((s) => finishScoring(s));
        return;
      }
      const parts: string[] = [];
      if (e.kind === 'hand') {
        setDisp({ chips: e.chips, mult: e.mult, score: 0, name: e.name, level: e.level });
        sfx.hand();
      } else if (e.kind === 'card' || e.kind === 'held') {
        if (e.addChips) parts.push(`+${e.addChips}`);
        if (e.addMult) parts.push(`+${e.addMult}`);
        if (e.mulMult !== 1) parts.push(`×${e.mulMult}`);
        if (e.money) parts.push(`+¥${e.money}`);
        if (e.note) parts.push(e.note);
        setDisp((d) => ({
          ...d,
          chips: d.chips + e.addChips,
          mult: (d.mult + e.addMult) * e.mulMult,
        }));
        setFx({ uid: e.uid, parts, key: i });
        if (e.money) sfx.money();
        else if (e.mulMult !== 1) sfx.mul();
        else if (e.addMult) sfx.mult(i);
        else sfx.chip(i);
      } else if (e.kind === 'joker') {
        if (e.addChips) parts.push(`+${e.addChips}`);
        if (e.addMult) parts.push(`+${e.addMult}`);
        if (e.mulMult !== 1) parts.push(`×${e.mulMult}`);
        if (e.note) parts.push(e.note);
        setDisp((d) => ({
          ...d,
          chips: d.chips + e.addChips,
          mult: (d.mult + e.addMult) * e.mulMult,
        }));
        setFx({ jokerUid: e.jokerUid, parts, key: i });
        if (e.mulMult !== 1) sfx.mul();
        else if (e.addMult) sfx.mult(i);
        else sfx.chip(i);
      } else if (e.kind === 'total') {
        setDisp((d) => ({ ...d, chips: e.chips, mult: e.mult, score: e.score }));
        setFx(null);
        sfx.total();
      }
      const delay =
        e.kind === 'hand' ? 480 : e.kind === 'card' ? 300 : e.kind === 'held' ? 260 : e.kind === 'joker' ? 360 : 700;
      i += 1;
      timers.current.push(window.setTimeout(step, delay));
    };
    step();
    return () => {
      cancelled = true;
      clearAll();
      timers.current = [];
    };
  }, [run.phase, run.scoreAnim]);

  // ---------------- 交互 ----------------
  const toggleCard = (uid: string) => {
    if (run.phase !== 'playing') return;
    setSelected((prev) => {
      if (prev.includes(uid)) {
        sfx.deselect();
        return prev.filter((x) => x !== uid);
      }
      if (prev.length >= RULES.maxPlayed) {
        sfx.error();
        return prev;
      }
      sfx.select();
      return [...prev, uid];
    });
  };

  const handlePlay = () => {
    if (!selected.length || run.phase !== 'playing') return;
    setPlayed(selectedCards);
    setSelected([]);
    setFx(null);
    setRun((s) => playCards(s, selectedCards.map((c) => c.uid)));
  };

  const handleDiscard = () => {
    if (!selected.length || run.phase !== 'playing') return;
    sfx.shuffle();
    setRun((s) => discardCards(s, selected));
    setSelected([]);
  };

  const handleStartBlind = () => {
    sfx.shuffle();
    setPlayed([]);
    setSelected([]);
    setDisp({ chips: 0, mult: 0, score: 0 });
    setRun((s) => startBlind(s));
    handSorted.forEach((_, i) => sfx.deal(i));
  };

  const handleRestart = () => {
    setRun(newRun());
    setSelected([]);
    setPlayed([]);
    setDetail(null);
    setDisp({ chips: 0, mult: 0, score: 0 });
  };

  const slots = run.jokerSlots + run.jokers.filter((j) => j.edition === 'negative').length;
  const busy = run.phase === 'scoring';

  return (
    <div className="flex min-h-dvh flex-col bg-[#16202e] text-cream">
      {/* 顶栏 */}
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-[#101826]/95 px-2 py-1.5 backdrop-blur sm:px-4">
        <div className="flex items-center gap-1.5">
          <span className="text-base font-black tracking-tight sm:text-lg">泡面牌</span>
          <span className="hidden rounded bg-amber-400 px-1 text-[10px] font-black text-ink sm:inline">
            MVP
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="rounded-lg bg-money px-2 py-1 text-sm font-black text-ink shadow-[0_2px_0_#b45309]">
            ¥{run.money}
          </div>
          <div className="hidden rounded-lg bg-white/10 px-2 py-1 text-xs font-bold sm:block">
            最高第 {bestAnte} 关
          </div>
          <button
            onClick={handleRestart}
            className="rounded-lg bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20"
          >
            重开
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-2 p-2 lg:flex-row lg:p-4">
        <BlindPanel run={run} onOpenDeck={() => setShowDeck(true)} />

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* 已拥有的泡面牌 + 消耗品 */}
          <div className="flex gap-2 overflow-x-auto rounded-xl bg-[#22304a] p-2">
            <div className="flex shrink-0 gap-2">
              {run.jokers.map((j) => (
                <JokerCard
                  key={j.uid}
                  name={j.def.name}
                  desc={j.def.desc}
                  svgContent={j.def.svgContent}
                  rarity={j.def.rarity}
                  rarityLabel={j.def.rarityLabel}
                  edition={j.edition}
                  size="sm"
                  selected={detail?.kind === 'joker' && detail.uid === j.uid}
                  badge={fx?.jokerUid === j.uid ? fx.parts.join(' ') : null}
                  onClick={() => setDetail({ kind: 'joker', uid: j.uid, from: 'owned' })}
                />
              ))}
              {Array.from({ length: Math.max(0, slots - run.jokers.length) }).map((_, i) => (
                <div
                  key={i}
                  className="flex h-[104px] w-[28px] shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-white/15 text-[9px] text-cream/30 [writing-mode:vertical-rl] sm:h-[126px] sm:w-[96px] sm:text-[10px] sm:[writing-mode:horizontal-tb]"
                >
                  {CATEGORY_NAME.joker}槽
                </div>
              ))}
            </div>
            <div className="ml-auto flex shrink-0 gap-2 border-l border-white/10 pl-2">
              {run.consumables.map((c) => (
                <JokerCard
                  key={c.uid}
                  name={c.def.name}
                  desc={c.def.desc}
                  svgContent={c.def.svgContent}
                  rarity={c.def.kind === 'spectral' ? 'rare' : c.def.kind === 'planet' ? 'uncommon' : 'common'}
                  rarityLabel={c.def.kindLabel}
                  size="sm"
                  selected={detail?.kind === 'consumable' && detail.uid === c.uid}
                  onClick={() => setDetail({ kind: 'consumable', uid: c.uid, from: 'owned' })}
                />
              ))}
              {Array.from({ length: Math.max(0, run.consumableSlots - run.consumables.length) }).map((_, i) => (
                <div
                  key={i}
                  className="flex h-[104px] w-[28px] shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-white/15 text-[9px] text-cream/30 [writing-mode:vertical-rl] sm:h-[126px] sm:w-[96px] sm:text-[10px] sm:[writing-mode:horizontal-tb]"
                >
                  消耗品槽
                </div>
              ))}
            </div>
          </div>

          {/* 主体 */}
          {run.phase === 'blind_select' && <BlindSelect run={run} onStart={handleStartBlind} />}

          {run.phase === 'shop' && (
            <Shop
              run={run}
              onReroll={() => {
                sfx.click();
                setRun((s) => rerollShop(s));
              }}
              onNext={() => {
                sfx.click();
                setPlayed([]);
                setRun((s) => nextBlind(s));
              }}
              onInspect={(d) => {
                sfx.click();
                setDetail(d);
              }}
            />
          )}

          {(run.phase === 'playing' || run.phase === 'scoring') && (
            <div className="flex flex-1 flex-col gap-2">
              {/* 出牌区 */}
              <div className="flex min-h-[168px] flex-1 flex-col items-center justify-center gap-2 rounded-xl bg-[#22304a] p-2 sm:min-h-[200px]">
                <ScoreBox
                  chips={run.phase === 'playing' && preview ? preview.chips : disp.chips}
                  mult={run.phase === 'playing' && preview ? preview.mult : disp.mult}
                  score={run.phase === 'playing' && preview ? 0 : disp.score}
                  handName={run.phase === 'playing' && preview ? preview.name : disp.name}
                  level={run.phase === 'playing' && preview ? preview.level : disp.level}
                />
                <div className="flex min-h-[100px] items-center justify-center gap-1 sm:gap-2">
                  {played.length ? (
                    played.map((c) => (
                      <PlayingCard
                        key={c.uid}
                        card={c}
                        size="md"
                        highlight={fx?.uid === c.uid}
                        badge={fx?.uid === c.uid ? fx.parts.join(' ') : null}
                      />
                    ))
                  ) : (
                    <div className="text-xs text-cream/40">点手牌选中（最多 5 张），再点「出牌」</div>
                  )}
                </div>
              </div>

              {/* 手牌 */}
              <div className="rounded-xl bg-[#22304a] p-2">
                <div className="flex flex-wrap justify-center gap-1 sm:gap-2">
                  <AnimatePresence initial={false}>
                    {handSorted.map((c) => (
                      <PlayingCard
                        key={c.uid}
                        card={c}
                        size="md"
                        selected={selected.includes(c.uid)}
                        disabled={busy}
                        onClick={() => toggleCard(c.uid)}
                      />
                    ))}
                  </AnimatePresence>
                </div>
                {run.hand.length === 0 && (
                  <div className="py-6 text-center text-xs text-cream/40">牌抽完了</div>
                )}
              </div>

              {/* 操作栏 */}
              <div className="flex items-center gap-2">
                <button
                  disabled={busy || !selected.length || run.handsLeft <= 0}
                  onClick={handlePlay}
                  className="flex-1 rounded-xl bg-mult py-3 text-sm font-black text-white shadow-[0_4px_0_#991b1b] disabled:opacity-40 active:translate-y-0.5 sm:text-base"
                >
                  出牌（{run.handsLeft}）
                </button>
                <button
                  disabled={busy || !selected.length || run.discardsLeft <= 0}
                  onClick={handleDiscard}
                  className="flex-1 rounded-xl bg-sky-500 py-3 text-sm font-black text-white shadow-[0_4px_0_#0369a1] disabled:opacity-40 active:translate-y-0.5 sm:text-base"
                >
                  弃牌（{run.discardsLeft}）
                </button>
                <button
                  onClick={() => {
                    sfx.click();
                    setSortMode((m) => (m === 'rank' ? 'suit' : 'rank'));
                  }}
                  className="rounded-xl bg-white/10 px-3 py-3 text-xs font-bold"
                >
                  {sortMode === 'rank' ? '按点数' : '按花色'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 详情抽屉 */}
      <DetailDrawer
        run={run}
        detail={detail}
        selectedCount={selected.length}
        onClose={() => setDetail(null)}
        onBuyJoker={(i) => {
          sfx.buy();
          setRun((s) => buyJoker(s, i));
          setDetail(null);
        }}
        onBuyConsumable={(i) => {
          sfx.buy();
          setRun((s) => buyConsumable(s, i));
          setDetail(null);
        }}
        onSellJoker={(uid) => {
          sfx.money();
          setRun((s) => sellJoker(s, uid));
          setDetail(null);
        }}
        onSellConsumable={(uid) => {
          sfx.money();
          setRun((s) => sellConsumable(s, uid));
          setDetail(null);
        }}
        onUse={(uid, suit?: Suit) => {
          sfx.buy();
          setRun((s) => useConsumable(s, uid, selected, { suit }));
          setSelected([]);
          setDetail(null);
        }}
        onMove={(uid, dir) => setRun((s) => moveJoker(s, uid, dir))}
      />

      {/* 牌组查看 */}
      <AnimatePresence>
        {showDeck && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDeck(false)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[80vh] w-full max-w-2xl overflow-auto rounded-2xl bg-[#1b2638] p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-black">完整牌组（{run.deck.length} 张）</div>
                <button onClick={() => setShowDeck(false)} className="rounded bg-white/10 px-2 py-1 text-xs">
                  关闭
                </button>
              </div>
              {(['hearts', 'spades', 'diamonds', 'clubs'] as Suit[]).map((s) => (
                <div key={s} className="mb-2">
                  <div className="mb-1 flex items-center gap-1 text-xs font-bold">
                    <span
                      className="h-3 w-3 [&>svg]:h-full [&>svg]:w-full"
                      style={{ color: TERMS.suits[s].color }}
                      dangerouslySetInnerHTML={{ __html: SUIT_SVG[s] }}
                    />
                    {TERMS.suits[s].name}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {run.deck
                      .filter((c) => c.suit === s)
                      .map((c) => (
                        <span
                          key={c.uid}
                          className={`rounded border border-white/20 px-1.5 py-0.5 text-xs font-bold ${
                            c.enhancement ? 'bg-amber-400/20 text-amber-200' : 'bg-white/5'
                          }`}
                        >
                          {c.rank}
                          {c.enhancement ? '✦' : ''}
                        </span>
                      ))}
                  </div>
                </div>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 结束画面 */}
      <AnimatePresence>
        {(run.phase === 'won' || run.phase === 'lost') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/75 p-4 text-center"
          >
            <motion.div
              initial={{ scale: 0.6, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="rounded-2xl bg-[#1b2638] p-6 shadow-2xl"
            >
              <div className="text-3xl font-black">
                {run.phase === 'won' ? '🎓 顺利毕业！' : '💸 生活费见底了'}
              </div>
              <div className="mt-2 text-sm text-cream/70">
                {run.phase === 'won'
                  ? '你打通了全部 8 个大关'
                  : `止步第 ${run.ante} 关 · ${blindLabel(run.blindType)}`}
              </div>
              <div className="mt-1 text-xs text-cream/50">
                {UNIT_NAME.money} ¥{run.money} · 泡面牌 {run.jokers.length} 张
              </div>
              <button
                onClick={handleRestart}
                className="mt-4 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black text-ink shadow-[0_4px_0_#b45309]"
              >
                再来一局
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 日志 */}
      <div className="pointer-events-none fixed bottom-2 left-2 z-10 hidden max-w-xs flex-col gap-1 lg:flex">
        {run.log.slice(-3).map((m, i) => (
          <div key={`${i}-${m}`} className="rounded-lg bg-black/50 px-2 py-1 text-[11px] text-cream/80">
            {m}
          </div>
        ))}
      </div>
    </div>
  );
}
