const storageKey = 'dmin-optimization-run'
const endpoint = (id) => `/optimization-runs/${encodeURIComponent(id)}`

export function savedOptimization() {
  try { return JSON.parse(sessionStorage.getItem(storageKey)) }
  catch { return null }
}

export const saveOptimization = (run) => sessionStorage.setItem(storageKey, JSON.stringify(run))
export const forgetOptimization = () => sessionStorage.removeItem(storageKey)

async function api(url, init) {
  const res = await fetch(url, init)
  const body = await res.json().catch(() => null)
  if (!res.ok || !body) throw Object.assign(new Error(body?.error ?? `최적화 에이전트 응답 오류 (${res.status})`), { status: res.status })
  return body
}

export const submitOptimization = (id, file, request, notified = null, signal) => api(endpoint(id), {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file, request, notified }), signal,
})
export const cancelOptimization = (id) => api(endpoint(id), { method: 'DELETE' })

export async function watchOptimization(id, signal, update) {
  const results = []
  for (;;) {
    const run = await api(`${endpoint(id)}?from=${results.length}`, { signal })
    results.push(...run.results)
    update(run, results)
    if (run.status !== 'running') return
    await new Promise((resolve, reject) => {
      const abort = () => { clearTimeout(timer); reject(signal.reason) }
      const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve() }, 1000)
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
    })
  }
}

export function optimizationStep(run) {
  const label = { load_snapshot: '계획 입력 고정 중', prepare_rates: '하역 속도 전처리 중', submit_plan: '엔진 계산 접수 중',
    get_plan_job: '최적화 계산 중', evaluate_risks: '리스크 평가 중', select_b_strategy: 'B안 전략 판단 중',
    review_candidates: '산출 근거와 유사 과거 사례 확인 중', brief_candidates: 'AI 후보 브리핑 작성 중',
    cancel_plan_job: '엔진 작업 취소 중' }[run?.step]
  return `${run?.slot ? `후보 ${run.slot} · ` : ''}${label ?? '최적화 준비 중'}`
}
