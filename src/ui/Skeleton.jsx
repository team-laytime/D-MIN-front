// 12-02 처음 불러오는 몇 초 동안 빈 화면 대신 실제 배치와 같은 자리에 회색 자리 표시(Blueprint 스켈레톤)를 깐다.
//   화면 구조(패널 · 제목)는 진짜 화면과 같은 클래스를 써서, 데이터가 오면 그 자리에 그대로 채워진 것처럼 보인다.
import { Classes } from '@blueprintjs/core'
import { Panel } from './kit.jsx'

/** 회색 막대 하나. w는 CSS 너비, h는 px */
export const Skel = ({ w = '100%', h = 12, style, className = '' }) => (
  <span aria-hidden className={`skel ${Classes.SKELETON} ${className}`} style={{ display: 'block', width: w, height: h, ...style }} />
)

// 줄마다 너비를 조금씩 달리해 글자처럼 보이게 한다(고정값이라 다시 그려도 흔들리지 않음)
const WIDTHS = ['92%', '74%', '86%', '63%', '80%', '70%', '88%', '58%']
const widthAt = (i) => WIDTHS[i % WIDTHS.length]

/** 표 모양: cols칸 × rows줄 */
export function SkelTable({ rows = 8, cols = 5, rowH = 30 }) {
  return (
    <div className="skel-table" aria-hidden>
      <div className="skel-trow head" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }, (_, c) => <Skel key={c} w="48%" h={10} />)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="skel-trow" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, height: rowH }}>
          {Array.from({ length: cols }, (_, c) => <Skel key={c} w={widthAt(r + c * 3)} h={11} />)}
        </div>
      ))}
    </div>
  )
}

/** 일정 막대 그림 모양: 줄마다 1~2개의 막대 */
export function SkelGantt({ lanes = 8 }) {
  return (
    <div className="skel-gantt" aria-hidden>
      <Skel h={14} w="100%" className="skel-axis" />
      {Array.from({ length: lanes }, (_, i) => (
        <div key={i} className="skel-lane">
          <Skel w={56} h={11} />
          <div className="skel-lane-track">
            <Skel h={16} w={`${18 + ((i * 7) % 22)}%`} style={{ marginLeft: `${(i * 13) % 40}%` }} />
            {i % 3 !== 2 && <Skel h={16} w={`${12 + ((i * 5) % 15)}%`} style={{ marginLeft: `${4 + ((i * 11) % 18)}%` }} />}
          </div>
        </div>
      ))}
    </div>
  )
}

/** 운영 현황(Home) 처음 불러올 때: 지도 · 입항 예정 · 시간 막대 · 접안 일정 자리 */
export function HomeSkeleton() {
  return (
    <div className="home-console" aria-busy="true" aria-label="데이터셋을 불러오는 중입니다">
      <div className="home-main v4">
        <Panel title="접안 현황" className="home-map-panel" bodyClass="home-map-body">
          <div className="home-top">
            <div className="home-map-stage"><Skel h="100%" className="skel-fill" /></div>
            <aside className="home-arrivals">
              <header className="home-arr-head"><span className="home-arr-title">입항 예정</span></header>
              <div className="home-arr-list">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="skel-card">
                    <Skel w={44} h={12} />
                    <div className="skel-card-text"><Skel w={widthAt(i)} h={12} /><Skel w={widthAt(i + 3)} h={10} /></div>
                  </div>
                ))}
              </div>
            </aside>
          </div>
          <div className="home-time-dock"><Skel w={67} h={28} /><Skel h={10} style={{ flex: 1 }} /></div>
          <section className="home-gantt">
            <header className="home-gantt-head"><span className="home-gantt-title">접안 일정</span></header>
            <div className="home-gantt-body"><SkelGantt lanes={9} /></div>
          </section>
        </Panel>
      </div>
    </div>
  )
}

/** 계획 조건 · 후보 비교처럼 패널이 쌓인 화면. panels: [제목, 줄 수 | 'gantt', 칸 수 | 막대 줄 수] */
export function StackSkeleton({ panels = [['', 10, 6]] }) {
  return (
    <div className="stack skel-stack" aria-busy="true" aria-label="데이터셋을 불러오는 중입니다">
      {panels.map(([title, rows, cols], i) => (
        <Panel key={i} title={title || undefined}>
          {rows === 'gantt' ? <SkelGantt lanes={cols} /> : <SkelTable rows={rows} cols={cols} />}
        </Panel>
      ))}
    </div>
  )
}
