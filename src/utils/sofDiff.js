import { SOF_EVENTS } from "./sof.js";
import { WEATHER } from "./contract.js";

// 선주 SOF와 우리 SOF 대조(CLAIM-21) 표시용. utils/sof.js는 작업자 입력 브랜치와 같은 파일이라 따로 둔다.

/** 우리 기록이 선주 SOF보다 늦거나 빠른 정도(분) → 「30분 늦음」 · 「1일 2시간 빠름」. words로 방향 말을 바꾼다(대기 · 중단 길이: 김 · 짧음) */
export function diffText(min, [later, earlier] = ['늦음', '빠름']) {
  if (min == null) return '—';
  if (min === 0) return '같음';
  const a = Math.abs(min), d = Math.floor(a / 1440), h = Math.floor(a % 1440 / 60), m = a % 60;
  return `${[d && `${d}일`, h && `${h}시간`, m && `${m}분`].filter(Boolean).join(' ')} ${min > 0 ? later : earlier}`;
}

/** 짝지은 대기 · 중단의 차이 → { min: 우리 길이 − 선주 길이(분), text }. 한쪽만 있으면 「한쪽만 있음」, 진행 중(끝 없음)이 끼면 '—' */
export function stopDiff(owner, ours) {
  if (!owner || !ours.length) return { min: null, text: '한쪽만 있음' };
  const same = (a, b) => Date.parse(a) === Date.parse(b);
  if (ours.length === 1 && same(ours[0].start, owner.start) && same(ours[0].end, owner.end)) return { min: 0, text: '같음' };
  const len = s => s.end ? (Date.parse(s.end) - Date.parse(s.start)) / 60000 : NaN;
  const min = Math.round(ours.reduce((t, s) => t + len(s), 0) - len(owner));
  if (!Number.isFinite(min)) return { min: null, text: '—' };
  return { min, text: min ? diffText(min, ['김', '짧음']) : '길이 같음 · 시각 다름' };
}

/** 계약 기상 조항(run.cp_terms) → 「절반 산입」 같은 산입 규칙. weather_rule이 없으면 bad_weather_half만 본다.
 *  둘 다 없고 ASBATANKVOY 양식이면 양식 기본(Part II 7(a), 기상 시간 절반 셈 — 계약 파서 · 청구 엔진 기본값과 같음). 모르면 null */
export const weatherRuleText = cp => WEATHER[cp?.weather_rule]?.label
  ?? (cp?.bad_weather_half === true ? WEATHER.HALF.label : null)
  ?? (cp?.bad_weather_half == null && /ASBATANKVOY/i.test(cp?.cp_form ?? '') ? `${WEATHER.HALF.label}(양식 기본)` : null);

/** 양쪽 다 기록한 사건을 위로(순서는 그대로), 한쪽에만 있는 사건은 아래로 */
export const orderEvents = events => {
  const both = e => e.owner.length > 0 && e.ours.length > 0;
  return [...events.filter(both), ...events.filter(e => !both(e))];
};

/** 대기 · 중단을 시간이 겹치는 것끼리 짝짓는다(종류는 따지지 않음). 진행 중(끝 없음)은 끝없이 이어진 것으로 본다 */
export function pairStops(owner, ours) {
  const end = s => s.end ? Date.parse(s.end) : Infinity;
  const overlaps = (a, b) => Date.parse(a.start) < end(b) && Date.parse(b.start) < end(a);
  const used = new Set();
  const pairs = owner.map(o => {
    const match = ours.filter(u => !used.has(u) && overlaps(o, u));
    match.forEach(u => used.add(u));
    return { owner: o, ours: match };
  });
  return [...pairs, ...ours.filter(u => !used.has(u)).map(u => ({ owner: null, ours: [u] }))];
}

/** 선주 SOF에는 우리가 받지 않는 사건(검역 통과 · 양묘)도 있다 */
export const EVENT_LABELS = { ...SOF_EVENTS, free_pratique: '검역 통과(Free pratique)', anchor_aweigh: '양묘(Anchor aweigh)' };

/** 시각이 달라 고를 수 있는 사건 코드(양쪽 다 기록하고 차이가 있는 것) */
export const diffCodes = events => (events ?? []).filter(e => e.diffMinutes && e.owner.length && e.ours.length).map(e => e.code);

/** 고른 차이 사건 코드 → 시나리오 choices.our_sof: 전부 true, 일부 코드 배열, 없음 false (allCodes = 시각이 다른 사건 전부) */
export function ourSofChoice(selected, allCodes) {
  const codes = allCodes.filter(c => selected.includes(c));
  return !codes.length ? false : codes.length === allCodes.length ? true : codes;
}

/** choices.our_sof → 화면 라벨. 꺼짐 null · true 「우리 SOF로 계산」 · 배열 「우리 SOF(호스 분리, ATB)」 */
export function ourSofLabel(v) {
  if (Array.isArray(v)) return v.length ? `우리 SOF(${v.map(c => (EVENT_LABELS[c] ?? c).replace(/\(.*\)/, '').trim()).join(', ')})` : null;
  return v ? '우리 SOF로 계산' : null;
}

/** 「우리 SOF 대조」 체크 칸의 시작값: 켜져 있으면 choices.our_sof를 따른다(배열 = 그 사건, true = 전부 = null). 꺼져 있을 때만 고른 값(picked) */
export const checkedCodes = (ourSof, picked) => Array.isArray(ourSof) ? ourSof : ourSof === true ? null : picked ?? null;

/** 「주장함」을 켤 때 our_sof 값. 고른 게 없으면 false(체크 해제 경로와 같게), 차이 목록을 못 읽었을 때(all 빔)만 전부(true) */
export const ourSofTurnOn = (selected, allCodes) => allCodes.length ? ourSofChoice(selected ?? allCodes, allCodes) : true;
