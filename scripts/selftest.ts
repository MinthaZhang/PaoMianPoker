/* 引擎自测：npm run selftest —— 把所有泡面牌 / 消耗品 / Boss 跑一遍，验证不报错且数值合理 */
import { CONSUMABLE_DEFS, HANDS, JOKER_DEFS } from '../src/data';
import {
  buyConsumable,
  buyJoker,
  discardCards,
  finishScoring,
  newRun,
  nextBlind,
  playCards,
  rerollShop,
  sellJoker,
  startBlind,
  useConsumable,
} from '../src/engine/game';
import { collectRuleMods, scoreHand } from '../src/engine/scoring';
import { evaluateHand } from '../src/engine/hands';
import type { Card, JokerInstance, RunState } from '../src/types';

let fail = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fail++;
    console.log('  ✗', msg);
  }
};

function giveJoker(s: RunState, id: string): RunState {
  const def = JOKER_DEFS.find((d) => d.id === id)!;
  const inst: JokerInstance = { uid: `t_${id}`, def, state: { ...def.state } };
  return { ...s, jokers: [...s.jokers, inst] };
}

console.log('· 1) 每张泡面牌单独计分');
for (const def of JOKER_DEFS) {
  let s = startBlind(newRun());
  s = giveJoker(s, def.id);
  const cards = s.hand.slice(0, 5);
  const out = scoreHand({
    played: cards,
    held: s.hand.slice(5),
    jokers: s.jokers,
    handLevels: s.handLevels,
    money: s.money,
    deckSize: s.deck.length,
  });
  ok(out.score >= 0 && Number.isFinite(out.score), `${def.id} 计分异常 ${out.score}`);
  ok(out.events.length >= 2, `${def.id} 事件缺失`);
}
console.log('  ✓ 45 张全部可结算');

console.log('· 2) 复制类泡面牌');
{
  let s = startBlind(newRun());
  s = giveJoker(s, 'JK_28'); // 装机指南：复制右侧
  s = giveJoker(s, 'JK_01'); // 泡面 +4
  const mods = collectRuleMods(s.jokers);
  const out = scoreHand({
    played: s.hand.slice(0, 1),
    held: [],
    jokers: s.jokers,
    handLevels: s.handLevels,
    money: 10,
    deckSize: 52,
  });
  ok(out.mult >= 1 + 4 + 4 - 0.01, `装机指南未复制右侧：mult=${out.mult}`);
  void mods;
}

console.log('· 3) 全部消耗品');
for (const def of CONSUMABLE_DEFS) {
  let s = startBlind(newRun());
  s = { ...s, money: 50, consumables: [{ uid: 'test', def }] };
  const sel = s.hand.slice(0, 2).map((c) => c.uid);
  try {
    s = useConsumable(s, 'test', sel, { suit: 'hearts' });
    ok(true, '');
  } catch (e) {
    fail++;
    console.log('  ✗', def.id, (e as Error).message);
  }
}
console.log('  ✓ 消耗品全部可使用');

console.log('· 4) 完整一局（随机出牌）');
for (let game = 0; game < 30; game++) {
  let s = newRun();
  let guard = 0;
  while (s.phase !== 'won' && s.phase !== 'lost' && guard++ < 400) {
    if (s.phase === 'blind_select') s = startBlind(s);
    else if (s.phase === 'playing') {
      if (s.jokers.length < 3) s = giveJoker(s, JOKER_DEFS[game % JOKER_DEFS.length].id);
      const pick = s.hand.slice(0, Math.min(5, s.hand.length)).map((c: Card) => c.uid);
      if (s.handsLeft > 0) s = finishScoring(playCards(s, pick));
      else if (s.discardsLeft > 0) s = discardCards(s, pick);
      else break;
    } else if (s.phase === 'scoring') s = finishScoring(s);
    else if (s.phase === 'shop') {
      s = { ...s, money: s.money + 20 };
      if (s.shop.jokers[0]) s = buyJoker(s, 0);
      if (s.shop.consumables[0]) s = buyConsumable(s, 0);
      s = rerollShop(s);
      if (s.jokers[0]) s = sellJoker(s, s.jokers[0].uid);
      s = nextBlind(s);
    }
  }
  ok(['won', 'lost'].includes(s.phase), `第 ${game} 局没有正常结束：${s.phase}`);
  ok(s.ante >= 1 && s.ante <= 8, `ante 越界 ${s.ante}`);
}
console.log('  ✓ 30 局随机对局全部正常结束');

console.log('· 5) 牌型判定');
{
  const s = startBlind(newRun());
  const mk = (rank: string, suit: Card['suit']): Card => ({ uid: `${rank}${suit}`, rank: rank as any, suit });
  const mods = collectRuleMods([]);
  const cases: [string, Card[]][] = [
    ['high_card', [mk('2', 'hearts'), mk('4', 'spades'), mk('6', 'diamonds'), mk('8', 'clubs'), mk('10', 'hearts')]],
    ['pair', [mk('A', 'hearts'), mk('A', 'spades'), mk('4', 'diamonds'), mk('6', 'clubs'), mk('8', 'hearts')]],
    ['two_pair', [mk('A', 'hearts'), mk('A', 'spades'), mk('4', 'diamonds'), mk('4', 'clubs'), mk('8', 'hearts')]],
    ['three_kind', [mk('A', 'hearts'), mk('A', 'spades'), mk('A', 'diamonds'), mk('4', 'clubs'), mk('8', 'hearts')]],
    ['straight', [mk('5', 'hearts'), mk('6', 'spades'), mk('7', 'diamonds'), mk('8', 'clubs'), mk('9', 'hearts')]],
    ['flush', [mk('2', 'hearts'), mk('4', 'hearts'), mk('6', 'hearts'), mk('8', 'hearts'), mk('10', 'hearts')]],
    ['full_house', [mk('A', 'hearts'), mk('A', 'spades'), mk('A', 'diamonds'), mk('4', 'clubs'), mk('4', 'hearts')]],
    ['four_kind', [mk('A', 'hearts'), mk('A', 'spades'), mk('A', 'diamonds'), mk('A', 'clubs'), mk('4', 'hearts')]],
    ['straight_flush', [mk('5', 'hearts'), mk('6', 'hearts'), mk('7', 'hearts'), mk('8', 'hearts'), mk('9', 'hearts')]],
  ];
  for (const [want, cards] of cases) {
    const got = evaluateHand(cards, mods).handKey;
    ok(got === want, `牌型判定错误：期望 ${want} 实际 ${got}`);
  }
  // A2345 顺子
  ok(
    evaluateHand([mk('A', 'hearts'), mk('2', 'spades'), mk('3', 'diamonds'), mk('4', 'clubs'), mk('5', 'hearts')], mods)
      .handKey === 'straight',
    'A2345 未识别为顺子',
  );
  void s;
  void HANDS;
}

console.log(fail === 0 ? '\n全部通过 ✅' : `\n有 ${fail} 处失败 ❌`);
process.exit(fail === 0 ? 0 : 1);
