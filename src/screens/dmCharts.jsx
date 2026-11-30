// 체선료 현황 그래프(SVG): 월별 선 그래프 · 쌓은 막대. 축 하나, 얇은 선(2px) · 8px 점, 막대 끝 4px 둥글게 · 조각 사이 2px 틈,
// 범례는 늘 위에, 선은 끝점에 이름(계열 2개). 마우스를 올리면 그 달 값(tooltip), 키보드로도 달마다 옮겨 간다.
// 색은 demurrage.css의 --s-* (어두운 · 밝은 테마 각각 검증한 값). 글자는 계열 색이 아니라 글자 색.
import { useLayoutEffect, useRef, useState } from 'react'

const H = 240
const PAD = { l: 64, r: 92, t: 12, b: 26 }

/** 센트 → 짧은 금액(축 · 끝점): USD 1.2M · USD 330K */
export const usdShort = (cents) => {
  const v = (cents ?? 0) / 100
  return v >= 1e6 ? `USD ${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : v >= 1e3 ? `USD ${Math.round(v / 1e3)}K` : `USD ${Math.round(v)}`
}
// 깔끔한 눈금: 최댓값 위로 1 · 2 · 2.5 · 5 × 10^n
function ticks(max) {
  if (!max) return [0, 1]
  const raw = max / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

// 그리는 폭 = 실제 칸 폭(글자가 늘어나지 않게 viewBox를 늘리지 않는다)
function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(640)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

function Frame({ labels, top, hover, setHover, children, tip, aria, onPick }) {
  const [ref, W] = useWidth()
  const ys = ticks(top)
  const maxY = ys[ys.length - 1]
  const x = (i) => PAD.l + ((W - PAD.l - PAD.r) * (i + 0.5)) / labels.length
  const y = (v) => PAD.t + (H - PAD.t - PAD.b) * (1 - v / maxY)
  const band = (W - PAD.l - PAD.r) / labels.length
  return (
    <div className="dm-chart" ref={ref} onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria}
        tabIndex={0} onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setHover((h) => Math.min(labels.length - 1, (h ?? -1) + 1))
          if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? labels.length) - 1))
          if (e.key === 'Escape') setHover(null)
          if (onPick && hover != null && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(hover) }
        }} onBlur={() => setHover(null)}>
        {ys.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="dm-grid" />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="dm-axis">{usdShort(v)}</text>
          </g>
        ))}
        {labels.map((l, i) => <text key={l} x={x(i)} y={H - 8} textAnchor="middle" className="dm-axis">{l}</text>)}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className="dm-cross" />}
        {children({ x, y, band })}
        {/* 맞히기 쉬운 영역: 표시보다 넓게 달마다 한 칸 */}
        {labels.map((l, i) => <rect key={l} x={x(i) - band / 2} y={PAD.t} width={band} height={H - PAD.t - PAD.b} fill="transparent" onMouseEnter={() => setHover(i)} onClick={onPick ? () => onPick(i) : undefined} style={onPick ? { cursor: 'pointer' } : undefined} />)}
      </svg>
      {hover != null && (
        <div className="dm-tip" style={{ left: `${(x(hover) / W) * 100}%` }} role="status">
          <b>{labels[hover]}</b>
          {tip(hover)}
        </div>
      )}
    </div>
  )
}

function Legend({ items }) {
  return <div className="dm-legend">{items.map((s) => <span key={s.label}><i style={{ background: s.color }} className={s.line ? 'line' : ''} />{s.label}</span>)}</div>
}

/** 월별 선 그래프. series = [{ label, color, values: cents[] }] (같은 단위 · 축 하나) */
export function LineChart({ labels, series, aria }) {
  const [hover, setHover] = useState(null)
  const top = Math.max(1, ...series.flatMap((s) => s.values))
  return (
    <>
      <Legend items={series.map((s) => ({ ...s, line: true }))} />
      <Frame labels={labels} top={top} hover={hover} setHover={setHover} aria={aria}
        tip={(i) => series.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label} <b className="num">{usdShort(s.values[i])}</b></span>)}>
        {({ x, y }) => {
          // 끝점 이름: 겹치면(14px 안) 위아래로 벌린다
          const last = labels.length - 1
          const ends = series.map((s, k) => ({ k, y: y(s.values[last]) })).sort((a, b) => a.y - b.y)
          for (let j = 1; j < ends.length; j++) if (ends[j].y - ends[j - 1].y < 14) ends[j].y = ends[j - 1].y + 14
          const endY = Object.fromEntries(ends.map((e) => [e.k, e.y]))
          return series.map((s, k) => (
            <g key={s.label}>
              <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />
              {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 4} fill={s.color} className="dm-dot" />)}
              <text x={x(last) + 10} y={endY[k] + 4} className="dm-end">{s.label}</text>
            </g>
          ))
        }}
      </Frame>
    </>
  )
}

/** 월별 쌓은 막대. parts = [{ label, color, values: cents[] }] 아래부터 쌓음. note(i) = 그 달 tooltip에 더할 말. onPick(i) = 막대를 고름, selected = 고른 막대 */
export function StackedBars({ labels, parts, aria, note, onPick, selected = null }) {
  const [hover, setHover] = useState(null)
  const totals = labels.map((_, i) => parts.reduce((n, p) => n + p.values[i], 0))
  const top = Math.max(1, ...totals)
  const GAP = 2
  return (
    <>
      <Legend items={parts} />
      <Frame labels={labels} top={top} hover={hover} setHover={setHover} aria={aria} onPick={onPick}
        tip={(i) => <>{parts.map((p) => <span key={p.label}><i style={{ background: p.color }} />{p.label} <b className="num">{usdShort(p.values[i])}</b></span>)}{note?.(i)}</>}>
        {({ x, y, band }) => labels.map((l, i) => {
          const bw = Math.min(32, band * 0.5)
          let base = 0
          const segs = parts.map((p) => { const s = { from: base, to: base + p.values[i], color: p.color }; base += p.values[i]; return s }).filter((s) => s.to > s.from)
          return (
            <g key={l} opacity={(selected ?? hover) == null || selected === i || hover === i ? 1 : 0.45}>
              {segs.map((s, k) => {
                const y0 = y(s.from) - (k ? GAP / 2 : 0)
                const y1 = y(s.to) + (k < segs.length - 1 ? GAP / 2 : 0)
                const h = Math.max(0, y0 - y1)
                const topSeg = k === segs.length - 1
                const r = topSeg ? Math.min(4, h) : 0
                // 위 끝만 4px 둥글게(바닥에 붙은 쪽은 각지게)
                return <path key={k} fill={s.color} d={`M${x(i) - bw / 2},${y0} V${y1 + r} Q${x(i) - bw / 2},${y1} ${x(i) - bw / 2 + r},${y1} H${x(i) + bw / 2 - r} Q${x(i) + bw / 2},${y1} ${x(i) + bw / 2},${y1 + r} V${y0} Z`} />
              })}
            </g>
          )
        })}
      </Frame>
    </>
  )
}
