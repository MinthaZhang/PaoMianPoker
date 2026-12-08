export type Suit = 'hearts' | 'spades' | 'diamonds' | 'clubs';
export type Rank =
  | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'
  | 'J' | 'Q' | 'K' | 'A';

export type Enhancement =
  | 'bonus' | 'mult' | 'wild' | 'glass' | 'steel' | 'stone' | 'gold' | 'lucky';

export type Edition = 'foil' | 'holographic' | 'polychrome' | 'negative';

export interface Card {
  uid: string;
  suit: Suit;
  rank: Rank;
  enhancement?: Enhancement;
  edition?: Edition;
  debuffed?: boolean;
}

export interface JokerEffect {
  t: 'score' | 'card' | 'held' | 'held_phase' | 'play' | 'round_end' | 'blind_select' | 'discard' | 'card_added' | 'passive';
  op: string;
  [k: string]: any;
}

export interface JokerDef {
  id: string;
  enabled: boolean;
  name: string;
  desc: string;
  archetype: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
  rarityLabel: string;
  price: number;
  timing: string;
  effects: JokerEffect[];
  state: Record<string, number>;
  unlock?: { afterDestroyed?: string } | null;
  svgContent: string;
}

export interface JokerInstance {
  uid: string;
  def: JokerDef;
  state: Record<string, number>;
  edition?: Edition;
}

export interface ConsumableDef {
  id: string;
  enabled: boolean;
  kind: 'tarot' | 'planet' | 'spectral';
  kindLabel: string;
  name: string;
  desc: string;
  effect: Record<string, any>;
  hand?: string;
  svgContent: string;
}

export interface ConsumableInstance {
  uid: string;
  def: ConsumableDef;
}

export interface HandDef {
  key: string;
  name: string;
  desc: string;
  chips: number;
  mult: number;
  levelChips: number;
  levelMult: number;
  order: number;
}

export interface BossDef {
  key: string;
  name: string;
  origin: string;
  desc: string;
  svgContent: string;
}

export interface RuleMods {
  fourCardHands: string[];
  gappedStraight: boolean;
  suitGroups: string[][] | null;
  probDouble: boolean;
  debtLimit: number;
}

export type BlindType = 'small' | 'big' | 'boss';

export interface ShopState {
  jokers: JokerInstance[];
  consumables: ConsumableInstance[];
  rerollCost: number;
}

export interface RunState {
  phase: 'blind_select' | 'playing' | 'scoring' | 'shop' | 'won' | 'lost';
  ante: number;
  blindIndex: number;
  blindType: BlindType;
  bossKey: string | null;
  bossOrder: string[];
  money: number;
  jokers: JokerInstance[];
  consumables: ConsumableInstance[];
  deck: Card[];
  drawPile: Card[];
  hand: Card[];
  discardPile: Card[];
  handsLeft: number;
  discardsLeft: number;
  handSize: number;
  jokerSlots: number;
  consumableSlots: number;
  handLevels: Record<string, number>;
  roundScore: number;
  targetScore: number;
  usedDiscardThisRound: boolean;
  discardsTotal: number;
  destroyedJokerIds: string[];
  lastConsumableId: string | null;
  shop: ShopState;
  scoreAnim: ScoreEvent[] | null;
  afterScoring: RunState | null;
  log: string[];
  uidSeq: number;
  bestAnte: number;
}

export type ScoreEvent =
  | { kind: 'hand'; handKey: string; name: string; level: number; chips: number; mult: number }
  | {
      kind: 'card';
      uid: string;
      card: Card;
      addChips: number;
      addMult: number;
      mulMult: number;
      money: number;
      note?: string;
      shattered?: boolean;
    }
  | {
      kind: 'held';
      uid: string;
      card: Card;
      addChips: number;
      addMult: number;
      mulMult: number;
      money: number;
      note?: string;
    }
  | {
      kind: 'joker';
      jokerUid: string;
      name: string;
      addChips: number;
      addMult: number;
      mulMult: number;
      note?: string;
    }
  | { kind: 'total'; chips: number; mult: number; score: number };
