import { EDITIONS, ENHANCEMENTS, HAND_BY_KEY, RANK_CHIPS, isFace } from '../data';
import type { Card, JokerEffect, JokerInstance, RuleMods, ScoreEvent, Suit } from '../types';
import { evaluateHand } from './hands';

export interface ScoreInput {
  played: Card[];
  held: Card[];
  jokers: JokerInstance[];
  handLevels: Record<string, number>;
  money: number;
  deckSize: number;
}

export interface ScoreOutput {
  events: ScoreEvent[];
  chips: number;
  mult: number;
  score: number;
  moneyDelta: number;
  shattered: string[];
  handKey: string;
  scoringUids: string[];
  consumedEnhancements: string[];
}

/** 牌型包含关系：「如果打出的牌包含【精算】」= 牌型至少包含一对 */
const CONTAINS: Record<string, string[]> = {
  high_card: ['high_card'],
  pair: ['pair', 'two_pair', 'three_kind', 'full_house', 'four_kind'],
  two_pair: ['two_pair', 'full_house'],
  three_kind: ['three_kind', 'full_house', 'four_kind'],
  straight: ['straight', 'straight_flush'],
  flush: ['flush', 'straight_flush'],
  full_house: ['full_house'],
  four_kind: ['four_kind'],
  straight_flush: ['straight_flush'],
};

export function collectRuleMods(jokers: JokerInstance[]): RuleMods {
  const mods: RuleMods = {
    fourCardHands: [],
    gappedStraight: false,
    suitGroups: null,
    probDouble: false,
    debtLimit: 0,
  };
  jokers.forEach((j, i) => {
    const src = resolveSource(jokers, i);
    if (!src) return;
    for (const e of src.def.effects) {
      if (e.op === 'rule') {
        if (e.four_card_hands) mods.fourCardHands.push(...e.four_card_hands);
        if (e.gapped_straight) mods.gappedStraight = true;
        if (e.suit_groups) mods.suitGroups = e.suit_groups;
      }
      if (e.op === 'prob_double') mods.probDouble = true;
      if (e.op === 'debt_limit') mods.debtLimit = Math.max(mods.debtLimit, e.v);
    }
  });
  return mods;
}

/** 复制类泡面牌（装机指南 / 跟风购买）解析出真正生效的来源 */
export function resolveSource(jokers: JokerInstance[], i: number, depth = 0): JokerInstance | null {
  const j = jokers[i];
  if (!j || depth > 3) return j ?? null;
  const copyRight = j.def.effects.some((e) => e.op === 'copy_right');
  const copyLeft = j.def.effects.some((e) => e.op === 'copy_leftmost');
  if (copyRight) {
    const right = jokers[i + 1];
    if (!right) return null;
    return resolveSource(jokers, i + 1, depth + 1);
  }
  if (copyLeft) {
    const first = jokers[0];
    if (!first || first.uid === j.uid) return null;
    return resolveSource(jokers, 0, depth + 1);
  }
  return j;
}

function suitMatches(card: Card, suit: Suit, mods: RuleMods): boolean {
  if (card.enhancement === 'wild') return true;
  if (!mods.suitGroups) return card.suit === suit;
  const g = mods.suitGroups.find((grp) => grp.includes(card.suit));
  return g ? g.includes(suit) : card.suit === suit;
}

function cardMatches(e: JokerEffect, card: Card, mods: RuleMods): boolean {
  if (e.suit && !suitMatches(card, e.suit, mods)) return false;
  if (e.face && !isFace(card.rank)) return false;
  if (e.rank && card.rank !== e.rank) return false;
  if (e.ranks && !e.ranks.includes(card.rank)) return false;
  return true;
}

function handContains(handKey: string, target: string): boolean {
  return (CONTAINS[target] ?? [target]).includes(handKey);
}

export function scoreHand(input: ScoreInput): ScoreOutput {
  const { played, held, jokers, handLevels, money, deckSize } = input;
  const mods = collectRuleMods(jokers);
  const { handKey, scoring } = evaluateHand(played, mods);
  const def = HAND_BY_KEY[handKey];
  const level = handLevels[handKey] ?? 1;

  let chips = def.chips + def.levelChips * (level - 1);
  let mult = def.mult + def.levelMult * (level - 1);
  let moneyDelta = 0;
  const events: ScoreEvent[] = [];
  const shattered: string[] = [];
  const consumedEnhancements: string[] = [];

  events.push({ kind: 'hand', handKey, name: def.name, level, chips, mult });

  const prob = (num: number, den: number) => {
    const n = mods.probDouble ? num * 2 : num;
    return Math.random() * den < n;
  };

  // 每个来源的生效效果
  const sources = jokers.map((_, i) => resolveSource(jokers, i));

  const retriggerCount = (card: Card, isFirst: boolean) => {
    let n = 1;
    sources.forEach((src) => {
      if (!src) return;
      for (const e of src.def.effects) {
        if (e.t === 'card' && e.op === 'retrigger') {
          if (e.face && !isFace(card.rank)) continue;
          if (e.first_only && !isFirst) continue;
          n += e.times ?? 1;
        }
      }
    });
    return n;
  };

  // ---------------- 1. 打出的手牌，从左到右逐张结算
  scoring.forEach((card, idx) => {
    if (card.debuffed) {
      events.push({
        kind: 'card', uid: card.uid, card, addChips: 0, addMult: 0, mulMult: 1, money: 0,
        note: '失效',
      });
      return;
    }
    const times = retriggerCount(card, idx === 0);
    for (let r = 0; r < times; r++) {
      let addChips = RANK_CHIPS[card.rank] ?? 0;
      let addMult = 0;
      let mulMult = 1;
      let gain = 0;
      const notes: string[] = [];

      const enh = card.enhancement ? ENHANCEMENTS[card.enhancement] : null;
      if (enh) {
        if (enh.chips) addChips += enh.chips;
        if (enh.mult && !Array.isArray(enh.mult)) addMult += enh.mult;
        if (enh.heldMult) notes.push('钢铁');
        if (card.enhancement === 'lucky') {
          if (prob(enh.mult[0], enh.mult[1])) {
            addMult += enh.mult[2];
            notes.push('幸运！');
          }
          if (prob(enh.money[0], enh.money[1])) {
            gain += enh.money[2];
            notes.push('中生活费！');
          }
        }
        if (card.enhancement === 'glass') {
          mulMult *= enh.mult;
          if (prob(enh.shatter[0], enh.shatter[1])) {
            shattered.push(card.uid);
            notes.push('碎裂');
          }
        }
      }
      if (card.edition === 'foil') addChips += EDITIONS.foil.chips;
      if (card.edition === 'holographic') addMult += EDITIONS.holographic.mult;
      if (card.edition === 'polychrome') mulMult *= EDITIONS.polychrome.mult;

      // 泡面牌（单张牌计分时）
      sources.forEach((src) => {
        if (!src) return;
        for (const e of src.def.effects) {
          if (e.t !== 'card' || e.op === 'retrigger') continue;
          if (!cardMatches(e, card, mods)) continue;
          if (e.op === 'add_mult') addMult += e.v;
          if (e.op === 'add_chips') addChips += e.v;
          if (e.op === 'mul_mult') mulMult *= e.v;
          if (e.op === 'absorb_enhancement' && card.enhancement) {
            consumedEnhancements.push(card.uid);
            src.state.mult = (src.state.mult ?? 0) + e.v;
            notes.push('吸走增强');
          }
        }
      });

      chips += addChips;
      mult += addMult;
      mult *= mulMult;
      moneyDelta += gain;
      events.push({
        kind: 'card', uid: card.uid, card, addChips, addMult, mulMult, money: gain,
        note: notes.join(' ') || undefined,
        shattered: shattered.includes(card.uid),
      });
    }
  });

  // ---------------- 2. 留在手里的牌结算
  const runHeld = () => {
    held.forEach((card) => {
      let addChips = 0;
      let addMult = 0;
      let mulMult = 1;
      let gain = 0;
      const notes: string[] = [];
      const enh = card.enhancement ? ENHANCEMENTS[card.enhancement] : null;
      if (enh?.heldMult) {
        mulMult *= enh.heldMult;
        notes.push('钢铁');
      }
      if (enh?.heldMoney) {
        gain += enh.heldMoney;
        notes.push('黄金');
      }
      sources.forEach((src) => {
        if (!src) return;
        for (const e of src.def.effects) {
          if (e.t !== 'held') continue;
          if (!cardMatches(e, card, mods)) continue;
          if (e.op === 'mul_mult') mulMult *= e.v;
          if (e.op === 'add_mult') addMult += e.v;
          if (e.op === 'add_chips') addChips += e.v;
        }
      });
      if (addChips || addMult || mulMult !== 1 || gain) {
        chips += addChips;
        mult += addMult;
        mult *= mulMult;
        moneyDelta += gain;
        events.push({
          kind: 'held', uid: card.uid, card, addChips, addMult, mulMult, money: gain,
          note: notes.join(' ') || undefined,
        });
      }
    });
  };
  runHeld();
  const hasHeldRetrigger = sources.some((s) =>
    s?.def.effects.some((e) => e.t === 'held_phase' && e.op === 'retrigger_held'),
  );
  if (hasHeldRetrigger) {
    events.push({ kind: 'joker', jokerUid: '', name: 'AA制', addChips: 0, addMult: 0, mulMult: 1, note: '留手牌再触发一次' });
    runHeld();
  }

  // ---------------- 3. 顶部被动人设牌，从左到右逐张触发
  jokers.forEach((joker, i) => {
    const src = sources[i];
    let addChips = 0;
    let addMult = 0;
    let mulMult = 1;
    const notes: string[] = [];

    if (joker.edition === 'foil') addChips += EDITIONS.foil.chips;
    if (joker.edition === 'holographic') addMult += EDITIONS.holographic.mult;
    if (joker.edition === 'polychrome') mulMult *= EDITIONS.polychrome.mult;

    if (src) {
      for (const e of src.def.effects) {
        if (e.t !== 'score') continue;
        if (e.hand && !handContains(handKey, e.hand)) continue;
        if (e.played_lte !== undefined && played.length > e.played_lte) continue;
        switch (e.op) {
          case 'add_mult':
            addMult += e.v;
            break;
          case 'add_chips':
            addChips += e.v;
            break;
          case 'mul_mult':
            mulMult *= e.v;
            break;
          case 'random_mult':
            addMult += Math.floor(Math.random() * (e.max - e.min + 1)) + e.min;
            break;
          case 'add_mult_per_joker':
            addMult += e.v * jokers.length;
            break;
          case 'add_mult_per_money':
            addMult += e.v * Math.floor(Math.max(money, 0) / e.step);
            break;
          case 'add_chips_per_money':
            addChips += e.v * Math.floor(Math.max(money, 0) / e.step);
            break;
          case 'add_mult_per_missing_card':
            addMult += e.v * Math.max(0, e.base - deckSize);
            break;
          case 'add_mult_from_state':
            addMult += src.state[e.field] ?? 0;
            break;
          default:
            break;
        }
      }
      // 永久成长出来的嘴硬倍率
      if ((src.state.mult ?? 0) !== 0) {
        addMult += src.state.mult;
        notes.push(`成长 +${src.state.mult}`);
      }
    }

    if (addChips || addMult || mulMult !== 1) {
      chips += addChips;
      mult += addMult;
      mult *= mulMult;
      events.push({
        kind: 'joker', jokerUid: joker.uid, name: joker.def.name,
        addChips, addMult, mulMult, note: notes.join(' ') || undefined,
      });
    }
  });

  mult = Math.max(0, Math.round(mult * 100) / 100);
  chips = Math.round(chips);
  const score = Math.floor(chips * mult);
  events.push({ kind: 'total', chips, mult, score });

  return {
    events, chips, mult, score, moneyDelta, shattered, handKey,
    scoringUids: scoring.map((c) => c.uid),
    consumedEnhancements,
  };
}
