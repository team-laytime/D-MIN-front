// 청구 검토 「AI 브리핑」(GET /claims/{id}/run 의 briefing) 글자. 서버 칸은 camelCase 그대로 읽는다.
import { FINDING, NEGO } from './demurrage.js'

const REASON = {
  REAL_BLOCKED: '실데이터라 AI 브리핑을 만들지 않았습니다',
  AGENT_DISABLED: 'AI 브리핑이 꺼져 있습니다',
  BRIEFING_DISABLED: 'AI 브리핑이 꺼져 있습니다',
  NO_RUN: '계산 결과가 없어 브리핑을 만들지 못했습니다',
  AGENT_TIMEOUT: 'AI 답이 늦어 브리핑을 만들지 못했습니다',
  AGENT_UNAVAILABLE: 'AI에 연결하지 못해 브리핑을 만들지 못했습니다',
  INVALID_ANSWER: 'AI 답을 쓸 수 없어 브리핑을 만들지 못했습니다',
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
  WRAPPER_UNAVAILABLE: '차이 원인 조사 기능에 연결하지 못했습니다',
}
// 조사 대상은 설명 안 된 차이와 기상 · 야간 · 선석 대기로 다투는 구간뿐이라, 대상이 없으면(targets 빈 목록) 그렇다고 알린다
export const investigationNote = (note, targets) => NOTE[note]
  ?? (Array.isArray(targets) && targets.length === 0 ? '항만 자료로 확인할 구간(기상 · 야간 · 선석 대기 · 설명 안 된 차이)이 없어 조사하지 않았습니다' : null)

const SOURCE = {
  AGENT: 'AI 초안입니다. 금액 · 시간 · 순서는 계산 결과이고, 문장은 AI가 썼습니다.',
  RULE: 'AI 문장 없이 계산 결과만 보여 줍니다.',
}
export const sourceNote = (s) => SOURCE[s] ?? null

// 브리핑은 C/P를 연결한 뒤 만들어진다(쟁점 · 조사가 C/P로 한 재계산에서 나옴). 기다리는 중: 쓰는 중(PENDING)이거나,
// C/P는 붙었는데 아직 브리핑이 없음(서버가 막 묻기 시작 · 다시 추출 중)
export const briefingWaiting = (run) => Boolean(run && !run.archived
  && (run.briefing?.status === 'PENDING' || (!run.briefing && run.pairing?.deal_id != null)))
export const BRIEF_NEEDS_CP = 'C/P를 연결하면 AI가 선주 청구 요약 · 먼저 볼 쟁점 · 차이 원인 조사를 정리합니다'
export const BRIEF_OLD_CP = '이 브리핑은 지금 C/P를 연결하기 전에 만들었습니다. 쟁점 · 조사가 지금 C/P와 다를 수 있습니다'
// 3초마다 다시 읽는 횟수: 쓰는 중이면 서버 제한(200초)보다 길게 4분, 시작 전(행이 아직 없음)이면 30초. 그 뒤에도 없으면 화면이 「만들기」를 보인다
export const briefingPollMax = (run) => !briefingWaiting(run) ? 0 : run.briefing ? 80 : 10

// 먼저 볼 쟁점: 대조 오류(finding)는 지금 다투는 것(주장 중), 협상 구간(nego)은 아직 주장하지 않은 감액 후보
export const briefIssueGroups = (issues) => ({
  claimed: (issues ?? []).filter((k) => k.source !== 'nego'),
  candidates: (issues ?? []).filter((k) => k.source === 'nego'),
})
// 짧은 이름: 종류 이름. 종류가 없는 예전 브리핑은 제목의 「 — 」 앞만(엔진 규칙 메모 원문을 그대로 보이지 않게)
export const briefIssueName = (k) => (k.source === 'nego' ? NEGO[k.kind] : FINDING[k.kind])
  ?? (k.title ?? '').split(' — ')[0]
