// 체선료 청구 검토(지불 담당) 순수 함수: 표시 · 고치기 적용(가짜 rerun) · 볼 것 순서 · 시나리오(가짜 규칙).
// 진짜 계산은 D-MIN-claim(src/claim/review.py · pipeline.py)이 한다. 여기 적용 · 시나리오는 목업용이고, 서버가 붙으면 demurrageApi.js가 서버 값을 그대로 넘긴다.
// 값 규칙: 시각은 KST "+09:00" ISO, 금액은 USD 센트 정수, 시간은 시간 단위 소수.

export const STATUS = {
  CLEAN: { label: '일치', tone: 'ok' },
  DISPUTED: { label: '쟁점 있음', tone: 'live' },
  NEEDS_REVIEW: { label: '확인 필요', tone: 'warn' },
  ERROR: { label: '대조 불가', tone: 'bad' },
}

export const RATIOS = [0, 0.5, 1]
export const RATE_FACTORS = [1, 0.5, 0]
export const PERCENTS = [0, 50, 100]

// 거절 코드 → 화면 문구
export const EDIT_ERROR = {
  'unknown op': '알 수 없는 고치기 종류',
  'unknown id': '없는 줄',
  'unknown field': '고칠 수 없는 칸',
  'bad time': '시각 형식이 틀렸거나 끝이 시작보다 앞섬',
  'bad ratio': '산입 비율은 0 · 0.5 · 1만 됩니다',
  'bad percent': '공제 비율은 0 · 50 · 100만 됩니다',
  'bad value': '값이 올바르지 않음',
  'duplicate id': '이미 있는 줄 번호',
  stale: '그사이 다른 사람이 같은 칸을 고침 — 지금 값을 보고 다시 고치세요',
  'not a deduction form': '공제형 청구서가 아님',
  'derived lines — edit deductions': '계산된 기간 줄은 고칠 수 없음 — 총 기간이나 공제 줄을 고치세요',
}

// 확인 필요 사유 코드 → 문구 (줄 review · extract.review · pipeline 코드)
export const REASON = {
  ocr_low: 'OCR 인식 낮음 · 원본 확인',
  llm: 'AI 판독 값',
  arith: '시각 차와 적힌 시간이 다름',
  gap: '앞 줄과 시각이 이어지지 않음',
  overlap: '앞 줄과 시각이 겹침',
  invoice_total_ocr: '청구서 합계 OCR 인식 낮음',
  sof_missing: 'SOF가 없어 대조할 수 없음',
  cp_rate_missing: '용선계약 체선료율을 찾지 못함',
  pair_vessel_name: '청구서와 SOF를 선박명으로만 짝지음',
  line_llm: 'AI가 읽은 줄이 있음',
}
export const FINDING = {
  START_BEFORE_NOR: 'NOR 전부터 기산',
  START_NO_NOTICE: 'NOR 없이 기산',
  SHIFT_COUNTED: '이동 시간 산입',
  SHIP_STOP_COUNTED: '선박 사유 정지 산입',
  WEATHER_HALF_NOT_APPLIED: '날씨 절반 미적용',
  AFTER_HOSE_OFF: '호스 분리 뒤 산입',
  RATE_ERROR: '요율 틀림',
  CONVERSION_ERROR: '단위 환산 틀림',
  RATE_FACTOR: '요율 배수 틀림',
}
export const NEGO = { PUMP_SLOW: '펌프 성능 미달', OWNER_DELAY: '선주 사유 대기' }
export const UNEXPLAINED = { gap: '청구에 없는 빈 시간' }
export const ITEM_KIND = { blocker: '대조 막힘', pairing: '문서 짝', extract: '추출 확인', unexplained: '설명 안 되는 시간', finding: '쟁점' }
// 받은 서류. 청구를 검토하려면 REQUIRED_DOCS가 다 있어야 한다(용선계약은 계약 담당 등록분과 연결).
export const DOC_KIND = { invoice: '청구서', laytime: 'laytime 계산서', sof: 'SOF', nor: 'NOR', lop: '항의서(LOP)' }
export const REQUIRED_DOCS = ['invoice', 'laytime', 'sof', 'nor']
export const RECEIPT_ERROR = { kind: '문서 종류 미확인', empty: '빈 파일 · 빈 본문', duplicate: '중복 등록', nomatch: '붙일 청구를 찾지 못함(선박명 · 청구 번호)', pool: '시연용 추출 결과 없음' }
/** 파일 이름 · 메일 본문으로 서류 종류 판정(목업). 서버가 붙으면 서버 판정을 쓴다. */
export function detectDoc(text) {
  const s = text.toLowerCase()
  const word = (w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(s) // 파일 이름의 _ 도 낱말 경계로
  if (word('sof') || s.includes('statement of facts')) return 'sof'
  if (word('nor') || s.includes('notice of readiness')) return 'nor'
  if (word('lop') || s.includes('protest')) return 'lop'
  if (/laytime/.test(s)) return 'laytime'
  if (/invoice|demurrage|claim|체선/.test(s)) return 'invoice'
  return null
}
export const reasonText = (code) => REASON[code] ?? FINDING[code] ?? UNEXPLAINED[code] ?? code

/** USD 센트 정수 → "USD 12,345.67". null은 '—' */
export function usd(cents) {
  if (cents == null) return '—'
  const a = Math.abs(cents)
  return `${cents < 0 ? '-' : ''}USD ${Math.floor(a / 100).toLocaleString('en-US')}.${String(a % 100).padStart(2, '0')}`
}
export const hoursText = (h) => (h == null ? '—' : `${Number(h.toFixed(2))}h`)

const fmt = (tz) => new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
const fmts = {}
/** ISO → 'YYYY-MM-DD HH:MM' (tz 기준, 기본 KST) */
export function timeText(iso, tz = 'Asia/Seoul') {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isFinite(d.getTime()) ? (fmts[tz] ??= fmt(tz)).format(d).replace(',', '') : '—'
}
const kstIso = (ms) => `${new Date(ms + 9 * 3600e3).toISOString().slice(0, 19)}+09:00`

/** 시각 입력: KST ISO 그대로, 또는 'YYYY-MM-DD HH:MM'을 항구 현지 시각(tz)으로 읽어 KST ISO로. 틀리면 null */
export function parseTime(s, tz) {
  if (typeof s !== 'string') return null
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?\+09:00$/.test(s)) return Number.isFinite(Date.parse(s)) ? kstIso(Date.parse(s)) : null
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s.trim())
  if (!m || +m[2] > 12 || +m[3] > 31 || +m[4] > 23 || +m[5] > 59) return null
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])
  // shortcut: 시간대 차이를 한 번만 맞춘다. 서머타임이 바뀌는 그 한 시간은 어긋날 수 있다(서버가 붙으면 서버가 읽는다).
  const local = Date.parse(timeText(new Date(guess).toISOString(), tz).replace(' ', 'T') + 'Z')
  return kstIso(guess - (local - guess))
}

const H = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 36e3) / 100
const r2 = (x) => Math.round(x * 100) / 100
const LINE_FIELDS = ['start', 'end', 'counted_ratio', 'rate_factor', 'hours', 'hours_counted', 'description']
const ITEM_FIELDS = ['start', 'end', 'hours', 'percent', 'rate_factor', 'description', 'kind']
const GROSS_FIELDS = ['start', 'end', 'hours']
const TOTAL_FIELDS = ['laytime_start', 'laytime_end', 'used_h', 'allowance_h', 'over_h', 'billed_h', 'rate_per_day_cents', 'amount_cents']

// 칸 하나에 값 넣기. 실패하면 거절 코드를 돌려준다. obj는 이미 복사본.
function setField(obj, field, to, tz) {
  if (field === 'start' || field === 'end' || field === 'laytime_start' || field === 'laytime_end') {
    const v = parseTime(to, tz)
    if (!v) return 'bad time'
    const next = { ...obj, [field]: v }
    if (next.start && next.end && Date.parse(next.end) < Date.parse(next.start)) return 'bad time'
    obj[field] = v
    if ((field === 'start' || field === 'end') && obj.start && obj.end) obj.hours = H(obj.start, obj.end)
    return null
  }
  if (field === 'counted_ratio') { if (!RATIOS.includes(to)) return 'bad ratio'; obj[field] = to; return null }
  if (field === 'rate_factor') { if (!RATE_FACTORS.includes(to)) return 'bad value'; obj[field] = to; return null }
  if (field === 'percent') { if (!PERCENTS.includes(to)) return 'bad percent'; obj[field] = to; return null }
  if (field === 'description') { if (typeof to !== 'string') return 'bad value'; obj[field] = to; return null }
  if (field === 'kind') { if (!['deduction', 'addition'].includes(to)) return 'bad value'; obj[field] = to; return null }
  if (typeof to !== 'number' || !Number.isFinite(to) || (to < 0 && field !== 'hours_counted')) return 'bad value'
  obj[field] = field.endsWith('_cents') ? Math.round(to) : to
  if (field === 'hours_counted') obj.counted_manual = true // 사람이 넣은 산입 시간은 다시 계산하지 않는다
  return null
}
const same = (a, b, tz) => a === b || (typeof b === 'string' && parseTime(b, tz) != null && parseTime(b, tz) === a)

/**
 * 가짜 rerun: 원래 추출에 고치기 목록 전체를 차례로 적용한다. 원래 추출은 건드리지 않는다.
 * 거절은 예외가 아니라 기록: log[i] = {...edit, applied, error, before}
 */
export function applyEdits(original, edits) {
  const ex = structuredClone(original)
  const tz = ex.port_tz
  const ded = ex.deduction_form
  const log = edits.map((e) => {
    const out = (error, before = null) => ({ ...e, applied: !error, error: error ?? null, before })
    const dedOps = ['set_item', 'add_item', 'delete_item', 'set_gross']
    if (dedOps.includes(e.op) && !ded) return out('not a deduction form')
    if (ded && ['set_line', 'add_line', 'delete_line'].includes(e.op)) return out('derived lines — edit deductions')
    if (e.op === 'set_line' || e.op === 'set_item' || e.op === 'set_gross') {
      const list = e.op === 'set_line' ? ex.claim_lines : ded?.items
      const target = e.op === 'set_gross' ? ded.gross : list.find((l) => l.id === e.id)
      if (!target) return out('unknown id')
      const fields = e.op === 'set_line' ? LINE_FIELDS : e.op === 'set_item' ? ITEM_FIELDS : GROSS_FIELDS
      if (!fields.includes(e.field)) return out('unknown field')
      const before = target[e.field]
      if ('from' in e && !same(before, e.from, tz)) return out('stale', before)
      const copy = { ...target }
      const err = setField(copy, e.field, e.to, tz)
      if (err) return out(err, before)
      Object.assign(target, copy)
      return out(null, before)
    }
    if (e.op === 'add_line' || e.op === 'add_item') {
      const list = e.op === 'add_line' ? ex.claim_lines : ded.items
      const to = e.to ?? {}
      if (!to.id) return out('bad value')
      if (list.some((l) => l.id === to.id)) return out('duplicate id')
      const row = e.op === 'add_line'
        ? { counted_ratio: 1, rate_factor: 1, description: '', quote: null, page: null, arith_mismatch: false, review: [], ...to, source: 'human', line_no: Math.max(0, ...list.map((l) => l.line_no)) + 1 }
        : { kind: 'deduction', percent: 100, rate_factor: 1, description: '', quote: null, page: null, review: [], ...to, source: 'human' }
      for (const f of ['start', 'end']) {
        if (row[f] == null) return out('bad time')
        const v = parseTime(row[f], tz)
        if (!v) return out('bad time')
        row[f] = v
      }
      if (Date.parse(row.end) < Date.parse(row.start)) return out('bad time')
      if (e.op === 'add_line' && !RATIOS.includes(row.counted_ratio)) return out('bad ratio')
      if (e.op === 'add_item' && !PERCENTS.includes(row.percent)) return out('bad percent')
      if (!RATE_FACTORS.includes(row.rate_factor)) return out('bad value')
      row.hours ??= H(row.start, row.end)
      list.push(row)
      return out(null)
    }
    if (e.op === 'delete_line' || e.op === 'delete_item') {
      const key = e.op === 'delete_line' ? 'claim_lines' : 'items'
      const owner = e.op === 'delete_line' ? ex : ded
      const before = owner[key].find((l) => l.id === e.id)
      if (!before) return out('unknown id')
      owner[key] = owner[key].filter((l) => l.id !== e.id)
      return out(null, before)
    }
    if (e.op === 'set_total') {
      if (!TOTAL_FIELDS.includes(e.field)) return out('unknown field')
      const before = ex.claim_totals[e.field]
      if ('from' in e && !same(before, e.from, tz)) return out('stale', before)
      const copy = { ...ex.claim_totals }
      const err = setField(copy, e.field, e.to, tz)
      if (err) return out(err, before)
      ex.claim_totals = copy
      return out(null, before)
    }
    if (e.op === 'confirm') {
      const row = ded ? (e.id === 'gross' ? ded.gross : ded.items.find((l) => l.id === e.id)) : ex.claim_lines.find((l) => l.id === e.id)
      if (row) { const before = row.review ?? []; row.review = []; row.confirmed = true; return out(null, before) }
      if (ex.review.includes(e.id)) { ex.review = ex.review.filter((x) => x !== e.id); return out(null, e.id) }
      return out('unknown id')
    }
    return out('unknown op')
  })
  return { extract: recompute(ex), log }
}

// 고친 뒤 계산된 칸 · 점검 다시: 산입 시간, 공제형 기간 줄 · 순시간, 이어짐 · 산식 · 합계 점검
function recompute(ex) {
  const ded = ex.deduction_form
  if (ded) {
    const g = ded.gross
    ded.net_hours = r2(g.hours + ded.items.reduce((n, it) => n + (it.kind === 'deduction' ? -1 : 1) * it.hours * it.percent / 100, 0))
    ex.claim_lines = [
      { id: 'g1', line_no: 1, start: g.start, end: g.end, description: 'Total time (gross)', counted_ratio: 1, rate_factor: 1, hours: g.hours, hours_counted: g.hours, quote: g.quote, page: g.page, arith_mismatch: false, review: [], derived: true, source_id: 'gross' },
      ...ded.items.map((it, i) => ({ id: `g${i + 2}`, line_no: i + 2, start: it.start, end: it.end, description: it.description, counted_ratio: it.percent / 100, rate_factor: it.rate_factor,
        hours: it.hours, hours_counted: r2((it.kind === 'deduction' ? -1 : 1) * it.hours * it.percent / 100), quote: it.quote, page: it.page, arith_mismatch: false, review: [], derived: true, source_id: it.id })),
    ]
  } else {
    ex.claim_lines.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.line_no - b.line_no)
    for (const l of ex.claim_lines) {
      if (!l.counted_manual) l.hours_counted = r2(l.hours * l.counted_ratio)
      l.arith_mismatch = Math.abs(l.hours - H(l.start, l.end)) > 0.01
      if (!l.arith_mismatch) l.review = (l.review ?? []).filter((x) => x !== 'arith')
    }
  }
  const lines = ex.claim_lines
  const used = ded ? ded.net_hours : r2(lines.reduce((n, l) => n + l.hours_counted, 0))
  ex.checks = {
    ...ex.checks,
    lines_ok: lines.every((l) => !l.arith_mismatch),
    continuity_ok: ded ? true : lines.every((l, i) => i === 0 || l.start === lines[i - 1].end),
    totals_ok: Math.abs(used - ex.claim_totals.used_h) < 0.01,
  }
  return ex
}

const ORDER = ['blocker', 'pairing', 'extract', 'unexplained', 'finding']
/** 볼 것 목록(서버 items(run)과 같은 꼴, 중요한 순서). 목업에서는 run에서 만든다. */
export function itemsOf(run) {
  const ex = run.extract
  const ded = ex.deduction_form
  const lineId = (no) => ex.claim_lines.find((l) => l.line_no === no)
  const out = [
    ...run.pipeline.blockers.map((reason) => ({ kind: 'blocker', reason })),
    ...run.pipeline.warnings.filter((w) => w.startsWith('pair_')).map((reason) => ({ kind: 'pairing', reason })),
    ...(ded ? [{ ...ded.gross, id: 'gross' }, ...ded.items] : ex.claim_lines).flatMap((l) => (l.review ?? []).map((reason) => ({ kind: 'extract', reason, id: l.id, page: l.page, quote: l.quote }))),
    ...ex.review.map((reason) => ({ kind: 'extract', reason, id: reason })),
    ...run.reconcile.unexplained.map((u) => ({ kind: 'unexplained', reason: u.kind, id: lineId(u.line_nos[0])?.id, hours: u.hours, page: lineId(u.line_nos[0])?.page })),
    ...[...run.reconcile.findings].sort((a, b) => b.amount_impact_cents - a.amount_impact_cents).map((f) => {
      const l = lineId(f.line_nos[0])
      return { kind: 'finding', reason: f.type, id: l?.id, page: l?.page, quote: l?.quote, hours: f.hours_diff, amount_impact_cents: f.amount_impact_cents }
    }),
  ]
  return out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
}

export const negoKey = (p) => `${p.doc_id}#${p.seq}`
export const DEFAULT_CHOICES = { concede: [], claim_nego: [] }

/**
 * 가짜 scenario: 서버 scenario()와 같은 꼴을 돌려준다. 목업 규칙(진짜 규칙은 D-MIN-claim):
 *   amount = 재계산 + 양보한 쟁점 영향 − 주장한 감액 후보
 *   undisputed = amount − 설명 안 되는 시간 몫(먼저 내지 않는다)
 *   exposure = 선주가 덜 청구한 몫(under_claims) 합 — 나중에 늘릴 수 있음, 지급 기준 아님
 */
export function scenarioOf(run, choices = DEFAULT_CHOICES) {
  const rc = run.reconcile
  const rec = rc.recalculated
  const base = { claimed_cents: rc.claimed.amount_cents, recalculated_cents: rec.amount_cents, used_h: rec.used_h, over_h: rec.over_h, laytime_expiry: rec.laytime_expiry, choices }
  if (rc.status === 'ERROR' || rec.amount_cents == null) {
    return { ...base, amount_cents: null, undisputed_cents: null, exposure_cents: null, per_item: [], notes: ['대조가 끝나지 않아 금액을 낼 수 없습니다: ' + run.pipeline.blockers.map(reasonText).join(', ')] }
  }
  const rate = rec.rate_per_day_cents
  const conceded = rc.findings.filter((f) => choices.concede.includes(f.type))
  const claimed = rc.nego_points.filter((p) => choices.claim_nego.includes(negoKey(p)))
  const amount = rec.amount_cents + conceded.reduce((n, f) => n + f.amount_impact_cents, 0) - claimed.reduce((n, p) => n + (p.reduce_cents ?? 0), 0)
  const held = Math.round(rc.unexplained.reduce((n, u) => n + u.hours, 0) / 24 * rate)
  const notes = [
    ...rc.findings.filter((f) => f.depends_on && !choices.concede.includes(f.type)).map((f) => `${FINDING[f.type] ?? f.type}: ${f.depends_on} 전까지 바뀔 수 있습니다`),
    ...claimed.filter((p) => p.strength !== '강').map((p) => `${NEGO[p.kind] ?? p.kind}: 근거가 약한 감액 후보입니다`),
    ...(rc.under_claims.length ? ['선주가 덜 청구한 몫이 있습니다(노출 금액). 지급 기준에는 넣지 않습니다'] : []),
  ]
  return {
    ...base,
    amount_cents: Math.max(0, amount),
    undisputed_cents: Math.max(0, amount - held),
    exposure_cents: rc.under_claims.reduce((n, u) => n + u.amount_cents, 0),
    per_item: [
      ...rc.findings.map((f) => ({ key: f.type, amount_impact_cents_alone: choices.concede.includes(f.type) ? -f.amount_impact_cents : f.amount_impact_cents })),
      ...rc.nego_points.map((p) => ({ key: negoKey(p), amount_impact_cents_alone: choices.claim_nego.includes(negoKey(p)) ? (p.reduce_cents ?? 0) : -(p.reduce_cents ?? 0) })),
    ],
    notes,
  }
}
