import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { z } from 'zod'
import { buildScen } from '../src/lib/dataset.js'
import { situationFromScenario } from '../src/lib/precedentSituation.js'
import { BASE_PRESET, C_PRESET } from '../src/lib/presets.js'
import { withTimeBase } from '../src/lib/time.js'
import { briefCandidates } from './briefing-agent.js'
import { memoryDir, memoryRoute, searchMemory } from './decision-memory.js'
import { buildFeedback } from './feedback-agent.js'
import { json, readBody } from './http.js'
import { reviewCandidates } from './optimization-precedents.js'
import { recommendCandidate } from './recommendation-agent.js'
import { selectBStrategy } from './strategy-agent.js'

const services = {
  engine: ['ENGINE_URL', 8000, 'BERTH_API_TOKEN'],
  prep: ['PREP_URL', 8001, 'PREP_API_TOKEN'],
  risk: ['RISK_URL', 8002, 'RISK_API_TOKEN'],
}
const activeJob = (job) => job?.status === 'QUEUED' || job?.status === 'RUNNING'
const ttl = 60 * 60 * 1000
const placementSchema = z.looseObject({ vid: z.string(), bid: z.string(), etb: z.number(), etu: z.number() })
const inputSchema = z.object({ file: z.string().regex(/^[\w-]+$/), request: z.looseObject({
  start: z.iso.datetime({ offset: true }), vessels: z.array(z.record(z.string(), z.unknown())),
  params: z.record(z.string(), z.unknown()).optional(),
}), notified: z.object({ planNo: z.number().int(), placements: z.array(placementSchema) }).nullable().optional() })
const runId = z.uuid()

// api · prepare · requestFor는 평가 도구(tools/eval/agent-eval.mjs)도 같은 경로로 쓴다.
export async function api(service, path, method, body, signal, key) {
  const [url, port, token] = services[service]
  const headers = body ? { 'Content-Type': 'application/json' } : {}
  if (process.env[token]) headers.Authorization = `Bearer ${process.env[token]}`
  if (key) headers['Idempotency-Key'] = key
  const timeout = AbortSignal.timeout(120_000)
  const res = await fetch(`${(process.env[url] ?? `http://127.0.0.1:${port}`).replace(/\/$/, '')}${path}`,
    { method, headers, body: body && JSON.stringify(body), signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  if (method === 'DELETE' && (res.status === 204 || res.status === 404)) return {}
  const data = await res.json().catch(() => null)
  if (!res.ok) throw Error(data?.detail ?? `${service} HTTP ${res.status}`)
  if (data === null) throw Error(`${service} 응답이 비어 있습니다.`)
  return { data, retry: Number(res.headers.get('Retry-After')) || 2 }
}

export async function prepare(root, file, request, signal) {
  const source = JSON.parse(await readFile(join(root, 'public', 'data', `${file}.json`), { signal }))
  const reviewInput = { request, meta: source.meta, days: request.params?.horizon?.days ?? source.days ?? 3 }
  if (!source.past_shipments && (Date.parse(source.request?.start) !== Date.parse(request.start) || !request.vessels.some(v => v.rate_t_per_h))) {
    throw Error('이 데이터셋에 과거 하역 실적이 없습니다. 1년치 데이터셋을 다시 생성하십시오.')
  }
  const p = source.past_shipments
  if (!p) return { rates: null, reviewInput }
  const iso = (s) => `${s.replace(' ', 'T')}:00+09:00`
  const past = p.qty.map((qty, i) => ({ vessel_code: p.vessel_code[i], material_code: p.material_code[i], berth: p.berth[i],
    work_start: iso(p.work_start[i]), work_end: iso(p.work_end[i]), qty }))
  const vessels = request.vessels.map(({ call_sign, entry_year, voyage, stay_seq, vessel_code, material_code, qty }) =>
    ({ call_sign, entry_year, voyage, stay_seq, vessel_code, material_code, qty }))
  const { data } = await api('prep', '/rates', 'POST', { start: request.start, vessels, past_shipments: past }, signal)
  if (data.vessels?.length !== vessels.length) throw Error('전처리 결과의 선박 수가 입력과 다릅니다.')
  for (const [i, v] of request.vessels.entries()) {
    const perBerth = data.vessels[i].rate_t_per_h
    v.rate_t_per_h = Object.keys(perBerth ?? {}).length ? perBerth : null
  }
  return { rates: data.vessels, reviewInput }
}

export function requestFor(base, preset) {
  const params = { ...base.params }
  for (const [key, values] of Object.entries(preset.params)) params[key] = { ...params[key], ...values }
  return { ...base, name: preset.label, request_id: preset.id, params }
}

async function execute(run, input, root) {
  const { signal } = run.controller
  const client = new Client({ name: 'dmin-optimization-agent', version: '1.0.0' })
  const server = new McpServer({ name: 'dmin-optimization-tools', version: '1.0.0' })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const presets = { A: BASE_PRESET, C: C_PRESET }
  let snapshot, rates, reviewInput, job, candidate
  const reply = (structuredContent) => ({ content: [], structuredContent })
  // 검토가 끝난 과거 판단 기록 검색. 이번 입력의 상황으로 비교하고 현재 기준 시각 이후에 확인된 실적은 쓰지 않는다.
  let scen, situation
  const scenOf = () => (scen ??= withTimeBase(snapshot.start, () => buildScen(reviewInput)))
  const history = () => {
    situation ??= situationFromScenario(scenOf(), scenOf().meta?.weatherForecastAtDecision)
    return searchMemory(memoryDir(root), { situation, asOf: snapshot.start })
  }
  server.registerTool('load_snapshot', { description: '이번 실행의 계획 입력을 고정합니다.' }, async () => {
    snapshot = input.request
    return reply({ start: snapshot.start })
  })
  server.registerTool('prepare_rates', { description: '고정한 입력으로 배·부두별 하역 속도를 준비합니다.' }, async () => {
    ;({ rates, reviewInput } = await prepare(root, input.file, snapshot, signal))
    return reply({ reused: rates === null })
  })
  server.registerTool('submit_plan', { description: '후보 하나를 엔진에 비동기로 접수합니다.', inputSchema: { slot: z.enum(['A', 'B', 'C']) } }, async ({ slot }) => {
    const preset = presets[slot]
    candidate = { slot, preset, request: requestFor(snapshot, preset) }
    if (candidate.request.params.shifting?.vessel_buffer && !snapshot.vessels.some(v => v.arrival_buffer_h != null && Object.keys(v.work_buffer_h ?? {}).length)) {
      candidate.reason = '배별 도착·작업 버퍼가 없습니다.'
      return reply({ skipped: true })
    }
    // 접수 중 취소되더라도 응답으로 받은 작업 ID를 확인한 뒤 엔진에 DELETE를 보낸다.
    job = await api('engine', '/plan-jobs', 'POST', candidate.request, undefined, `${run.id}:${slot}`)
    if (!job.data.job_id) throw Error('엔진 작업 ID가 없습니다.')
    return reply({ job_id: job.data.job_id, wait: activeJob(job.data) ? job.retry : 0 })
  })
  server.registerTool('get_plan_job', { description: '현재 엔진 작업의 상태 또는 최종 결과를 확인합니다.' }, async () => {
    if (activeJob(job.data)) job = await api('engine', `/plan-jobs/${encodeURIComponent(job.data.job_id)}`, 'GET', undefined, signal)
    if (activeJob(job.data)) return reply({ wait: job.retry })
    if (job.data.status !== 'SUCCEEDED' || !job.data.result) throw Error(job.data.error?.detail ?? `엔진 작업 종료: ${job.data.status}`)
    candidate.response = job.data.result
    return reply({ wait: 0, planned: Boolean(candidate.response.plan) })
  })
  server.registerTool('evaluate_risks', { description: '후보를 계산한 엔진 요청·응답과 하역 속도로 리스크를 평가합니다.' }, async () => {
    const { data } = await api('risk', '/risks', 'POST', { plan_request: candidate.request, plan_response: candidate.response, rates }, signal)
    candidate.risk = { state: 'done', data, error: null }
    return reply({ counts: data.counts })
  })
  server.registerTool('select_b_strategy', { description: 'Strategy Agent가 후보 A 결과를 조회해 B 전략을 고릅니다. 실패하면 규칙으로 돌아갑니다.' }, async () => {
    presets.B = await selectBStrategy({ snapshot, responseA: candidate.response, riskA: candidate.risk, signal, history })
    return reply({ strategy: presets.B.selection.strategy, source: presets.B.selection.source })
  })
  server.registerTool('review_candidates', { description: '이번 후보의 산출 근거와 유사 과거 모의 사례를 연결합니다.' }, async () => {
    let index
    try {
      const data = JSON.parse(await readFile(join(root, 'public', 'data', 'precedent-index.json'), { signal }))
      if ([1, 2].includes(data.formatVersion) && Array.isArray(data.cases)) index = data
    } catch {
      signal.throwIfAborted()
    }
    return reply(reviewCandidates(index, reviewInput, run.results))
  })
  server.registerTool('brief_candidates', { description: 'Review Agent가 브리핑을 쓰고, 추천 에이전트가 유사 사례를 바탕으로 후보 한 개를 검토합니다.' }, async () => {
    const [briefing, recommendation] = await Promise.all([
      briefCandidates({ results: run.results, review: run.review, asOf: snapshot.start, signal, history,
        notified: input.notified ?? null, tankOf: (vid) => scenOf().vessels.find(v => v.id === vid)?.tank ?? null }),
      recommendCandidate({ results: run.results, review: run.review, signal }),
    ])
    return reply({ briefing, recommendation })
  })
  server.registerTool('cancel_plan_job', { description: '긴 계산을 엔진에서 취소합니다.' }, async () => {
    await api('engine', `/plan-jobs/${encodeURIComponent(job.data.job_id)}`, 'DELETE')
    return reply({ cancelled: true })
  })
  const call = async (name, args, slot, cleanup = false) => {
    if (!cleanup) signal.throwIfAborted()
    run.step = name
    run.slot = slot ?? null
    const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 125_000 })
    if (result.isError) throw Error(result.content[0]?.text ?? `${name} 실패`)
    return result.structuredContent
  }
  let endpointError
  try {
    await server.connect(serverTransport)
    await client.connect(clientTransport)
    await call('load_snapshot')
    await call('prepare_rates')
    for (const slot of ['A', 'B', 'C']) {
      signal.throwIfAborted()
      if (!presets[slot]) {
        run.results.push({ slot, reason: 'depends_on_a' })
        continue
      }
      job = null
      candidate = null
      try {
        const accepted = await call('submit_plan', { slot }, slot)
        if (!accepted.skipped) {
          let wait = accepted.wait
          let status
          do {
            if (wait) {
              run.step = 'get_plan_job'
              await delay(wait * 1000, undefined, { signal })
            }
            status = await call('get_plan_job', undefined, slot)
            wait = status.wait
          } while (wait)
          if (status.planned) {
            try { await call('evaluate_risks', undefined, slot) }
            catch (e) { candidate.risk = { state: 'error', data: null, error: e.message } }
            signal.throwIfAborted()
            if (slot === 'A') await call('select_b_strategy', undefined, 'B')
          } else if (candidate.response.notes?.length) candidate.reason = candidate.response.notes.join(' · ')
        }
      } catch (e) {
        if (activeJob(job?.data)) throw e // 엔진 작업 종료가 확인되지 않았으면 다음 후보를 제출하지 않는다.
        signal.throwIfAborted()
        candidate = { ...candidate, slot, reason: e.message }
      }
      run.results.push(candidate)
    }
    run.review = await call('review_candidates')
    const { briefing, recommendation } = await call('brief_candidates')
    run.briefing = briefing
    run.review.recommendation = recommendation
    run.status = 'done'
  } catch (e) {
    endpointError = e
  } finally {
    if (activeJob(job?.data)) {
      try { await call('cancel_plan_job', undefined, run.slot, true) }
      catch (e) { run.error = `엔진 작업 취소를 확인하지 못했습니다: ${e.message}` }
    }
    if (run.error || endpointError && !signal.aborted) {
      run.status = 'error'
      run.error ??= endpointError.message
    } else if (signal.aborted) run.status = 'cancelled'
    run.finishedAt = Date.now()
    await client.close()
    await server.close()
  }
}

/** 과거 재생: 판단 기록의 데이터셋 파일에 든 실제 접안 기록과 관측 기상을 실적으로 쓴다. */
async function feedbackFor(root, record, signal) {
  const file = record.scenarioId.split('@')[0]
  if (!/^[\w-]+$/.test(file)) throw Object.assign(Error('데이터셋 이름이 올바르지 않습니다.'), { status: 400 })
  const source = JSON.parse(await readFile(join(root, 'public', 'data', `${file}.json`), { signal }))
  const vesselRef = await readFile(join(root, 'public', 'data', 'vessel-ref.json'), { signal }).then(JSON.parse, () => ({}))
  return buildFeedback({ record, request: source.request, vesselRef, signal })
}

export function optimizationAgent() {
  const runs = new Map()
  const install = ({ middlewares, config }) => {
    middlewares.use('/optimization-runs', route(config.root))
    middlewares.use('/decision-records', memoryRoute(config.root, (record, signal) => feedbackFor(config.root, record, signal)))
  }
  const route = (root) => async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const id = url.pathname.slice(1)
    if (!runId.safeParse(id).success) return json(res, 404, { error: '실행을 찾을 수 없습니다.' })
    if (req.headers['sec-fetch-site'] === 'cross-site') return json(res, 403, { error: '같은 사이트에서 호출해야 합니다.' })
    if (req.method === 'POST') {
      if (runs.has(id)) return json(res, 202, { id })
      if (!req.headers['content-type']?.startsWith('application/json')) return json(res, 415, { error: 'JSON 요청이 필요합니다.' })
      let input
      try { input = inputSchema.parse(await readBody(req)) }
      catch (e) { return json(res, 400, { error: `최적화 입력 오류: ${e.message}` }) }
      if (runs.has(id)) return json(res, 202, { id })
      if ([...runs.values()].some(r => r.status === 'running')) return json(res, 409, { error: '다른 최적화가 진행 중입니다.' })
      for (const [key, r] of runs) if (Date.now() - r.finishedAt > ttl || runs.size >= 8) runs.delete(key)
      const run = { id, status: 'running', step: 'load_snapshot', slot: null, results: [], controller: new AbortController() }
      runs.set(id, run)
      void execute(run, input, root).catch(e => {
        run.status = 'error'
        run.error = e.message
        run.finishedAt = Date.now()
      })
      return json(res, 202, { id })
    }
    const run = runs.get(id)
    if (!run || Date.now() - run.finishedAt > ttl) {
      runs.delete(id)
      return json(res, 404, { error: '실행을 찾을 수 없습니다.' })
    }
    if (req.method === 'DELETE') {
      if (run.status === 'running') run.controller.abort()
      return json(res, 202, { id })
    }
    if (req.method !== 'GET') return json(res, 405, { error: '지원하지 않는 메서드입니다.' })
    const { status, step, slot, error, finishedAt, results, review, briefing } = run
    const from = Math.max(0, Number(url.searchParams.get('from')) || 0)
    return json(res, 200, { id, status, step, slot, error, finishedAt, review, briefing, results: results.slice(from) })
  }
  return { name: 'dmin-optimization-agent', configureServer: install, configurePreviewServer: install }
}
