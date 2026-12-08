// 청구 검토 「AI 브리핑」(GET /claims/{id}/run 의 briefing) 글자. 서버 칸은 camelCase 그대로 읽는다.

const REASON = {
  REAL_BLOCKED: '실데이터라 AI 브리핑을 만들지 않았습니다',
  AGENT_DISABLED: 'AI 브리핑이 꺼져 있습니다',
  BRIEFING_DISABLED: 'AI 브리핑이 꺼져 있습니다',
  NO_RUN: '엔진 계산이 없어 브리핑을 만들지 못했습니다',
}
/** READY가 아닐 때 한 줄. READY면 null */
export const briefingLine = (b) => b.status === 'READY' ? null
  : b.status === 'PENDING' ? 'AI 브리핑을 만드는 중입니다'
    : REASON[b.reason] ?? 'AI 브리핑을 만들지 못했습니다'

const KIND = {
  weather: '기상 대기', night: '야간', berth_wait: '선석 대기', unclassified: '사유 미분류',
  UNEXPLAINED_START: '설명 안 된 시작 시각 차이', UNEXPLAINED_END: '설명 안 된 끝 시각 차이', UNEXPLAINED_LINE: '설명 안 된 청구 줄',
}
export const targetKind = (k) => KIND[k] ?? (k?.startsWith('UNEXPLAINED_') ? '설명 안 된 차이' : k)

const NOTE = {
  PORT_DATA_MISSING: '항만 자료(선석 · 풍속)를 찾지 못해 원인 조사를 하지 않았습니다',
  WRAPPER_UNAVAILABLE: '조사 엔진에 연결하지 못했습니다',
}
export const investigationNote = (note) => NOTE[note] ?? null

const SOURCE = {
  AGENT: 'AI 초안입니다. 금액 · 시간 · 순서는 엔진 계산이고, 문장은 AI가 썼습니다.',
  RULE: 'AI 문장 없이 엔진 결과만 보여 줍니다.',
}
export const sourceNote = (s) => SOURCE[s] ?? null
