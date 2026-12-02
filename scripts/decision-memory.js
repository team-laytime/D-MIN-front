// 판단 기록 저장소(Decision Memory)의 프로토타입. 백엔드가 같은 API(docs/decision-memory-api.md)로 대체한다.
// 기록 하나 = 파일 하나. 피드백은 사람이 검토(reviewed)한 것만 에이전트 검색에 쓴다.
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { compareSituations } from '../src/lib/precedentSituation.js'
import { json, readBody, rejectRequest } from './http.js'

const recordId = z.string().regex(/^[0-9a-f]{32}$/)
const recordSchema = z.looseObject({
  id: recordId, scope: z.string().min(1), scenarioId: z.string().min(1), asOf: z.iso.datetime({ offset: true }),
  planNo: z.number().int(), at: z.string(), who: z.string(), selectedSlot: z.string(), reason: z.string(),
  candidates: z.array(z.looseObject({ slot: z.string(), placements: z.array(z.looseObject({ vid: z.string() })) })).min(1),
  situation: z.looseObject({}).nullable().optional(),
})
const reviewSchema = z.object({ status: z.enum(['reviewed', 'rejected']), who: z.string().min(1).max(40), note: z.string().max(500).default('') })

export const memoryDir = (root) => process.env.DMIN_MEMORY_DIR || join(root, '.dmin', 'decision-memory')

async function writeRecord(dir, record) {
  await mkdir(dir, { recursive: true })
  const file = join(dir, `${record.id}.json`)
  await writeFile(`${file}.tmp`, JSON.stringify(record))
  await rename(`${file}.tmp`, file)
}

export async function readRecord(dir, id) {
  try { return JSON.parse(await readFile(join(dir, `${id}.json`), 'utf8')) }
  catch (e) { if (e.code === 'ENOENT') return null; throw e }
}

export async function listRecords(dir) {
  let files
  try { files = await readdir(dir) }
  catch (e) { if (e.code === 'ENOENT') return []; throw e }
  const records = await Promise.all(files.filter(f => /^[0-9a-f]{32}\.json$/.test(f)).map(f => readRecord(dir, f.slice(0, -5))))
  return records.filter(Boolean).sort((a, b) => b.asOf.localeCompare(a.asOf) || b.at.localeCompare(a.at))
}

/** 같은 ID를 다시 보내면 그대로 두고, 후보 버전(scope)이 다르면 거절한다. */
export async function saveRecord(dir, record) {
  const existing = await readRecord(dir, record.id)
  if (existing) {
    if (existing.scope !== record.scope) throw Object.assign(Error('같은 판단 ID의 후보 버전이 다릅니다.'), { status: 409 })
    return { record: existing, created: false }
  }
  const stored = { ...record, receivedAt: new Date().toISOString(), feedback: null }
  await writeRecord(dir, stored)
  return { record: stored, created: true }
}

const summaryOf = (r) => ({
  id: r.id, scenarioId: r.scenarioId, asOf: r.asOf, at: r.at, who: r.who, planNo: r.planNo, selectedSlot: r.selectedSlot,
  feedback: r.feedback ? { status: r.feedback.review?.status ?? 'draft', generatedAt: r.feedback.generatedAt } : null,
})

/**
 * 에이전트용 검색. 현재 기준 시각 이전에 판단했고 실적까지 그 전에 확인된, 사람이 검토한 기록만 쓴다.
 * 유사도는 유사 사례 검색과 같은 상황 비교(compareSituations)를 쓰며 비용·선택은 순위에 넣지 않는다.
 */
export async function searchMemory(dir, { situation, asOf, limit = 3 }) {
  const now = Date.parse(asOf)
  const ranked = []
  for (const record of await listRecords(dir)) {
    const feedback = record.feedback
    if (feedback?.review?.status !== 'reviewed' || !record.situation || !feedback.deviations.observableBy) continue
    if (!(Date.parse(record.asOf) < now && Date.parse(feedback.deviations.observableBy) <= now)) continue
    const match = compareSituations(situation, record.situation)
    if (match) ranked.push({ record, match })
  }
  ranked.sort((a, b) => b.match.score - a.match.score || b.record.asOf.localeCompare(a.record.asOf))
  return {
    status: ranked.length ? 'matched' : 'no_match',
    note: '사람이 확정한 판단과 그 뒤 실적 편차입니다. 실적은 당시 실제 운영 결과이며, 정답 정책이 아니라 참고 근거입니다.',
    records: ranked.slice(0, limit).map(({ record, match }) => {
      const selected = record.candidates.find(c => c.slot === record.selectedSlot)
      const { summary } = record.feedback.deviations
      return {
        id: `memory:${record.id}`, as_of: record.asOf.slice(0, 10), similarity: Math.round(match.score * 100) / 100,
        common: match.common, differences: match.differences.map(d => `${d.label}: 과거 ${d.precedent}${d.unit ?? ''} → 현재 ${d.current}${d.unit ?? ''}`),
        selected_slot: record.selectedSlot, selected_strategy: selected?.displayPreset ?? null,
        b_strategy: record.agentEvidence?.selection ? { strategy: record.agentEvidence.selection.strategy, source: record.agentEvidence.selection.source } : null,
        reason: record.feedback.masked.reason, recheck: record.feedback.masked.recheck,
        deviation: { matched: summary.matched, planned: summary.planned, berth_changed: summary.berthChanged,
          etb_mean_abs_h: summary.etbMeanAbsMin == null ? null : Math.round(summary.etbMeanAbsMin / 6) / 10,
          etb_late_2h: summary.etbLate, stay_longer_2h: summary.stayLonger },
        lessons: (record.feedback.analysis?.lessons ?? []).filter(l => l.verified).map(l => l.text),
        change_from_previous: record.changeFromPrevious ? { level: record.changeFromPrevious.level, score: record.changeFromPrevious.score,
          changed_vessels: record.changeFromPrevious.changedVessels, resend: record.changeFromPrevious.resend.length } : null,
      }
    }),
  }
}

/** /decision-records 미들웨어. feedback(record)는 실적 비교와 분석을 만들어 돌려준다. */
export function memoryRoute(root, feedback) {
  return async (req, res) => {
    const dir = memoryDir(root)
    const url = new URL(req.url, 'http://localhost')
    const [id, action] = url.pathname.split('/').filter(Boolean)
    try {
      if (!id) {
        if (req.method === 'GET') {
          const scenarioId = url.searchParams.get('scenarioId')
          return json(res, 200, { records: (await listRecords(dir)).filter(r => !scenarioId || r.scenarioId === scenarioId).map(summaryOf) })
        }
        if (req.method !== 'POST') return json(res, 405, { error: '지원하지 않는 메서드입니다.' })
        if (rejectRequest(req, res, true)) return
        const parsed = recordSchema.safeParse(await readBody(req))
        if (!parsed.success) return json(res, 400, { error: `판단 기록 형식 오류: ${parsed.error.message}` })
        const { record, created } = await saveRecord(dir, parsed.data)
        return json(res, created ? 201 : 200, summaryOf(record))
      }
      if (!recordId.safeParse(id).success) return json(res, 404, { error: '판단 기록을 찾을 수 없습니다.' })
      const record = await readRecord(dir, id)
      if (!record) return json(res, 404, { error: '판단 기록을 찾을 수 없습니다.' })
      if (!action && req.method === 'GET') return json(res, 200, record)
      if (req.method !== 'POST' || !['feedback', 'review'].includes(action)) return json(res, 405, { error: '지원하지 않는 요청입니다.' })
      if (rejectRequest(req, res, action === 'review')) return
      if (action === 'feedback') {
        if (record.feedback?.review?.status === 'reviewed') return json(res, 409, { error: '검토를 마친 피드백은 다시 만들지 않습니다.' })
        const ctl = new AbortController()
        res.on('close', () => { if (!res.writableEnded) ctl.abort() })
        record.feedback = await feedback(record, ctl.signal)
        await writeRecord(dir, record)
        return json(res, 200, record)
      }
      if (!record.feedback) return json(res, 409, { error: '검토할 피드백이 없습니다.' })
      const parsed = reviewSchema.safeParse(await readBody(req))
      if (!parsed.success) return json(res, 400, { error: `검토 형식 오류: ${parsed.error.message}` })
      record.feedback.review = { ...parsed.data, at: new Date().toISOString() }
      await writeRecord(dir, record)
      return json(res, 200, record)
    } catch (e) {
      return json(res, e.status ?? 500, { error: e.message })
    }
  }
}
