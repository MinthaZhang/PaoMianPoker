import { RANK_VALUE } from '../data';
import type { Card, RuleMods, Suit } from '../types';

export interface HandResult {
  handKey: string;
  scoring: Card[];
}

const ORDER = [
  'straight_flush',
  'four_kind',
  'full_house',
  'flush',
  'straight',
  'three_kind',
  'two_pair',
  'pair',
  'high_card',
];

function suitGroupOf(card: Card, mods: RuleMods): string[] {
  if (card.enhancement === 'wild') {
    return ['hearts', 'spades', 'diamonds', 'clubs'];
  }
  if (!mods.suitGroups) return [card.suit];
  const g = mods.suitGroups.find((grp) => grp.includes(card.suit));
  return g ?? [card.suit];
}

/** 判断是否同花（万能牌视为任意花色） */
function findFlush(cards: Card[], need: number, mods: RuleMods): Card[] | null {
  if (cards.length < need) return null;
  const groups = ['hearts', 'spades', 'diamonds', 'clubs'];
  for (const g of groups) {
    const ok = cards.every((c) => suitGroupOf(c, mods).includes(g));
    if (ok) return cards;
  }
  return null;
}

/** 判断是否顺子（支持 A2345 与 10JQKA，gappedStraight 允许间隔 1 个点数） */
function findStraight(cards: Card[], need: number, mods: RuleMods): Card[] | null {
  if (cards.length < need) return null;
  const maxGap = mods.gappedStraight ? 2 : 1;
  const byVal = new Map<number, Card>();
  for (const c of cards) {
    const v = RANK_VALUE[c.rank];
    if (!byVal.has(v)) byVal.set(v, c);
  }
  if (byVal.has(14)) byVal.set(1, byVal.get(14)!); // A 可当 1
  const vals = [...byVal.keys()].sort((a, b) => a - b);
  if (vals.length < need) return null;

  let best: number[] | null = null;
  const walk = (start: number, acc: number[]) => {
    if (acc.length >= need) {
      if (!best || acc.length > best.length) best = [...acc];
      return;
    }
    for (let i = start; i < vals.length; i++) {
      const v = vals[i];
      const prev = acc[acc.length - 1];
      if (acc.length === 0 || (v - prev >= 1 && v - prev <= maxGap)) {
        walk(i + 1, [...acc, v]);
      }
    }
  };
  walk(0, []);
  if (!best) return null;
  const chosen = (best as number[]).map((v) => byVal.get(v)!);
  // 顺子必须用满 need 张以上，且全部来自打出的牌
  return chosen.length >= need ? chosen : null;
}

export function evaluateHand(played: Card[], mods: RuleMods): HandResult {
  const cards = played;
  const counts = new Map<string, Card[]>();
  for (const c of cards) {
    const k = c.rank;
    counts.set(k, [...(counts.get(k) ?? []), c]);
  }
  const groups = [...counts.values()].sort((a, b) => b.length - a.length || RANK_VALUE[b[0].rank] - RANK_VALUE[a[0].rank]);

  const need4 = mods.fourCardHands;
  const flushNeed = need4.includes('flush') ? 4 : 5;
  const straightNeed = need4.includes('straight') ? 4 : 5;

  const flush = findFlush(cards, flushNeed, mods);
  const straight = findStraight(cards, straightNeed, mods);

  const four = groups.find((g) => g.length >= 4);
  const three = groups.find((g) => g.length >= 3);
  const pairs = groups.filter((g) => g.length >= 2);

  let handKey = 'high_card';
  let scoring: Card[] = [groups[0][0]];

  if (flush && straight) {
    handKey = 'straight_flush';
    scoring = straight;
  } else if (four) {
    handKey = 'four_kind';
    scoring = four.slice(0, 4);
  } else if (three && pairs.length >= 2) {
    handKey = 'full_house';
    scoring = [...three.slice(0, 3), ...pairs[1].slice(0, 2)];
  } else if (flush) {
    handKey = 'flush';
    scoring = flush;
  } else if (straight) {
    handKey = 'straight';
    scoring = straight;
  } else if (three) {
    handKey = 'three_kind';
    scoring = three.slice(0, 3);
  } else if (pairs.length >= 2) {
    handKey = 'two_pair';
    scoring = [...pairs[0].slice(0, 2), ...pairs[1].slice(0, 2)];
  } else if (pairs.length === 1) {
    handKey = 'pair';
    scoring = pairs[0].slice(0, 2);
  }

  // 保持从左到右的原始顺序
  const order = new Map(cards.map((c, i) => [c.uid, i]));
  scoring = [...scoring].sort((a, b) => (order.get(a.uid) ?? 0) - (order.get(b.uid) ?? 0));
  return { handKey, scoring };
}

/** 预览：只算牌型名，不算分 */
export function previewHand(played: Card[], mods: RuleMods): string {
  return evaluateHand(played, mods).handKey;
}

export const handOrder = (k: string) => ORDER.indexOf(k);
