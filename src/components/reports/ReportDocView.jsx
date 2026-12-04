import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import ReportFigure from "./primitives/ReportFigure.jsx";
import styled from "@emotion/styled";
import { money, fmt, fmtDur } from "../../utils/time.js";
import TotalChart from "./TotalChart.jsx";
import VesselChart from "./VesselChart.jsx";
import VesselLink from "./VesselLink.jsx";
import St from "../common/St.jsx";
import { riskTone } from "../../utils/views/kit.js";
function ReportDocView({
  m,
  onVessel,
  sel
}) {
  return <ReportDoc className={"rpt-doc"}>
      <ReportDocHead className={"rpt-doc-head"}>
        <h1>울산 부두 접안 계획 후보안 비교 보고 ({m.period})</h1>
        <p className={"small muted"}>{m.status}, 담당자 검토용</p>
      </ReportDocHead>

      <section>
        <h2><span className={"num"}>1</span>결론</h2>
        <p>{m.confirmed ? '확정한' : '선택한'} 안은 {sel.label}({sel.preset?.label ?? '-'})입니다. 총 예상 체선료는 <b className={"num"}>{money(sel.total)}</b>이며,{' '}
          {sel.extra ? <>최저안({m.best.label}) <span className={"num"}>{money(m.best.total)}</span>보다 <b className={"num"}>{money(sel.extra)}</b>({sel.extraPct}%) 많습니다.</> : '세 후보 중 가장 낮습니다.'}</p>
        <ReportJudgmentQuote className={`rpt-judgment-quote ${m.judgment ? '' : 'empty'}`}>
          <ReportQuoteLabel className={"rpt-quote-label tiny"}>판단근거</ReportQuoteLabel>
          <p>{m.judgment || '확정할 때 적은 판단근거가 여기에 들어갑니다.'}</p>
        </ReportJudgmentQuote>
      </section>

      <section>
        <h2><span className={"num"}>2</span>후보 비교</h2>
        <ReportTable className={"dt rpt-table"}>
          <thead><tr><th>안</th><th>무엇을 바꾼 안</th><th className={"r"}>총 예상 체선료</th><th className={"r"}>최저안 대비</th><th className={"r"}>체선</th><th className={"r"}>야간 접안</th><th className={"r"}>남은 리스크</th></tr></thead>
          <tbody>{m.items.map(it => <tr key={it.id} className={it.id === sel.id ? 'on' : ''}>
              <td className={"strong"}>{it.label}{it.id === sel.id && <ReportSel className={"chip accent rpt-sel"}>선택</ReportSel>}</td>
              <td className={"small"}>{it.preset?.label}<br /><span className={"muted"}>{it.preset?.desc}</span></td>
              <td className={"r num"}>{money(it.total)}</td>
              <td className={`r num ${it.extra ? '' : 'c-green'}`}>{it.extra ? `+${money(it.extra)} (+${it.extraPct}%)` : '가장 낮음'}</td>
              <td className={"r num"}>{it.dem}척</td>
              <td className={"r num"}>{it.night}척</td>
              <td className={"r num"}>{it.active.length}건</td>
            </tr>)}</tbody>
        </ReportTable>
        <ReportCharts className={"rpt-charts"}>
          <ReportFigure className={"rpt-figure"}>
            <ReportFigTitle className={"rpt-fig-title small strong"}>안별 총 예상 체선료</ReportFigTitle>
            <TotalChart rows={m.totals} selId={sel.id} />
          </ReportFigure>
          <div>
            <ReportFigTitleP className={"rpt-fig-title small strong"}>체선료가 큰 선박 상위 {m.perVessel.length}척 (후보 비교)</ReportFigTitleP>
            <VesselChart rows={m.perVessel} series={m.series} selId={sel.id} />
          </div>
        </ReportCharts>
      </section>

      <section>
        <h2><span className={"num"}>3</span>{sel.label} 선박별 체선료 상위</h2>
        <p className={"small muted"}>체선이 생기는 선박 {m.demCount}척 중 큰 순서 {m.top.length}척</p>
        {m.top.length ? <ReportTable className={"dt rpt-table"}>
            <thead><tr><th>선박</th><th>화물</th><th>선석</th><th>접안</th><th className={"r"}>초과 시간</th><th className={"r"}>기상 공제</th><th className={"r"}>체선료</th></tr></thead>
            <tbody>{m.top.map(r => <tr key={r.vid}><td><VesselLink simId={sel.id} vid={r.vid} name={r.name} onVessel={onVessel} /></td><td className={"small"}>{r.product}, {r.dir}</td><td>{r.berth}</td><td className={"num"}>{fmt(r.etb)}</td>
                <td className={"r num"}>{fmtDur(r.excessMin)}</td><td className={"r num"}>{r.weatherMin ? fmtDur(r.weatherMin) : '-'}</td><td className={"r num c-red"}>{money(r.cents)}</td></tr>)}</tbody>
          </ReportTable> : <p className={"small"}>체선이 생기는 선박이 없습니다.</p>}
      </section>


      <section>
        <h2><span className={"num"}>4</span>남은 리스크</h2>
        <ReportSub className={"rpt-sub tiny"}>공통 (어느 안을 골라도 남음)</ReportSub>
        {m.common.length ? <ReportCommon className={"rpt-common"}>{m.common.map(c => <li key={c.key}>
              <ReportCommonHead className={"rpt-common-head"}><b>{c.label}</b>{c.per.map(p => <Chip key={p.id} className={"chip amber"}>{p.id} 해당</Chip>)}</ReportCommonHead>
              <p className={"small"}>{c.per.find(p => p.id === sel.id)?.evidence}</p>
              <p className={"small"}><span className={"muted"}>대응</span> {c.alternative}</p>
            </li>)}</ReportCommon> : <p className={"small"}>없음</p>}
        {m.differing.length > 0 && <>
          <ReportSub className={"rpt-sub tiny"}>후보마다 갈림</ReportSub>
          <ReportTable className={"dt rpt-table"}>
            <thead><tr><th>리스크</th>{m.items.map(it => <th key={it.id}>{it.label}</th>)}</tr></thead>
            <tbody>{m.differing.map(d => <tr key={d.key}><td className={"strong"}>{d.label}</td>{d.per.map(p => <td key={p.id}><St tone={riskTone(p.state)}>{p.state}</St></td>)}</tr>)}</tbody>
          </ReportTable>
        </>}
      </section>

      <ReportBasis className={"rpt-basis small muted"}>
        <h2>계산 기준</h2>
        <p>후보 구성</p>
        <ReportGuide className={"rpt-guide"}>{m.basis.presets.map(t => <li key={t}>{t}</li>)}</ReportGuide>
        <p>데이터: {m.basis.dataset}{m.basis.bundle ? ` (${m.basis.bundle})` : ''}, {m.basis.vessels}척, 선석 {m.basis.berths}곳. 계획 시각 {m.basis.start}, 계획 구간 끝 {m.basis.end}.</p>
        <p>후보는 A 기본 · B 상황형(탱크 · 풍속 중 리스크가 큰 쪽 대비) · C 도착 · 작업 지연 대비이며 A가 기본 선택입니다.</p>
      </ReportBasis>
    </ReportDoc>;
}
export default ReportDocView;
const ReportDoc = styled.article`
  padding: 18px 20px 22px;
  font-size: calc(12.5px * var(--fs));
  line-height: 1.75;
  word-break: keep-all;

  & section {
    margin-top: 22px;
  }
  & h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    padding-bottom: 7px;
    border-bottom: 1px solid var(--line-2);
    font-size: calc(13.5px * var(--fs));
  }
  & h2 .num {
    display: inline-grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border: 1px solid var(--line-3);
    font-size: calc(11px * var(--fs));
    color: var(--accent);
  }
`;
const ReportDocHead = styled.header`
  & h1 {
    font-size: calc(18px * var(--fs));
    line-height: 1.45;
    letter-spacing: -0.02em;
  }
`;
const ReportJudgmentQuote = styled.div`
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line-2);
  background: var(--bg-3);

  & p {
    margin-top: 2px;
    white-space: pre-wrap;
  }
  &.empty p {
    color: var(--fg-3);
  }
`;
const ReportQuoteLabel = styled.span`
  color: var(--accent);
  letter-spacing: 0.04em;
`;
const ReportTable = styled(DataTable)`
  margin-top: 4px;
  border: 1px solid var(--line);
`;
const ReportSel = styled(Chip)`
  margin-left: 6px;
  font-family: var(--sans);
`;
const ReportCharts = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  margin-top: 16px;

  & .rpt-chart {
    max-width: 760px;
  }
`;
const ReportFigTitle = styled.figcaption`
  margin-bottom: 6px;
  color: var(--fg-2);
`;
const ReportFigTitleP = styled.p`
  margin-bottom: 6px;
  color: var(--fg-2);
`;
const ReportSub = styled.p`
  margin: 12px 0 4px;
  color: var(--fg-3);
  letter-spacing: 0.04em;
`;
const ReportCommon = styled.ul`
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;

  & li {
    padding: 10px 12px;
    border: 1px solid var(--line-2);
    background: var(--bg-2);
  }
  & p {
    line-height: 1.6;
  }
  & .muted {
    margin-right: 6px;
  }
`;
const ReportCommonHead = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;

  & .chip {
    font-family: var(--sans);
  }
`;
const ReportBasis = styled.section`
  & h2 {
    font-size: calc(12px * var(--fs));
    color: var(--fg-2);
  }
`;
const ReportGuide = styled.ul`
  margin: 8px 0 0;
  padding-left: 16px;
  line-height: 1.7;
`;
