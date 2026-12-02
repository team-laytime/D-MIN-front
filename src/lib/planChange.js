// 이미 통보한 확정안과 새 후보의 차이를 「다시 통보해야 하는 정도」로 잰다.
// 같은 선석에서 조금 늦어진 배는 영향이 작고, 다른 부두로 옮기거나 순서가 바뀌거나 크게 밀린 배는 영향이 크다.
// 받는 곳 규칙은 확정 통보 메일(mailGroups.js)과 같다: 부두 하역팀·입출항은 현재부터 24시간, 생산계획팀은 탱크 묶음, 지불 부서는 체선료.
import { pierName, pierOf } from './dataset.js'

export const RESEND_WINDOW_MIN = 24 * 60
// 가중치: 한 척에서 가장 큰 변경 하나를 쓰고, 현재부터 24시간 안에 걸치면 두 배(이미 받은 작업 지시가 바뀜)
export const CHANGE_WEIGHT = { added: 5, removed: 5, pier: 4, berth: 3, order: 3, shift2h: 2, shift1h: 1 }
export const CHANGE_LABEL = { added: '새로 들어옴', removed: '빠짐', pier: '다른 부두', berth: '같은 부두 다른 선석', order: '접안 순서', shift2h: '2시간 이상 이동', shift1h: '1~2시간 이동' }
const HIGH = 3

const demOf = (p) => (typeof p.dem === 'number' ? p.dem : p.dem?.cents ?? 0)
const predecessors = (placements) => {
  const byBerth = {}
  for (const p of [...placements].sort((a, b) => a.etb - b.etb)) (byBerth[p.bid] ??= []).push(p.vid)
  return new Map(Object.values(byBerth).flatMap((list) => list.map((vid, i) => [vid, list[i - 1] ?? null])))
}

/**
 * prev·next: [{vid, bid, etb, etu, dem}] 같은 기준 시각의 분 단위. tankOf(vid) → 탱크 묶음(생산계획팀 재통보용).
 * 반환: 점수, 수준(none·low·high), 다시 보낼 곳, 종류별 척수, 체선료 차이, 배별 변경(가중치 큰 순).
 */
export function planChange(prev, next, { now = 0, tankOf = () => null } = {}) {
  const before = new Map(prev.map((p) => [p.vid, p]))
  const after = new Map(next.map((p) => [p.vid, p]))
  const prevOrder = predecessors(prev), nextOrder = predecessors(next)
  const changes = []
  for (const vid of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(vid), b = after.get(vid)
    const kinds = []
    let shiftMin = null
    if (!a) kinds.push('added')
    else if (!b) kinds.push('removed')
    else {
      shiftMin = Math.max(Math.abs(b.etb - a.etb), Math.abs(b.etu - a.etu))
      if (pierOf(a.bid) !== pierOf(b.bid)) kinds.push('pier')
      else if (a.bid !== b.bid) kinds.push('berth')
      else if (prevOrder.get(vid) !== nextOrder.get(vid)) kinds.push('order')
      if (shiftMin >= 120) kinds.push('shift2h')
      else if (shiftMin >= 60) kinds.push('shift1h')
    }
    if (!kinds.length) continue
    const inWindow = Math.min(a?.etb ?? Infinity, b?.etb ?? Infinity) < now + RESEND_WINDOW_MIN
    const weight = Math.max(...kinds.map((k) => CHANGE_WEIGHT[k])) * (inWindow ? 2 : 1)
    changes.push({ vid, kinds, weight, inWindow, shiftMin,
      from: a ? { berth: a.bid, etb: a.etb, etu: a.etu } : null, to: b ? { berth: b.bid, etb: b.etb, etu: b.etu } : null })
  }
  changes.sort((x, y) => y.weight - x.weight || (x.from?.etb ?? x.to.etb) - (y.from?.etb ?? y.to.etb))

  // 다시 보낼 곳: 바뀐 배의 옛·새 부두 하역팀, 24시간 안 변경이면 입출항, 탱크 배가 2시간 이상 움직이거나 빠지고 들어오면 그 생산계획팀
  const resend = new Map()
  const add = (key, label) => resend.set(key, label)
  for (const c of changes) {
    for (const end of [c.from, c.to]) if (end) add(`P${pierOf(end.berth)}`, `${pierName(pierOf(end.berth))} 하역팀`)
    if (c.inWindow) add('PORT', '입출항 작업지시')
    const tank = tankOf(c.vid)
    if (tank && (c.kinds.includes('added') || c.kinds.includes('removed') || c.kinds.includes('shift2h'))) add(`T:${tank}`, `생산계획팀(${tank})`)
  }
  const demurrageDiffCents = next.reduce((s, p) => s + demOf(p), 0) - prev.reduce((s, p) => s + demOf(p), 0)
  if (demurrageDiffCents !== 0) add('PAY', '체선료 지불 부서')
  const count = (kind) => changes.filter((c) => c.kinds.includes(kind)).length
  const score = changes.reduce((s, c) => s + c.weight, 0)
  return {
    score, level: !changes.length ? 'none' : changes.some((c) => c.weight >= HIGH) ? 'high' : 'low',
    resend: [...resend].map(([key, label]) => ({ key, label })),
    counts: Object.fromEntries(Object.keys(CHANGE_WEIGHT).map((k) => [k, count(k)])),
    changedVessels: changes.length, demurrageDiffCents, changes,
  }
}
