// 「배치 결과」에서 지금 계산 중인 후보 탭을 고르면, 엔진이 풀이 도중 더 나은 계획을 찾을 때마다 배치 그림과 체선료가 바로 바뀐다.
//   끝난 후보 탭은 원래 배치 그림 그대로. 서버 GET /runs/{id}/live(RUN-06, 엔진 GET /live)를 POLL_MS마다 부른다.
//   엔진이 꺼 두었거나 지금 계산이 이 실행 것이 아니면(204) 「첫 배치를 찾는 중」만 보인다.
//   잠정 계획이라 확정 · 리스크에 쓰지 않는다(후보는 그 자리 계산이 끝나면 서버에서).
//   이전 결과가 보이지 않게: 서버가 이 실행 것만 주고, 화면은 이 후보(slot)일 때만 쓰며,
//   실행 · 후보가 바뀌면 컴포넌트를 새로 만든다(Compare에서 key).
//   성능: 숫자(체선료 · 탐색 회차)는 배치 그림과 따로 직접 바꾸고, 배치 그림은 GANTT_MS에 한 번까지만 바꾼다.
//   이 안에서는 막대 이동 애니메이션을 끈다(바로 바뀜). 후보 비교 화면의 배치 그림은 그대로.
import { memo, useEffect, useRef, useState } from 'react'
import { Icon } from '@blueprintjs/core'
import { useApp } from '../state/app.jsx'
import { liveSim, loadLive } from '../lib/serverPlan.js'
import { money } from '../lib/time.js'
import { SkelGantt } from '../ui/Skeleton.jsx'
import PlanGantt from './PlanGantt.jsx'

const POLL_MS = 500
const GANTT_MS = 250

/** 체선료: 새 값으로 0.4초 동안 굴러가고, 거래소 시세처럼 내리면 초록 · 오르면 빨강으로 번쩍이며 차이(▼ · ▲)를 잠깐 보인다 */
function FeeTicker({ cents }) {
  const el = useRef(null)
  const box = useRef(null)
  const delta = useRef(null)
  const from = useRef(cents)
  const prev = useRef(cents)
  useEffect(() => {
    const d = cents - prev.current
    prev.current = cents
    if (d !== 0 && box.current) { // 같은 효과를 연달아 다시 켜려면 클래스를 뗐다가 다시 붙인다
      const cls = d < 0 ? 'tick-down' : 'tick-up'
      box.current.classList.remove('tick-down', 'tick-up')
      void box.current.offsetWidth
      box.current.classList.add(cls)
      if (delta.current) delta.current.textContent = `${d < 0 ? '▼' : '▲'} ${money(Math.abs(d))}`
    }
    const a = from.current ?? cents, start = performance.now()
    let raf
    const step = (t) => {
      const k = Math.min(1, (t - start) / 400), e = 1 - (1 - k) ** 3
      const v = Math.round(a + (cents - a) * e)
      from.current = v
      if (el.current) el.current.textContent = money(v)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [cents])
  return (
    <span ref={box} className="live-ticker">
      <b ref={el} className="num live-fee-value">{money(cents)}</b>
      <span ref={delta} className="num live-tick-delta" />
    </span>
  )
}

/** 탐색 회차: 0부터 계산이 끝날 때까지 멈추지 않고 올라간다.
 *  엔진의 실제 누적 탐색 수(해를 찾을 때 · 단계가 끝날 때 옴)에 맞추고, 그 사이는 엔진이 잰 실제 탐색 속도(초당)로 이어 센다.
 *  추정이 실제보다 앞서 있으면 내리지 않고 거기서 이어 간다(줄지 않음) */
function SearchCounter({ total, rate, seq, counting }) {
  const el = useRef(null)
  const shown = useRef(0)
  const base = useRef({ total: 0, rate: 0, t: performance.now(), counting })
  useEffect(() => {
    const now = performance.now(), b = base.current
    // 이 후보 탭을 계산 도중에 열었으면 0부터 굴리지 않고 지금 값에서 바로 시작한다(앞 후보 값에 이어 더하는 것처럼 보이지 않게)
    if (shown.current === 0 && total > 0) shown.current = total
    const guess = b.total + (b.counting ? b.rate * (now - b.t) / 1000 : 0) // 지금까지 이어 센 값
    base.current = { total: Math.max(total, guess), rate: rate || b.rate, t: now, counting }
  }, [total, rate, seq, counting])
  useEffect(() => {
    let raf
    const step = (now) => {
      const b = base.current
      const target = b.total + (b.counting ? b.rate * Math.max(0, now - b.t) / 1000 : 0)
      const cur = shown.current
      if (target > cur) shown.current = cur + Math.max(1, (target - cur) * 0.25)
      if (el.current) el.current.textContent = Math.floor(shown.current).toLocaleString('en-US')
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <b ref={el} className="num live-count-value">0</b>
}

/** 경과 시간: 엔진 값 사이도 매끄럽게 */
function Elapsed({ seconds, counting }) {
  const el = useRef(null)
  const base = useRef({ s: seconds, t: performance.now() })
  useEffect(() => { base.current = { s: seconds, t: performance.now() } }, [seconds])
  useEffect(() => {
    if (!counting) return undefined
    const id = setInterval(() => {
      const b = base.current
      if (el.current) el.current.textContent = `${(b.s + (performance.now() - b.t) / 1000).toFixed(1)}초`
    }, 100)
    return () => clearInterval(id)
  }, [counting])
  return <span ref={el}>{seconds.toFixed(1)}초</span>
}

// 배치 그림은 sim이 바뀔 때만 다시 그린다(숫자 애니메이션과 무관)
const LiveGantt = memo(function LiveGantt({ sim, scen, range }) {
  return <PlanGantt sim={sim} scen={scen} range={range} focus={null} onFocus={noop} onOpenCard={noop} />
}, (a, b) => a.sim === b.sim)
const noop = () => {}

/**
 * 배치 결과 패널 본문(아직 안 끝난 후보 탭).
 * slot: 'A' | 'B' | 'C', computing: 이 후보를 지금 푸는 중인가(아니면 앞 후보를 기다리는 중), waitFor: 기다리는 후보 이름
 */
export default function LivePreview({ slot, computing, waitFor, runId: runIdProp }) {
  const { scen, result } = useApp()
  const runId = runIdProp ?? result.runId // 조건 반영이면 그 실행
  const [snap, setSnap] = useState(null)
  const [shownSim, setShownSim] = useState(null)
  const firstFee = useRef(null)
  const lastGantt = useRef(0)
  const mine = (d) => d?.slot === slot // 서버가 이 실행 것만 준다

  useEffect(() => {
    if (!computing || runId == null) return undefined
    let stop = false, timer
    const tick = async () => {
      try {
        const d = await loadLive(runId)
        if (!stop && mine(d)) setSnap((s) => (s?.seq === d.seq ? s : d))
      } catch { /* 실시간 진행을 못 받아도 계산에는 상관없다(다음에 다시) */ }
      if (!stop) timer = setTimeout(tick, POLL_MS)
    }
    tick()
    return () => { stop = true; clearTimeout(timer) }
  }, [computing, runId, slot]) // eslint-disable-line react-hooks/exhaustive-deps

  // 배치 그림은 GANTT_MS에 한 번까지만(너무 잦으면 버벅임). 마지막 것은 늦게라도 반영. 배정이 같은 값(누적만 바뀜)이면 그대로
  const vessels = snap?.vessels
  useEffect(() => {
    const sim = liveSim(snap, scen)
    if (!sim) return undefined
    const wait = Math.max(0, GANTT_MS - (Date.now() - lastGantt.current))
    const timer = setTimeout(() => { lastGantt.current = Date.now(); setShownSim(sim) }, wait)
    return () => clearTimeout(timer)
  }, [vessels, scen]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!computing) {
    return <div className="live-wait muted"><Icon icon="time" size={14} /> {waitFor ? `${waitFor} 계산이 끝나면 이어서 계산합니다` : '계산을 기다리는 중입니다'}</div>
  }
  const fee = snap?.totalDemurrageCents
  if (fee != null && firstFee.current == null) firstFee.current = fee
  const saved = fee != null ? firstFee.current - fee : 0
  const range = shownSim && { start: Math.floor(Math.min(0, ...shownSim.placements.map((p) => p.etb)) / 360) * 360, end: (scen.days ?? 3) * 1440 + 1440 }
  return (
    <div className="live-panel">
      <div className="live-fee">
        <div className="live-stat">
          <span className="live-fee-label">후보 {slot} 탐색 회차</span>
          <SearchCounter total={snap?.branches ?? 0} rate={snap?.branchesPerSecond ?? 0} seq={snap?.seq} counting />
        </div>
        <div className="live-stat">
          <span className="live-fee-label">예상 체선료</span>
          {fee != null ? <FeeTicker cents={fee} /> : <b className="num live-fee-value muted">—</b>}
          {saved > 0 && <span className="num live-fee-saved">처음보다 −{money(saved)}</span>}
        </div>
        <span className="live-meta num"><Icon icon="refresh" size={12} className="live-spin" /> 실시간 계산 · <Elapsed seconds={snap?.elapsedSeconds ?? 0} counting /></span>
      </div>
      {shownSim ? <LiveGantt sim={shownSim} scen={scen} range={range} />
        : <><div className="live-wait muted">첫 배치를 찾는 중입니다…</div><SkelGantt /></>}
    </div>
  )
}
