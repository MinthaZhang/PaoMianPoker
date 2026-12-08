import { BOSS_BY_KEY, CONSUMABLE_DEFS, EDITIONS, HANDS, JOKER_DEFS, RULES } from '../data';
import type {
  BlindType,
  Card,
  ConsumableInstance,
  Edition,
  JokerInstance,
  RunState,
  Suit,
} from '../types';
import { createDeck, nextUid, rankUp, shuffle } from './cards';
import { collectRuleMods, resolveSource, scoreHand } from './scoring';

const BOSS_TARGET_MULT: Record<string, number> = {
  wall: 4, // 萝卜丁口红：正常 Boss 的 2 倍
};

const clone = (s: RunState): RunState => ({
  ...s,
  jokers: s.jokers.map((j) => ({ ...j, state: { ...j.state } })),
  consumables: [...s.consumables],
  deck: [...s.deck],
  drawPile: [...s.drawPile],
  hand: [...s.hand],
  discardPile: [...s.discardPile],
  handLevels: { ...s.handLevels },
  shop: { ...s.shop, jokers: [...s.shop.jokers], consumables: [...s.shop.consumables] },
  bossOrder: [...s.bossOrder],
  destroyedJokerIds: [...s.destroyedJokerIds],
  log: [...s.log],
});

const say = (s: RunState, msg: string) => {
  s.log = [...s.log.slice(-4), msg];
};

export const blindTypeOf = (i: number): BlindType => (['small', 'big', 'boss'] as BlindType[])[i];

export function blindTarget(ante: number, type: BlindType, bossKey: string | null): number {
  const base = RULES.anteBaseChips[Math.min(ante, RULES.anteBaseChips.length) - 1];
  let m: number = (RULES.blindMult as any)[type];
  if (type === 'boss' && bossKey) m = BOSS_TARGET_MULT[bossKey] ?? m;
  if (type === 'boss' && bossKey === 'needle') m *= 0.25;
  return Math.floor(base * m);
}

export const blindLabel = (type: BlindType) =>
  type === 'small' ? '小盲注' : type === 'big' ? '大盲注' : 'Boss 盲注';

export function newRun(): RunState {
  const deck = createDeck();
  const bossOrder = shuffle(Object.keys(BOSS_BY_KEY));
  const handLevels: Record<string, number> = {};
  HANDS.forEach((h) => (handLevels[h.key] = 1));
  return {
    phase: 'blind_select',
    ante: 1,
    blindIndex: 0,
    blindType: 'small',
    bossKey: null,
    bossOrder,
    money: RULES.startingMoney,
    jokers: [],
    consumables: [],
    deck,
    drawPile: [],
    hand: [],
    discardPile: [],
    handsLeft: RULES.handsPerRound,
    discardsLeft: RULES.discardsPerRound,
    handSize: RULES.handSize,
    jokerSlots: RULES.jokerSlots,
    consumableSlots: RULES.consumableSlots,
    handLevels,
    roundScore: 0,
    targetScore: blindTarget(1, 'small', null),
    usedDiscardThisRound: false,
    discardsTotal: 0,
    destroyedJokerIds: [],
    lastConsumableId: null,
    shop: { jokers: [], consumables: [], rerollCost: RULES.shop.rerollBase },
    scoreAnim: null,
    afterScoring: null,
    log: [],
    uidSeq: 0,
    bestAnte: 1,
  };
}

// ------------------------------------------------------------------ 商店池
function jokerPool(s: RunState): JokerInstance[] {
  const weights = RULES.rarityWeight as Record<string, number>;
  const pool = JOKER_DEFS.filter((d) => {
    if (d.rarity === 'legendary') return false;
    if (d.unlock?.afterDestroyed && !s.destroyedJokerIds.includes(d.unlock.afterDestroyed)) return false;
    return true;
  });
  const pick = (): JokerInstance => {
    const total = pool.reduce((a, d) => a + (weights[d.rarity] ?? 1), 0);
    let r = Math.random() * total;
    let chosen = pool[0];
    for (const d of pool) {
      r -= weights[d.rarity] ?? 1;
      if (r <= 0) {
        chosen = d;
        break;
      }
    }
    return { uid: nextUid('j'), def: chosen, state: { ...chosen.state } };
  };
  const out: JokerInstance[] = [];
  let guard = 0;
  while (out.length < RULES.shop.jokerSlots && guard++ < 60) {
    const j = pick();
    if (out.some((o) => o.def.id === j.def.id)) continue;
    out.push(j);
  }
  return out;
}

function consumablePool(kind?: 'tarot' | 'planet' | 'spectral'): ConsumableInstance[] {
  const pool = CONSUMABLE_DEFS.filter((c) => (kind ? c.kind === kind : true));
  const out: ConsumableInstance[] = [];
  const used = new Set<string>();
  let guard = 0;
  while (out.length < 2 && guard++ < 60 && pool.length) {
    const d = pool[Math.floor(Math.random() * pool.length)];
    if (used.has(d.id)) continue;
    used.add(d.id);
    out.push({ uid: nextUid('k'), def: d });
  }
  return out;
}

function rollShop(s: RunState, keepRerollCost = false): RunState {
  const n = clone(s);
  n.shop = {
    jokers: jokerPool(n),
    consumables: [...consumablePool('tarot').slice(0, 1), ...consumablePool(Math.random() < 0.5 ? 'planet' : 'spectral').slice(0, 1)],
    rerollCost: keepRerollCost ? n.shop.rerollCost : RULES.shop.rerollBase,
  };
  return n;
}

export const consumablePrice = (c: ConsumableInstance) =>
  (RULES.consumablePrice as Record<string, number>)[c.def.kind] ?? 3;

export const jokerSellValue = (j: JokerInstance) =>
  Math.max(1, Math.floor(j.def.price / 2) + (j.edition ? EDITIONS[j.edition].price : 0));

// ------------------------------------------------------------------ 抽牌
function drawUp(s: RunState) {
  const need = Math.max(0, s.handSize - s.hand.length);
  const drawn = s.drawPile.slice(0, need);
  s.drawPile = s.drawPile.slice(drawn.length);
  s.hand = [...s.hand, ...drawn];
}

// ------------------------------------------------------------------ 选关
export function startBlind(prev: RunState): RunState {
  let s = clone(prev);
  const type = blindTypeOf(s.blindIndex);
  s.blindType = type;
  s.bossKey = type === 'boss' ? s.bossOrder[(s.ante - 1) % s.bossOrder.length] : null;
  s.targetScore = blindTarget(s.ante, type, s.bossKey);

  // 选关时触发的泡面牌
  s.jokers.forEach((j, i) => {
    const src = resolveSource(s.jokers, i);
    if (!src) return;
    for (const e of src.def.effects) {
      if (e.t !== 'blind_select') continue;
      if (e.op === 'devour_right') {
        const right = s.jokers[i + 1];
        if (right) {
          src.state.mult = (src.state.mult ?? 0) + right.def.price * e.mult_per_price;
          s.jokers = s.jokers.filter((x) => x.uid !== right.uid);
          say(s, `${src.def.name} 吞掉了 ${right.def.name}，永久 +${right.def.price * e.mult_per_price} 嘴硬倍率`);
        }
      }
      if (e.op === 'sacrifice_grow') {
        if (e.only && !e.only.includes(type)) continue;
        src.state.mult = (src.state.mult ?? 0) + e.v;
        const others = s.jokers.filter((x) => x.uid !== src.uid);
        if (others.length && e.destroy_random_other) {
          const victim = others[Math.floor(Math.random() * others.length)];
          s.jokers = s.jokers.filter((x) => x.uid !== victim.uid);
          say(s, `${src.def.name} 永久 +${e.v} 嘴硬倍率，并摧毁了 ${victim.def.name}`);
        }
      }
    }
  });

  s.handsLeft = RULES.handsPerRound;
  s.discardsLeft = RULES.discardsPerRound;
  if (s.bossKey === 'water') s.discardsLeft = 0;
  if (s.bossKey === 'needle') s.handsLeft = 1;

  s.deck = s.deck.map((c) => ({
    ...c,
    debuffed: s.bossKey === 'club' ? c.suit === 'clubs' : false,
  }));
  s.drawPile = shuffle(s.deck.map((c) => ({ ...c })));
  s.hand = [];
  s.discardPile = [];
  s.roundScore = 0;
  s.usedDiscardThisRound = false;
  drawUp(s);
  s.phase = 'playing';
  return s;
}

// ------------------------------------------------------------------ 出牌
export function playCards(prev: RunState, uids: string[]): RunState {
  if (prev.phase !== 'playing' || prev.handsLeft <= 0) return prev;
  if (!uids.length || uids.length > RULES.maxPlayed) return prev;
  const played = prev.hand.filter((c) => uids.includes(c.uid));
  if (played.length !== uids.length) return prev;

  let s = clone(prev);
  s.hand = s.hand.filter((c) => !uids.includes(c.uid));

  // 出牌时触发的泡面牌
  const mods = collectRuleMods(s.jokers);
  s.jokers.forEach((j, i) => {
    const src = resolveSource(s.jokers, i);
    if (!src) return;
    for (const e of src.def.effects) {
      if (e.t !== 'play') continue;
      if (e.op === 'streak_no_face') {
        const hasFace = played.some((c) => ['J', 'Q', 'K'].includes(c.rank));
        if (hasFace && e.reset_on_face) {
          src.state.counter = 0;
          say(s, `${src.def.name} 计数清零`);
        } else {
          src.state.counter = (src.state.counter ?? 0) + e.v;
        }
      }
      if (e.op === 'create_consumable' && e.money_lte !== undefined && s.money <= e.money_lte) {
        const pool = CONSUMABLE_DEFS.filter((c) => c.kind === e.kind);
        if (s.consumables.length < s.consumableSlots && pool.length) {
          const d = pool[Math.floor(Math.random() * pool.length)];
          s.consumables.push({ uid: nextUid('k'), def: d });
          say(s, `${src.def.name} 生成了【${d.name}】`);
        }
      }
    }
  });

  if (s.bossKey === 'tooth') {
    s.money -= played.length;
    say(s, `逛商场的W女士：每打出一张牌 -${played.length} 生活费`);
  }

  const out = scoreHand({
    played,
    held: s.hand,
    jokers: s.jokers,
    handLevels: s.handLevels,
    money: s.money,
    deckSize: s.deck.length,
  });

  const after = clone(s);
  after.handsLeft -= 1;
  after.roundScore += out.score;
  after.money += out.moneyDelta;
  after.discardPile = [...after.discardPile, ...played.map((c) => ({ ...c }))];

  if (out.consumedEnhancements.length) {
    after.deck = after.deck.map((c) =>
      out.consumedEnhancements.includes(c.uid) ? { ...c, enhancement: undefined } : c,
    );
    after.discardPile = after.discardPile.map((c) =>
      out.consumedEnhancements.includes(c.uid) ? { ...c, enhancement: undefined } : c,
    );
  }
  if (out.shattered.length) {
    after.deck = after.deck.filter((c) => !out.shattered.includes(c.uid));
    after.discardPile = after.discardPile.filter((c) => !out.shattered.includes(c.uid));
    say(after, `玻璃牌碎裂，牌组 -${out.shattered.length} 张`);
  }

  // Boss：考场外的五分钟 —— 出牌后随机弃掉 2 张
  if (after.bossKey === 'hook' && after.hand.length) {
    const n = Math.min(2, after.hand.length);
    const victims = shuffle(after.hand).slice(0, n).map((c) => c.uid);
    after.discardPile = [...after.discardPile, ...after.hand.filter((c) => victims.includes(c.uid))];
    after.hand = after.hand.filter((c) => !victims.includes(c.uid));
  }

  drawUp(after);

  return { ...clone(prev), phase: 'scoring', scoreAnim: out.events, afterScoring: after };
}

export function finishScoring(prev: RunState): RunState {
  if (prev.phase !== 'scoring' || !prev.afterScoring) return prev;
  const s = clone(prev.afterScoring);
  s.scoreAnim = null;
  s.afterScoring = null;
  if (s.roundScore >= s.targetScore) return endRound(s);
  if (s.handsLeft <= 0) {
    s.phase = 'lost';
    return s;
  }
  s.phase = 'playing';
  return s;
}

// ------------------------------------------------------------------ 弃牌
export function discardCards(prev: RunState, uids: string[]): RunState {
  if (prev.phase !== 'playing' || prev.discardsLeft <= 0 || !uids.length) return prev;
  const cards = prev.hand.filter((c) => uids.includes(c.uid));
  if (!cards.length) return prev;
  const s = clone(prev);
  s.hand = s.hand.filter((c) => !uids.includes(c.uid));
  s.discardPile = [...s.discardPile, ...cards];
  s.discardsLeft -= 1;
  s.discardsTotal += cards.length;
  s.usedDiscardThisRound = true;

  s.jokers.forEach((j, i) => {
    const src = resolveSource(s.jokers, i);
    if (!src) return;
    for (const e of src.def.effects) {
      if (e.t !== 'discard') continue;
      if (e.op === 'grow_every') {
        src.state.counter = (src.state.counter ?? 0) + cards.length;
        while (src.state.counter >= e.every) {
          src.state.counter -= e.every;
          src.state.mult = (src.state.mult ?? 0) + e.v;
          say(s, `${src.def.name} 成长 +${e.v} 嘴硬倍率`);
        }
      }
    }
  });

  drawUp(s);
  return s;
}

// ------------------------------------------------------------------ 回合结算
function endRound(prev: RunState): RunState {
  let s = clone(prev);
  const reward = (RULES.blindReward as Record<string, number>)[s.blindType] ?? 3;
  const handBonus = s.handsLeft * RULES.handBonusPerRemainingHand;
  const interest = Math.min(RULES.interestCap, Math.floor(Math.max(0, s.money) / RULES.interestPer));
  const gains: string[] = [`过关奖励 +${reward}`];
  if (handBonus) gains.push(`剩余出牌 +${handBonus}`);
  if (interest) gains.push(`利息 +${interest}`);

  // 回合结束触发的泡面牌
  const toRemove: string[] = [];
  s.jokers.forEach((j, i) => {
    const src = resolveSource(s.jokers, i);
    if (!src) return;
    for (const e of src.def.effects) {
      if (e.t !== 'round_end') continue;
      if (e.op === 'money_per_unused_discard') {
        if (e.require_no_discard && s.usedDiscardThisRound) continue;
        const gain = e.v * s.discardsLeft;
        if (gain) {
          s.money += gain;
          gains.push(`${src.def.name} +${gain}`);
        }
      }
      if (e.op === 'destroy_chance') {
        const mods = collectRuleMods(s.jokers);
        const n = mods.probDouble ? e.num * 2 : e.num;
        if (Math.random() * e.den < n) {
          toRemove.push(j.uid);
          s.destroyedJokerIds.push(j.def.id);
          say(s, `${j.def.name} 自毁了！`);
        }
      }
    }
  });
  s.jokers = s.jokers.filter((j) => !toRemove.includes(j.uid));

  s.money += reward + handBonus + interest;
  say(s, gains.join('，'));

  // 手牌里的黄金牌在留手牌阶段已结算，这里把牌收回
  s.discardPile = [...s.discardPile, ...s.hand];
  s.hand = [];
  s.drawPile = [];

  const isLastBlind = s.blindIndex >= 2;
  if (isLastBlind && s.ante >= RULES.anteBaseChips.length) {
    s.phase = 'won';
    return s;
  }
  s = rollShop(s);
  s.phase = 'shop';
  return s;
}

// ------------------------------------------------------------------ 商店
export function buyJoker(prev: RunState, idx: number): RunState {
  const item = prev.shop.jokers[idx];
  if (!item) return prev;
  const slots = prev.jokerSlots + prev.jokers.filter((j) => j.edition === 'negative').length;
  if (prev.jokers.length >= slots) return { ...prev, log: [...prev.log.slice(-4), '泡面牌槽位已满'] };
  if (prev.money < item.def.price) return { ...prev, log: [...prev.log.slice(-4), '生活费不够'] };
  const s = clone(prev);
  s.money -= item.def.price;
  s.jokers.push(item);
  s.shop.jokers = s.shop.jokers.filter((_, i) => i !== idx);
  say(s, `买入【${item.def.name}】`);
  return s;
}

export function buyConsumable(prev: RunState, idx: number): RunState {
  const item = prev.shop.consumables[idx];
  if (!item) return prev;
  const price = consumablePrice(item);
  if (prev.consumables.length >= prev.consumableSlots)
    return { ...prev, log: [...prev.log.slice(-4), '消耗品槽位已满'] };
  if (prev.money < price) return { ...prev, log: [...prev.log.slice(-4), '生活费不够'] };
  const s = clone(prev);
  s.money -= price;
  s.consumables.push(item);
  s.shop.consumables = s.shop.consumables.filter((_, i) => i !== idx);
  say(s, `买入【${item.def.name}】`);
  return s;
}

export function rerollShop(prev: RunState): RunState {
  if (prev.phase !== 'shop') return prev;
  if (prev.money < prev.shop.rerollCost) return { ...prev, log: [...prev.log.slice(-4), '生活费不够'] };
  let s = clone(prev);
  s.money -= s.shop.rerollCost;
  const cost = s.shop.rerollCost + RULES.shop.rerollIncrement;
  s = rollShop(s, true);
  s.shop.rerollCost = cost;
  return s;
}

export function sellJoker(prev: RunState, uid: string): RunState {
  const j = prev.jokers.find((x) => x.uid === uid);
  if (!j) return prev;
  const s = clone(prev);
  s.money += jokerSellValue(j);
  s.jokers = s.jokers.filter((x) => x.uid !== uid);
  say(s, `卖出【${j.def.name}】+${jokerSellValue(j)}`);
  return s;
}

export function sellConsumable(prev: RunState, uid: string): RunState {
  const c = prev.consumables.find((x) => x.uid === uid);
  if (!c) return prev;
  const s = clone(prev);
  s.money += 1;
  s.consumables = s.consumables.filter((x) => x.uid !== uid);
  say(s, `卖出【${c.def.name}】+1`);
  return s;
}

export function moveJoker(prev: RunState, uid: string, dir: -1 | 1): RunState {
  const i = prev.jokers.findIndex((j) => j.uid === uid);
  const t = i + dir;
  if (i < 0 || t < 0 || t >= prev.jokers.length) return prev;
  const s = clone(prev);
  const arr = [...s.jokers];
  [arr[i], arr[t]] = [arr[t], arr[i]];
  s.jokers = arr;
  return s;
}

export function nextBlind(prev: RunState): RunState {
  const s = clone(prev);
  s.blindIndex += 1;
  if (s.blindIndex > 2) {
    s.blindIndex = 0;
    s.ante += 1;
  }
  if (s.ante > RULES.anteBaseChips.length) {
    s.phase = 'won';
    return s;
  }
  s.blindType = blindTypeOf(s.blindIndex);
  s.bossKey = s.blindType === 'boss' ? s.bossOrder[(s.ante - 1) % s.bossOrder.length] : null;
  s.targetScore = blindTarget(s.ante, s.blindType, s.bossKey);
  s.bestAnte = Math.max(s.bestAnte, s.ante);
  s.phase = 'blind_select';
  return s;
}

// ------------------------------------------------------------------ 消耗品
export function consumableNeeds(def: ConsumableInstance['def']): {
  min: number;
  max: number;
  suit?: boolean;
} {
  const e = def.effect;
  switch (e.op) {
    case 'enhance':
    case 'rank_up':
    case 'destroy_selected':
      return { min: 1, max: e.max ?? 1 };
    case 'convert_suit':
      return { min: 1, max: e.max ?? 3, suit: true };
    case 'copy_right_to_left':
      return { min: 2, max: 2 };
    default:
      return { min: 0, max: 0 };
  }
}

export function useConsumable(
  prev: RunState,
  uid: string,
  selectedUids: string[] = [],
  extra: { suit?: Suit } = {},
): RunState {
  const inst = prev.consumables.find((c) => c.uid === uid);
  if (!inst) return prev;
  const e = inst.def.effect;
  const need = consumableNeeds(inst.def);
  if (selectedUids.length < need.min || selectedUids.length > need.max)
    return { ...prev, log: [...prev.log.slice(-4), `需要选中 ${need.min}~${need.max} 张手牌`] };
  if (need.suit && !extra.suit) return { ...prev, log: [...prev.log.slice(-4), '请先选择花色'] };

  let s = clone(prev);
  const prevLast = s.lastConsumableId;
  s.consumables = s.consumables.filter((c) => c.uid !== uid);
  s.lastConsumableId = inst.def.id;

  const sel = s.hand.filter((c) => selectedUids.includes(c.uid));
  const patch = (uid2: string, fn: (c: Card) => Card) => {
    s.deck = s.deck.map((c) => (c.uid === uid2 ? fn({ ...c }) : c));
    s.hand = s.hand.map((c) => (c.uid === uid2 ? fn({ ...c }) : c));
    s.drawPile = s.drawPile.map((c) => (c.uid === uid2 ? fn({ ...c }) : c));
    s.discardPile = s.discardPile.map((c) => (c.uid === uid2 ? fn({ ...c }) : c));
  };

  const mods = collectRuleMods(s.jokers);

  switch (e.op) {
    case 'enhance':
      sel.forEach((c) => patch(c.uid, (x) => ({ ...x, enhancement: e.enhance })));
      say(s, `【${inst.def.name}】强化了 ${sel.length} 张牌`);
      break;
    case 'rank_up':
      sel.forEach((c) => patch(c.uid, (x) => ({ ...x, rank: rankUp(x.rank) })));
      say(s, `【${inst.def.name}】点数提升`);
      break;
    case 'destroy_selected':
      s.deck = s.deck.filter((c) => !selectedUids.includes(c.uid));
      s.hand = s.hand.filter((c) => !selectedUids.includes(c.uid));
      s.discardPile = s.discardPile.filter((c) => !selectedUids.includes(c.uid));
      s.drawPile = s.drawPile.filter((c) => !selectedUids.includes(c.uid));
      drawUp(s);
      say(s, `【${inst.def.name}】永久摧毁 ${sel.length} 张牌`);
      break;
    case 'convert_suit':
      sel.forEach((c) => patch(c.uid, (x) => ({ ...x, suit: extra.suit as Suit })));
      say(s, `【${inst.def.name}】把 ${sel.length} 张牌转成了指定花色`);
      break;
    case 'copy_right_to_left': {
      const ordered = [...sel].sort(
        (a, b) => s.hand.findIndex((x) => x.uid === a.uid) - s.hand.findIndex((x) => x.uid === b.uid),
      );
      const left = ordered[0];
      const right = ordered[1];
      patch(left.uid, () => ({ ...right, uid: left.uid }));
      say(s, `【${inst.def.name}】${left.rank} 变成了 ${right.rank}`);
      break;
    }
    case 'double_money': {
      const gain = Math.min(e.cap, Math.max(0, s.money));
      s.money += gain;
      say(s, `【${inst.def.name}】生活费 +${gain}`);
      break;
    }
    case 'sell_value_cash': {
      const total = Math.min(e.cap, s.jokers.reduce((a, j) => a + jokerSellValue(j), 0));
      s.money += total;
      say(s, `【${inst.def.name}】生活费 +${total}`);
      break;
    }
    case 'edition_random': {
      const n = mods.probDouble ? e.num * 2 : e.num;
      if (Math.random() * e.den < n && s.jokers.length) {
        const j = s.jokers[Math.floor(Math.random() * s.jokers.length)];
        const ed: Edition = (['foil', 'holographic', 'polychrome'] as Edition[])[Math.floor(Math.random() * 3)];
        j.edition = ed;
        say(s, `【${j.def.name}】获得了${EDITIONS[ed] ? ed : ''}版本`);
      } else {
        say(s, `【${inst.def.name}】什么都没发生……`);
      }
      break;
    }
    case 'create_random': {
      const pool = CONSUMABLE_DEFS.filter((c) => c.kind === e.kind);
      for (let i = 0; i < e.count; i++) {
        if (s.consumables.length >= s.consumableSlots) break;
        const d = pool[Math.floor(Math.random() * pool.length)];
        s.consumables.push({ uid: nextUid('k'), def: d });
      }
      say(s, `【${inst.def.name}】生成了新的消耗品`);
      break;
    }
    case 'copy_last_consumable': {
      const last = CONSUMABLE_DEFS.find((c) => c.id === prevLast);
      if (last && s.consumables.length < s.consumableSlots) {
        s.consumables.push({ uid: nextUid('k'), def: last });
        say(s, `【${inst.def.name}】复制了【${last.name}】`);
      } else {
        say(s, `【${inst.def.name}】没有可复制的对象`);
      }
      break;
    }
    case 'level_up': {
      const key = e.hand;
      s.handLevels[key] = (s.handLevels[key] ?? 1) + 1;
      const h = HANDS.find((x) => x.key === key);
      say(s, `【${h?.name ?? key}】升到 ${s.handLevels[key]} 级`);
      break;
    }
    case 'level_all':
      HANDS.forEach((h) => (s.handLevels[h.key] = (s.handLevels[h.key] ?? 1) + 1));
      say(s, '所有牌型 +1 级');
      break;
    case 'create_joker': {
      const pool = JOKER_DEFS.filter((d) => d.rarity === e.rarity);
      if (pool.length && s.jokers.length < s.jokerSlots) {
        const d = pool[Math.floor(Math.random() * pool.length)];
        s.jokers.push({ uid: nextUid('j'), def: d, state: { ...d.state } });
        say(s, `获得了传奇泡面牌【${d.name}】`);
      } else {
        say(s, '槽位不足，生成失败');
      }
      break;
    }
    case 'negative_edition': {
      if (s.jokers.length) {
        const j = s.jokers[Math.floor(Math.random() * s.jokers.length)];
        j.edition = 'negative';
        s.jokerSlots += 1;
        s.handSize = Math.max(1, s.handSize + (e.hand_size_delta ?? 0));
        say(s, `【${j.def.name}】变为负片，槽位 +1，手牌上限 ${s.handSize}`);
      }
      break;
    }
    case 'copy_joker_destroy_others': {
      if (s.jokers.length) {
        const src = s.jokers[Math.floor(Math.random() * s.jokers.length)];
        s.jokers = [{ uid: nextUid('j'), def: src.def, state: { ...src.state }, edition: src.edition }];
        say(s, `只保留了【${src.def.name}】的复制品`);
      }
      break;
    }
    case 'destroy_random_hand': {
      const victims = shuffle(s.hand).slice(0, e.count).map((c) => c.uid);
      s.deck = s.deck.filter((c) => !victims.includes(c.uid));
      s.hand = s.hand.filter((c) => !victims.includes(c.uid));
      s.money += e.money;
      drawUp(s);
      say(s, `摧毁 ${victims.length} 张牌，生活费 +${e.money}`);
      break;
    }
    default:
      say(s, `【${inst.def.name}】暂时没有效果`);
  }
  return s;
}
