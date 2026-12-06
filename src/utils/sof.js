// 우리 SOF(서버 SOF-01 · 02): 부두 하역팀이 확정한 배의 사건 · 중단을 남긴다. 코드는 청구 엔진 SOF와 같고, 화면 이름만 여기서 붙인다.
import { toInput, toMin, fromInput, toIso } from './time.js';

export const SOF_EVENTS = {
  arrived: '도착',
  anchored: '투묘',
  nor_tendered: 'NOR 제출',
  nor_accepted: 'NOR 수리',
  pilot_on_board: '도선사 승선',
  berthed: '접안(All fast)',
  hose_on: '호스 연결',
  cargo_start: '하역 개시',
  cargo_end: '하역 완료',
  hose_off: '호스 분리',
  documents_on_board: '서류 완료',
  sailed: '이안'
};
export const SOF_STOPS = {
  STOP_WEATHER: '기상 중단',
  STOP_SHORE: '육상 설비 중단',
  STOP_SHIP: '선박 사유 중단',
  STOP_MEASURE: '검량 · 검사 중단',
  STOP_OTHER: '기타 중단',
  WAITING: '대기'
};

/** 확정 일정 배 id(호출부호-입항연도-입항횟수-체류순번) → 입항 건 키. 모양이 다르면 null */
export function callOf(vid) {
  const [callSign, entryYear, entryCount] = String(vid ?? '').split('-');
  return callSign && entryYear && entryCount ? { callSign, entryYear, entryCount } : null;
}
export const sofPath = c => `/sof/${[c.callSign, c.entryYear, c.entryCount].map(encodeURIComponent).join('/')}`;

/** 서버 시각(ISO) ↔ datetime-local 칸(KST) */
export const isoToInput = iso => iso ? toInput(toMin(iso)) : '';
export function inputToIso(s) {
  const min = fromInput(s);
  return min == null ? null : toIso(min);
}
/** 「지금」 버튼: 실제 시계(시연 기준 시각이 아님) */
export const nowInput = () => isoToInput(new Date().toISOString());

/** 고치거나 지워서 밀려난 줄과 지우기 줄(옛 기록 보기) */
export function replacedRows(sof) {
  const replaced = new Set(sof.history.map(r => r.supersedesId).filter(id => id != null));
  return sof.history.filter(r => r.removed || replaced.has(r.id));
}
