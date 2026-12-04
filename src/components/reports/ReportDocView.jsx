import { money, fmt, fmtDur } from "../../utils/time.js";
import TotalChart from "./TotalChart.jsx";
import VesselChart from "./VesselChart.jsx";
import VesselLink from "./VesselLink.jsx";
import St from "../common/St.jsx";
import { riskTone } from "../../utils/views/kit.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./reports.module.css";
function ReportDocView({
  m,
  onVessel,
  sel
}) {
  const cx = useCssClassNames([styles]);
  return <article className={cx("rpt-doc")}>
      <header className={cx("rpt-doc-head")}>
        <h1>울산 부두 접안 계획 후보안 비교 보고 ({m.period})</h1>
        <p className={cx("small muted")}>{m.status}, 담당자 검토용</p>
      </header>

      <section>
        <h2><span className={cx("num")}>1</span>결론</h2>
        <p>{m.confirmed ? '확정한' : '선택한'} 안은 {sel.label}({sel.preset?.label ?? '-'})입니다. 총 예상 체선료는 <b className={cx("num")}>{money(sel.total)}</b>이며,{' '}
          {sel.extra ? <>최저안({m.best.label}) <span className={cx("num")}>{money(m.best.total)}</span>보다 <b className={cx("num")}>{money(sel.extra)}</b>({sel.extraPct}%) 많습니다.</> : '세 후보 중 가장 낮습니다.'}</p>
        <div className={cx(`rpt-judgment-quote ${m.judgment ? '' : 'empty'}`)}>
          <span className={cx("rpt-quote-label tiny")}>판단근거</span>
          <p>{m.judgment || '확정할 때 적은 판단근거가 여기에 들어갑니다.'}</p>
        </div>
      </section>

      <section>
        <h2><span className={cx("num")}>2</span>후보 비교</h2>
        <table className={cx("dt rpt-table")}>
          <thead><tr><th>안</th><th>무엇을 바꾼 안</th><th className={cx("r")}>총 예상 체선료</th><th className={cx("r")}>최저안 대비</th><th className={cx("r")}>체선</th><th className={cx("r")}>야간 접안</th><th className={cx("r")}>남은 리스크</th></tr></thead>
          <tbody>{m.items.map(it => <tr key={it.id} className={cx(it.id === sel.id ? 'on' : '')}>
              <td className={cx("strong")}>{it.label}{it.id === sel.id && <span className={cx("chip accent rpt-sel")}>선택</span>}</td>
              <td className={cx("small")}>{it.preset?.label}<br /><span className={cx("muted")}>{it.preset?.desc}</span></td>
              <td className={cx("r num")}>{money(it.total)}</td>
              <td className={cx(`r num ${it.extra ? '' : 'c-green'}`)}>{it.extra ? `+${money(it.extra)} (+${it.extraPct}%)` : '가장 낮음'}</td>
              <td className={cx("r num")}>{it.dem}척</td>
              <td className={cx("r num")}>{it.night}척</td>
              <td className={cx("r num")}>{it.active.length}건</td>
            </tr>)}</tbody>
        </table>
        <div className={cx("rpt-charts")}>
          <figure className={cx("rpt-figure")}>
            <figcaption className={cx("rpt-fig-title small strong")}>안별 총 예상 체선료</figcaption>
            <TotalChart rows={m.totals} selId={sel.id} />
          </figure>
          <div>
            <p className={cx("rpt-fig-title small strong")}>체선료가 큰 선박 상위 {m.perVessel.length}척 (후보 비교)</p>
            <VesselChart rows={m.perVessel} series={m.series} selId={sel.id} />
          </div>
        </div>
      </section>

      <section>
        <h2><span className={cx("num")}>3</span>{sel.label} 선박별 체선료 상위</h2>
        <p className={cx("small muted")}>체선이 생기는 선박 {m.demCount}척 중 큰 순서 {m.top.length}척</p>
        {m.top.length ? <table className={cx("dt rpt-table")}>
            <thead><tr><th>선박</th><th>화물</th><th>선석</th><th>접안</th><th className={cx("r")}>초과 시간</th><th className={cx("r")}>기상 공제</th><th className={cx("r")}>체선료</th></tr></thead>
            <tbody>{m.top.map(r => <tr key={r.vid}><td><VesselLink simId={sel.id} vid={r.vid} name={r.name} onVessel={onVessel} /></td><td className={cx("small")}>{r.product}, {r.dir}</td><td>{r.berth}</td><td className={cx("num")}>{fmt(r.etb)}</td>
                <td className={cx("r num")}>{fmtDur(r.excessMin)}</td><td className={cx("r num")}>{r.weatherMin ? fmtDur(r.weatherMin) : '-'}</td><td className={cx("r num c-red")}>{money(r.cents)}</td></tr>)}</tbody>
          </table> : <p className={cx("small")}>체선이 생기는 선박이 없습니다.</p>}
      </section>


      <section>
        <h2><span className={cx("num")}>4</span>남은 리스크</h2>
        <p className={cx("rpt-sub tiny")}>공통 (어느 안을 골라도 남음)</p>
        {m.common.length ? <ul className={cx("rpt-common")}>{m.common.map(c => <li key={c.key}>
              <div className={cx("rpt-common-head")}><b>{c.label}</b>{c.per.map(p => <span key={p.id} className={cx("chip amber")}>{p.id} 해당</span>)}</div>
              <p className={cx("small")}>{c.per.find(p => p.id === sel.id)?.evidence}</p>
              <p className={cx("small")}><span className={cx("muted")}>대응</span> {c.alternative}</p>
            </li>)}</ul> : <p className={cx("small")}>없음</p>}
        {m.differing.length > 0 && <>
          <p className={cx("rpt-sub tiny")}>후보마다 갈림</p>
          <table className={cx("dt rpt-table")}>
            <thead><tr><th>리스크</th>{m.items.map(it => <th key={it.id}>{it.label}</th>)}</tr></thead>
            <tbody>{m.differing.map(d => <tr key={d.key}><td className={cx("strong")}>{d.label}</td>{d.per.map(p => <td key={p.id}><St tone={riskTone(p.state)}>{p.state}</St></td>)}</tr>)}</tbody>
          </table>
        </>}
      </section>

      <section className={cx("rpt-basis small muted")}>
        <h2>계산 기준</h2>
        <p>후보 구성</p>
        <ul className={cx("rpt-guide")}>{m.basis.presets.map(t => <li key={t}>{t}</li>)}</ul>
        <p>데이터: {m.basis.dataset}{m.basis.bundle ? ` (${m.basis.bundle})` : ''}, {m.basis.vessels}척, 선석 {m.basis.berths}곳. 계획 시각 {m.basis.start}, 계획 구간 끝 {m.basis.end}.</p>
        <p>후보는 A 기본 · B 상황형(탱크 · 풍속 중 리스크가 큰 쪽 대비) · C 도착 · 작업 지연 대비이며 A가 기본 선택입니다.</p>
      </section>
    </article>;
}
export default withStyles(ReportDocView, [styles]);
