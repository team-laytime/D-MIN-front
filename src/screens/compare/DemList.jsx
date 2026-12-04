import { Panel } from '../../ui/kit.jsx'
import { fmt, money } from '../../lib/time.js'
import { hm } from '../PlanGantt.jsx'

export default function DemList({ title, items, focusVid, onPick }) {
  const sum = items.reduce((s, x) => s + x.cents, 0)
  return (
    <Panel code="DEMURRAGE" title={title} desc={`${items.length}척 · ${money(sum)}`} pad={false}>
      {items.length === 0 ? <p className="cmp-none">체선이 생기는 선박이 없습니다.</p> : (
        <div className="cmp-scroll short">
          <table className="dt cmp-dem">
            <tbody>{items.map((x) => (
              <tr key={x.vid} className={`click ${focusVid === x.vid ? 'on' : ''}`} onClick={() => onPick(x.vid)}>
                <td><span className="strong">{x.name}</span><span className="tiny muted">{x.berth} · {fmt(x.etb)} 접안</span></td>
                <td className="r num"><span className="c-red">{money(x.cents)}</span>{x.min ? <span className="tiny muted">{hm(x.min)}</span> : null}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
