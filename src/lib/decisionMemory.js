// 판단 기록 저장소 API(docs/decision-memory-api.md). 지금은 Vite 에이전트 서버가, 운영에서는 백엔드가 같은 경로로 응답한다.
const base = '/decision-records'

async function api(url, init) {
  const res = await fetch(url, init).catch(() => null)
  if (!res) throw Object.assign(new Error('판단 기록 서버에 연결되지 않았습니다.'), { status: 0 })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body) throw Object.assign(new Error(body?.error ?? `판단 기록 서버 오류 (${res.status})`), { status: res.status })
  return body
}
const post = (url, body) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })

export const saveDecisionRecord = (decision) => post(base, decision)
export const getDecisionRecord = (id) => api(`${base}/${id}`)
export const requestFeedback = (id) => post(`${base}/${id}/feedback`)
export const reviewFeedback = (id, review) => post(`${base}/${id}/review`, review)
