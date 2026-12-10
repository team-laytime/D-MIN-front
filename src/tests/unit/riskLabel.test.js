import test from "node:test";
import assert from "node:assert/strict";
import { riskLabel } from "../../utils/risk.js";

const NAMES = { V1: 'CRANE ARIEL', V2: '케이에스 아너', V3: '고정호' };
const name = id => NAMES[id] ?? id;
const weather = { kind: 'WEATHER', start: '2026-11-09T16:00:00Z', evidence: { max_wind_ms: 12, stop_ms: 14, margin_ms: 2 } };

test('같은 시각 같은 바람에 묶인 기상 리스크는 바람 · 시각 뒤에 부두 · 배 목록', () => {
  const r = { ...weather, vessel_ids: ['V1', 'V2'], berth: null, evidence: { ...weather.evidence, vessels: [{ vessel_id: 'V1', berth: '4-1' }, { vessel_id: 'V2', berth: '5-5' }] } };
  assert.match(riskLabel(r, name), /^\S+ \S+~ 최대 12m\/s, 하역 중단 14m\/s까지 여유 2m\/s: 4-1 CRANE ARIEL, 5-5 케이에스 아너$/);
});

test('한 척뿐인 기상 리스크는 예전 문구', () => {
  assert.match(riskLabel({ ...weather, vessel_ids: ['V1'], berth: '4-1' }, name), /^4-1 CRANE ARIEL 접안 중 최대 12m\/s, 하역 중단 14m\/s까지 여유 2m\/s \(/);
});

test('묶인 지연 리스크는 늦어진 배 목록과 근거의 고정 선박', () => {
  const r = { kind: 'DELAY', vessel_ids: ['V1', 'V2', 'V3'], evidence: { condition: 'FIX', late_h: 12, slow: 1.3, amount: 4.32, fixed_vessel_id: 'V3', vessels: [{ vessel_id: 'V1', berth: '4-1' }, { vessel_id: 'V2', berth: '5-5' }] } };
  assert.equal(riskLabel(r, name), 'CRANE ARIEL, 케이에스 아너 중 한 척이라도 도착이 12시간 늦고 하역이 1.3배 오래 걸리면 고정 선박 고정호 접안이 4시간 19분 밀림');
});
