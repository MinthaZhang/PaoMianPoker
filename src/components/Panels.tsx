import { AnimatePresence, motion } from 'framer-motion';
import { BOSS_BY_KEY, HANDS, RULES, SUIT_NAME, UNIT_NAME } from '../data';
import { blindLabel, blindTarget, consumableNeeds, consumablePrice, jokerSellValue } from '../engine/game';
import type { BlindType, ConsumableInstance, JokerInstance, RunState, Suit } from '../types';
import { JokerCard } from './JokerCard';

// ------------------------------------------------------------------ 分数框
export function ScoreBox({
  chips, mult, score, handName, level,
}: {
  chips: number; mult: number; score: number; handName?: string; level?: number;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      {handName && (
        <div className="flex items-center gap-1.5 text-xs font-bold text-cream/80">
          <span>{handName}</span>
          {level && level > 1 && (
            <span className="rounded bg-amber-400 px-1 text-[10px] font-black text-ink">Lv{level}</span>
          )}
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <motion.div
          key={`c${chips}`}
          initial={{ scale: 1.25 }}
          animate={{ scale: 1 }}
          className="min-w-[72px] rounded-lg bg-chips px-2 py-1 text-center text-lg font-black text-white shadow-[0_3px_0_#1e40af] sm:min-w-[96px] sm:text-2xl"
        >
          {Math.round(chips)}
        </motion.div>
        <span className="text-lg font-black text-cream/70">×</span>
        <motion.div
          key={`m${mult}`}
          initial={{ scale: 1.25 }}
          animate={{ scale: 1 }}
          className="min-w-[72px] rounded-lg bg-mult px-2 py-1 text-center text-lg font-black text-white shadow-[0_3px_0_#991b1b] sm:min-w-[96px] sm:text-2xl"
        >
          {Number.isInteger(mult) ? mult : mult.toFixed(1)}
        </motion.div>
      </div>
      <div className="text-[11px] font-bold text-cream/60">
        {UNIT_NAME.chips} × {UNIT_NAME.mult}
        {score > 0 && <span className="ml-2 text-amber-300">= {score.toLocaleString()}</span>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 侧栏（盲注信息 + 牌型表）
export function BlindPanel({ run, onOpenDeck }: { run: RunState; onOpenDeck: () => void }) {
  const boss = run.bossKey ? BOSS_BY_KEY[run.bossKey] : null;
  const pct = Math.min(100, (run.roundScore / Math.max(1, run.targetScore)) * 100);
  return (
    <>
      {/* 手机端紧凑条 */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#22304a] p-2 text-center lg:hidden">
        <div>
          <div className="text-[10px] text-cream/60">关卡</div>
          <div className="text-xs font-black">
            大{['一', '二', '三', '四'][run.ante - 1] ?? run.ante}
            {['上', '下'][run.blindIndex === 0 ? 0 : 1] ?? ''}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-cream/60">目标</div>
          <div className="text-xs font-black text-amber-300">{run.targetScore.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-cream/60">出牌/弃牌</div>
          <div className="text-xs font-black">
            {run.handsLeft} / {run.discardsLeft}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-cream/60">牌组</div>
          <button onClick={onOpenDeck} className="text-xs font-black underline">
            {run.deck.length}张
          </button>
        </div>
      </div>

      {/* 手机端 Boss 词条条 */}
      {boss && (
        <div className="flex items-center gap-2 rounded-xl bg-[#2b3b5c] p-2 lg:hidden">
          <div
            className="h-9 w-9 shrink-0 [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: boss.svgContent }}
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-black text-rose-300">{boss.name}</div>
            <div className="text-[10px] leading-tight text-cream/75">{boss.desc}</div>
          </div>
        </div>
      )}

      {/* 桌面端完整面板 */}
      <aside className="hidden w-[260px] shrink-0 flex-col gap-2 lg:flex">
        <div className="rounded-xl bg-[#22304a] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cream/60">
              大{['一', '二', '三', '四'][run.ante - 1] ?? run.ante}
              {run.blindIndex === 0 ? '上' : run.blindIndex === 1 ? '中' : '下'} · 第 {run.ante}/8 关
            </span>
            <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              {blindLabel(run.blindType)}
            </span>
          </div>
          {boss && (
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-ink/50 p-2">
              <div
                className="h-10 w-10 shrink-0 [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: boss.svgContent }}
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-black text-rose-300">{boss.name}</div>
                <div className="text-[10px] leading-tight text-cream/70">{boss.desc}</div>
              </div>
            </div>
          )}
          <div className="mt-2 text-[11px] text-cream/60">目标分数</div>
          <div className="text-2xl font-black text-amber-300">{run.targetScore.toLocaleString()}</div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-ink">
            <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 text-xs font-bold text-cream/80">
            当前 {run.roundScore.toLocaleString()}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg bg-ink/60 p-1.5">
              <div className="text-[10px] text-cream/60">出牌次数</div>
              <div className="text-lg font-black">{run.handsLeft}</div>
            </div>
            <div className="rounded-lg bg-ink/60 p-1.5">
              <div className="text-[10px] text-cream/60">弃牌次数</div>
              <div className="text-lg font-black">{run.discardsLeft}</div>
            </div>
          </div>
          <button
            onClick={onOpenDeck}
            className="mt-2 w-full rounded-lg bg-ink/60 py-1.5 text-xs font-bold text-cream/80 hover:bg-ink"
          >
            查看牌组（{run.deck.length} 张）
          </button>
        </div>

        <div className="rounded-xl bg-[#22304a] p-3">
          <div className="mb-1 text-xs font-bold text-cream/60">牌型等级</div>
          <div className="flex flex-col gap-1">
            {HANDS.map((h) => {
              const lv = run.handLevels[h.key] ?? 1;
              return (
                <div key={h.key} className="flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {h.name}
                    {lv > 1 && <span className="ml-1 text-[10px] text-amber-300">Lv{lv}</span>}
                  </span>
                  <span className="font-mono text-[11px]">
                    <span className="text-sky-300">{h.chips + h.levelChips * (lv - 1)}</span>
                    <span className="text-cream/40"> × </span>
                    <span className="text-rose-300">{h.mult + h.levelMult * (lv - 1)}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 text-[10px] text-cream/40">
            利息：每存 {RULES.interestPer} {UNIT_NAME.money} 得 1，上限 {RULES.interestCap}
          </div>
        </div>
      </aside>
    </>
  );
}

// ------------------------------------------------------------------ 选关
export function BlindSelect({ run, onStart }: { run: RunState; onStart: () => void }) {
  const types: BlindType[] = ['small', 'big', 'boss'];
  const bossKey = run.bossOrder[(run.ante - 1) % run.bossOrder.length];
  const boss = BOSS_BY_KEY[bossKey];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-2">
      <div className="text-center">
        <div className="text-sm font-bold text-cream/70">
          第 {run.ante} / 8 关 · 大{['一', '二', '三', '四'][run.ante - 1] ?? run.ante}
          {run.blindIndex === 0 ? '上' : run.blindIndex === 1 ? '中' : '下'}学期
        </div>
        <div className="text-lg font-black sm:text-2xl">选择要挑战的盲注</div>
      </div>
      <div className="grid w-full max-w-3xl grid-cols-1 gap-2 sm:grid-cols-3">
        {types.map((t, i) => {
          const active = i === run.blindIndex;
          const locked = i < run.blindIndex;
          const target = blindTarget(run.ante, t, t === 'boss' ? bossKey : null);
          return (
            <motion.div
              key={t}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className={`rounded-xl border-2 p-3 ${
                active
                  ? 'border-amber-400 bg-[#2b3b5c] shadow-lg'
                  : locked
                    ? 'border-white/10 bg-[#1b2638] opacity-45'
                    : 'border-white/15 bg-[#22304a] opacity-80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-black">{blindLabel(t)}</span>
                <span className="rounded bg-amber-400 px-1.5 text-[10px] font-black text-ink">
                  奖励 ¥{(RULES.blindReward as Record<string, number>)[t]}
                </span>
              </div>
              <div className="mt-1 text-xl font-black text-amber-300">{target.toLocaleString()}</div>
              {t === 'boss' && boss && (
                <div className="mt-2 flex items-center gap-2">
                  <div
                    className="h-9 w-9 shrink-0 [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: boss.svgContent }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-rose-300">{boss.name}</div>
                    <div className="text-[10px] leading-tight text-cream/70">{boss.desc}</div>
                  </div>
                </div>
              )}
              {active && (
                <button
                  onClick={onStart}
                  className="mt-3 w-full rounded-lg bg-amber-400 py-2 text-sm font-black text-ink shadow-[0_3px_0_#b45309] active:translate-y-0.5"
                >
                  开始挑战
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 商店
export function Shop({
  run, onReroll, onNext, onInspect,
}: {
  run: RunState;
  onReroll: () => void;
  onNext: () => void;
  onInspect: (d: Detail) => void;
}) {
  const slots = run.jokerSlots + run.jokers.filter((j) => j.edition === 'negative').length;
  return (
    <div className="flex flex-1 flex-col gap-3 p-1 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-lg font-black">小卖部</div>
        <div className="flex items-center gap-2">
          <button
            onClick={onReroll}
            className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#0369a1] active:translate-y-0.5"
          >
            刷新 ¥{run.shop.rerollCost}
          </button>
          <button
            onClick={onNext}
            className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-black text-ink shadow-[0_3px_0_#b45309] active:translate-y-0.5"
          >
            继续下一关 →
          </button>
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs font-bold text-cream/60">
          泡面牌（槽位 {run.jokers.length}/{slots}）
        </div>
        <div className="flex flex-wrap gap-2">
          {run.shop.jokers.map((j, i) => (
            <JokerCard
              key={j.uid}
              name={j.def.name}
              desc={j.def.desc}
              svgContent={j.def.svgContent}
              rarity={j.def.rarity}
              rarityLabel={j.def.rarityLabel}
              price={j.def.price}
              size="sm"
              onClick={() => onInspect({ kind: 'joker', uid: j.uid, from: 'shop', index: i })}
            />
          ))}
          {run.shop.jokers.length === 0 && (
            <div className="text-xs text-cream/40">已售罄，可刷新</div>
          )}
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs font-bold text-cream/60">
          消耗品（槽位 {run.consumables.length}/{run.consumableSlots}）
        </div>
        <div className="flex flex-wrap gap-2">
          {run.shop.consumables.map((c, i) => (
            <JokerCard
              key={c.uid}
              name={c.def.name}
              desc={c.def.desc}
              svgContent={c.def.svgContent}
              rarity={c.def.kind === 'spectral' ? 'rare' : c.def.kind === 'planet' ? 'uncommon' : 'common'}
              rarityLabel={c.def.kindLabel}
              price={consumablePrice(c)}
              size="sm"
              onClick={() => onInspect({ kind: 'consumable', uid: c.uid, from: 'shop', index: i })}
            />
          ))}
        </div>
      </div>

      <div className="mt-auto rounded-xl bg-[#22304a] p-2 text-[11px] text-cream/60">
        点卡牌查看详情并购买；点上方已拥有的泡面牌可以卖出或调整位置。
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 详情抽屉
export type Detail =
  | { kind: 'joker'; uid: string; from: 'owned' | 'shop'; index?: number }
  | { kind: 'consumable'; uid: string; from: 'owned' | 'shop'; index?: number };

export function DetailDrawer({
  run, detail, selectedCount, onClose, onBuyJoker, onBuyConsumable, onSellJoker, onSellConsumable,
  onUse, onMove,
}: {
  run: RunState;
  detail: Detail | null;
  selectedCount: number;
  onClose: () => void;
  onBuyJoker: (i: number) => void;
  onBuyConsumable: (i: number) => void;
  onSellJoker: (uid: string) => void;
  onSellConsumable: (uid: string) => void;
  onUse: (uid: string, suit?: Suit) => void;
  onMove: (uid: string, dir: -1 | 1) => void;
}) {
  const joker: JokerInstance | undefined =
    detail?.kind === 'joker'
      ? detail.from === 'owned'
        ? run.jokers.find((j) => j.uid === detail.uid)
        : run.shop.jokers.find((j) => j.uid === detail.uid)
      : undefined;
  const cons: ConsumableInstance | undefined =
    detail?.kind === 'consumable'
      ? detail.from === 'owned'
        ? run.consumables.find((c) => c.uid === detail.uid)
        : run.shop.consumables.find((c) => c.uid === detail.uid)
      : undefined;

  const need = cons ? consumableNeeds(cons.def) : null;
  const canUse =
    cons &&
    detail?.from === 'owned' &&
    run.phase === 'playing' &&
    selectedCount >= (need?.min ?? 0) &&
    selectedCount <= (need?.max ?? 0);

  return (
    <AnimatePresence>
      {(joker || cons) && detail && (
        <motion.div
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-2xl rounded-t-2xl border-t-2 border-amber-400/60 bg-[#1b2638] p-3 shadow-2xl lg:inset-x-auto lg:right-4 lg:bottom-auto lg:top-16 lg:w-[430px] lg:rounded-2xl lg:border-2"
        >
          <div className="flex gap-3">
            <div
              className="h-20 w-20 shrink-0 overflow-hidden rounded-xl [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: (joker?.def.svgContent ?? cons?.def.svgContent) || '' }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-base font-black">
                  {joker?.def.name ?? cons?.def.name}
                </span>
                <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {joker ? joker.def.rarityLabel : cons?.def.kindLabel}
                </span>
              </div>
              <div className="mt-1 text-xs leading-relaxed text-cream/85">
                {joker?.def.desc ?? cons?.def.desc}
              </div>
              {joker && (
                <div className="mt-1 text-[10px] text-cream/50">
                  触发时机：{joker.def.timing}
                  {joker.state.mult ? ` · 成长 +${joker.state.mult}` : ''}
                  {joker.state.counter ? ` · 计数 ${joker.state.counter}` : ''}
                </div>
              )}
              {cons && need && need.max > 0 && (
                <div className="mt-1 text-[10px] text-amber-300">
                  需选中 {need.min === need.max ? need.max : `${need.min}~${need.max}`} 张手牌（当前已选 {selectedCount}）
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {detail.from === 'shop' && joker && (
              <button
                onClick={() => onBuyJoker(detail.index ?? 0)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-ink shadow-[0_3px_0_#b45309]"
              >
                购买 ¥{joker.def.price}
              </button>
            )}
            {detail.from === 'shop' && cons && (
              <button
                onClick={() => onBuyConsumable(detail.index ?? 0)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-ink shadow-[0_3px_0_#b45309]"
              >
                购买 ¥{consumablePrice(cons)}
              </button>
            )}
            {detail.from === 'owned' && joker && (
              <>
                <button
                  onClick={() => onSellJoker(joker.uid)}
                  className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#9f1239]"
                >
                  卖出 +¥{jokerSellValue(joker)}
                </button>
                <button
                  onClick={() => onMove(joker.uid, -1)}
                  className="rounded-lg bg-ink px-2.5 py-1.5 text-xs font-bold"
                >
                  ← 左移
                </button>
                <button
                  onClick={() => onMove(joker.uid, 1)}
                  className="rounded-lg bg-ink px-2.5 py-1.5 text-xs font-bold"
                >
                  右移 →
                </button>
              </>
            )}
            {detail.from === 'owned' && cons && (
              <>
                {need?.suit ? (
                  (['hearts', 'spades', 'diamonds', 'clubs'] as Suit[]).map((s) => (
                    <button
                      key={s}
                      disabled={!canUse}
                      onClick={() => onUse(cons.uid, s)}
                      className="rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-black text-white disabled:opacity-40"
                    >
                      转为{SUIT_NAME[s]}
                    </button>
                  ))
                ) : (
                  <button
                    disabled={!canUse}
                    onClick={() => onUse(cons.uid)}
                    className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#0369a1] disabled:opacity-40"
                  >
                    使用
                  </button>
                )}
                <button
                  onClick={() => onSellConsumable(cons.uid)}
                  className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#9f1239]"
                >
                  卖出 +¥1
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="ml-auto rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold"
            >
              关闭
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
