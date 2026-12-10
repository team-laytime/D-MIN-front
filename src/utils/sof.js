// 우리 SOF(서버 SOF-01 · 02): 부두 하역팀이 확정한 배의 사건 · 중단을 남긴다. 코드는 청구 엔진 SOF와 같고, 화면 이름만 여기서 붙인다.
export const SOF_EVENTS = {
  arrived: 'ATA',
  anchored: '투묘',
  nor_tendered: 'NOR 제출',
  nor_accepted: 'NOR 수리',
  pilot_on_board: 'POB',
  berthed: 'ATB',
  hose_on: '호스 연결',
  cargo_start: '하역 개시',
  cargo_end: '하역 완료',
  hose_off: '호스 분리',
  documents_on_board: '서류 선적 완료',
  sailed: 'ATD'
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

/** 수정 · 삭제 이력: 고치거나 지운 줄(change)과 그 줄이 밀어낸 옛 줄(old). history는 그 입항 건의 모든 줄 */
export function changesOf(sof) {
  const byId = new Map(sof.history.map(r => [r.id, r]));
  return sof.history.filter(r => byId.has(r.supersedesId)).map(change => ({ change, old: byId.get(change.supersedesId) }));
}

/** 지난 입항 건 → SofDialog가 여는 배 모양(vid는 입항 건 키만 쓰인다) */
export const pastCallPlacement = c => ({ vid: `${c.callSign}-${c.entryYear}-${c.entryCount}-1`, name: c.vesselName });
