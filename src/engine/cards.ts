import { RANKS, SUITS, RANK_VALUE } from '../data';
import type { Card, Rank, Suit } from '../types';

let uidCounter = 1;
export const nextUid = (prefix = 'c') => `${prefix}${uidCounter++}`;
export const seedUid = (n: number) => {
  uidCounter = Math.max(uidCounter, n);
};

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ uid: nextUid('c'), suit, rank: rank as Rank });
    }
  }
  return deck;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sortByRank(cards: Card[], desc = true): Card[] {
  const suitOrder: Record<Suit, number> = { hearts: 0, spades: 1, diamonds: 2, clubs: 3 };
  return [...cards].sort((a, b) => {
    const d = RANK_VALUE[b.rank] - RANK_VALUE[a.rank];
    if (d !== 0) return desc ? d : -d;
    return suitOrder[a.suit] - suitOrder[b.suit];
  });
}

export function sortBySuit(cards: Card[]): Card[] {
  const suitOrder: Record<Suit, number> = { hearts: 0, spades: 1, diamonds: 2, clubs: 3 };
  return [...cards].sort((a, b) => {
    const d = suitOrder[a.suit] - suitOrder[b.suit];
    if (d !== 0) return d;
    return RANK_VALUE[b.rank] - RANK_VALUE[a.rank];
  });
}

export const rankUp = (rank: Rank): Rank => {
  const i = RANKS.indexOf(rank);
  return RANKS[Math.min(i + 1, RANKS.length - 1)] as Rank;
};

export const cardLabel = (c: Card) =>
  `${TERMS_SUIT_SYMBOL(c.suit)}${c.rank}`;

import { TERMS } from '../data';
function TERMS_SUIT_SYMBOL(s: Suit) {
  return TERMS.suits[s].symbol;
}
