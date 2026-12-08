import jokersRaw from './jokers.json';
import consumablesRaw from './consumables.json';
import gameConfigRaw from './gameConfig.json';
import artRaw from './art.json';
import type { BossDef, ConsumableDef, HandDef, JokerDef, Suit } from '../types';

export const JOKER_DEFS = (jokersRaw as unknown as JokerDef[]).filter((j) => j.enabled);
export const CONSUMABLE_DEFS = (consumablesRaw as unknown as ConsumableDef[]).filter((c) => c.enabled);

export const HANDS = gameConfigRaw.hands as unknown as HandDef[];
export const HAND_BY_KEY: Record<string, HandDef> = Object.fromEntries(HANDS.map((h) => [h.key, h]));

export const RULES = gameConfigRaw.rules;
export const RANK_CHIPS = gameConfigRaw.rankChips as Record<string, number>;
export const ENHANCEMENTS = gameConfigRaw.enhancements as Record<string, any>;
export const EDITIONS = gameConfigRaw.editions as Record<string, any>;

export const TERMS = gameConfigRaw.terms as unknown as {
  units: Record<'chips' | 'mult' | 'money', { name: string; short?: string; desc: string }>;
  categories: Record<string, { name: string }>;
  suits: Record<Suit, { name: string; symbol: string; color: string }>;
  bosses: BossDef[];
};

export const BOSSES = TERMS.bosses;
export const BOSS_BY_KEY: Record<string, BossDef> = Object.fromEntries(BOSSES.map((b) => [b.key, b]));

export const SUIT_SVG = artRaw.suits as Record<Suit, string>;
export const FACE_SVG = artRaw.faces as Record<'J' | 'Q' | 'K', string>;

export const UNIT_NAME = {
  chips: TERMS.units.chips.name,
  mult: TERMS.units.mult.name,
  money: TERMS.units.money.name,
};

export const CATEGORY_NAME = {
  joker: TERMS.categories.joker?.name ?? '泡面牌',
  tarot: TERMS.categories.tarot?.name ?? '候面牌',
  planet: TERMS.categories.planet?.name ?? '219牌',
  spectral: TERMS.categories.spectral?.name ?? '社死牌',
};

export const SUIT_NAME: Record<Suit, string> = {
  hearts: TERMS.suits.hearts.name,
  spades: TERMS.suits.spades.name,
  diamonds: TERMS.suits.diamonds.name,
  clubs: TERMS.suits.clubs.name,
};

export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
export const SUITS: Suit[] = ['hearts', 'spades', 'diamonds', 'clubs'];

export const RANK_VALUE: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  J: 11, Q: 12, K: 13, A: 14,
};

export const isFace = (rank: string) => rank === 'J' || rank === 'Q' || rank === 'K';

export const ENHANCEMENT_LABEL: Record<string, string> = {
  bonus: '奖励牌', mult: '嘴硬倍率牌', wild: '万能牌', glass: '玻璃牌',
  steel: '钢铁牌', stone: '石头牌', gold: '黄金牌', lucky: '幸运牌',
};

export const EDITION_LABEL: Record<string, string> = {
  foil: '闪箔', holographic: '镭射', polychrome: '多彩', negative: '负片',
};

export const RARITY_LABEL: Record<string, string> = {
  common: '普通', uncommon: '罕见', rare: '稀有', legendary: '传奇',
};
