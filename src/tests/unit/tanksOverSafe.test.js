import test from "node:test";
import assert from "node:assert/strict";
import { tanksOverSafe, tankSoftSides } from "../../utils/risk.js";

const tank = (name, extra) => ({ tank: name, safe_min_t: 100, safe_max_t: 900, levels_t: [500, 950], ...extra });

test('서버 결과는 엔진의 부족 · 초과량으로 고른다(곡선이 범위를 벗어나도 0이면 붙이지 않음)', () => {
  const sim = { tanks: [tank('원유', { short_t: 22020, over_t: 0 }), tank('XA 반출', { short_t: 0, over_t: 0 })] };
  assert.deepEqual(tanksOverSafe(sim), ['원유']);
});

test('부족 · 초과량이 없는 예전 결과는 곡선으로 본다', () => {
  assert.deepEqual(tanksOverSafe({ tanks: [tank('원유'), tank('XB', { levels_t: [500] })] }), ['원유']);
});

test('칩은 안전 재고 부족 · 초과로 나누고 엔진의 양을 적는다', () => {
  const sim = { tanks: [tank('원유', { short_t: 22020, over_t: 0 }), tank('XA', { short_t: 0, over_t: 1500 }), tank('XB', { short_t: 0, over_t: 0 })] };
  assert.deepEqual(tankSoftSides(sim), { short: ['원유 22,020t 부족'], over: ['XA 1,500t 초과'] });
});
