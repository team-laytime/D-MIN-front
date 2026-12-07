import DataTable from "../common/DataTable.jsx";
import ClaimState from "./primitives/ClaimState.jsx";
import ClaimPad from "./primitives/ClaimPad.jsx";
import ClaimPage from "./primitives/ClaimPage.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useDemurrage, pickClaim, setListStage } from "../../hooks/useDemurrage.js";
import { nowIso, dashboardRows } from "../../api/demurrage.js";
import { CLAIM_CONTRACT_SERVER as SERVER } from "../../api/client.js";
import { useState, useEffect, useMemo } from "react";
import { periodOf, dashboardOf, shiftPeriod, monthlyOf, usd, usdWhole, STAGE, FINDING } from "../../utils/demurrage.js";
import { SegmentedControl, InputGroup, Button, Spinner, Callout, Icon } from "@blueprintjs/core";
import { UNITS, pct } from "../../utils/views/ClaimDashboard.js";
import Stats from "../common/Stats.jsx";
import Panel from "../common/Panel.jsx";
import LineChart from "../charts/LineChart.jsx";
import StackedBars from "../charts/StackedBars.jsx";
import PagedTable from "./PagedTable.jsx";
import St from "../common/St.jsx";
import Screen from "../common/Screen.jsx";
function ClaimDashboard() {
  const {
    go
  } = useApp();
  const {
    rev,
    tick
  } = useDemurrage();
  const today = nowIso().slice(0, 10);
  const [res, setRes] = useState({
    loading: true
  });
  const [unit, setUnit] = useState('month');
  const [p, setP] = useState(() => periodOf('month', today));
  const [range, setRange] = useState({
    from: periodOf('month', today).from,
    to: today
  });
  useEffect(() => {
    let live = true;
    dashboardRows().then(rows => live && setRes({
      rows
    }), e => live && setRes({
      error: e.message
    }));
    return () => {
      live = false;
    };
  }, [rev, tick]);

  // 직접 지정: 끝 날짜까지 넣는다(내부 기간은 끝 다음 날 전까지)
  const custom = range.from && range.to && range.from <= range.to ? {
    from: range.from,
    to: new Date(Date.parse(`${range.to}T00:00:00Z`) + 864e5).toISOString().slice(0, 10),
    label: `${range.from} ~ ${range.to}`
  } : null;
  const period = unit === 'custom' ? custom : p;
  const d = useMemo(() => res.rows && period ? dashboardOf(res.rows, period) : null, [res.rows, period]);
  // 이전 기간(같은 길이): 월 → 전월, 분기 → 전 분기, 연 → 전년, 직접 지정 → 바로 앞 같은 일수
  const prevP = !period ? null : unit === 'custom' ? (() => {
    const len = Date.parse(period.to) - Date.parse(period.from);
    const iso = ms => new Date(ms).toISOString().slice(0, 10);
    return {
      from: iso(Date.parse(period.from) - len),
      to: period.from
    };
  })() : shiftPeriod(unit, p, -1);
  const prev = useMemo(() => res.rows && prevP ? dashboardOf(res.rows, prevP) : null, [res.rows, prevP?.from, prevP?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const PREV = {
    month: '전월',
    quarter: '전 분기',
    year: '전년',
    custom: '직전 기간'
  }[unit];
  // 이전 기간 대비: 늘었는지 줄었는지만 화살표로(좋고 나쁨은 항목마다 달라 색은 쓰지 않음)
  const vs = (now, before) => before ? `${PREV} 대비 ${now >= before ? '▲' : '▼'} ${Math.abs(Math.round((now - before) / before * 1000) / 10)}%` : `${PREV} 없음`;
  // 월별 추이: 연이면 그해 1월부터(오늘 이후 달은 빼고), 그 밖에는 기간의 마지막 달까지 6개월
  const months = useMemo(() => {
    if (!res.rows || !period) return [];
    const last = new Date(Date.parse(`${period.to}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
    const end = last > today ? today : last;
    const n = unit === 'year' ? Number(end.slice(5, 7)) : 6;
    return monthlyOf(res.rows, end, n);
  }, [res.rows, period, today, unit]);
  // 협상 성과 막대를 누르면 그 달만(요약 · 청구 목록). 기간이 바뀌면 풀린다
  const [sel, setSel] = useState(null);
  useEffect(() => {
    setSel(null);
  }, [period?.from, period?.to]);
  const N = sel != null && months[sel] ? months[sel] : d;
  const negoLabel = sel != null && months[sel] ? months[sel].label : period?.label;
  const openClaim = id => {
    pickClaim(id);
    go('claim');
  };
  const openStage = stage => {
    setListStage(stage);
    go('claims');
  };
  const [showTable, setShowTable] = useState(false);
  const mLabels = months.map(m => m.label.replace(/^\d+년 /, ''));
  const pick = u => {
    setUnit(u);
    if (u !== 'custom') setP(periodOf(u, today));
  };
  const controls = <ClaimPeriod className={"dm-period"}>
      <SegmentedControl size="small" value={unit} onValueChange={pick} options={UNITS} />
      {unit === 'custom' ? <>
          <InputGroup size="small" type="date" value={range.from} onChange={e => setRange(r => ({
        ...r,
        from: e.target.value
      }))} aria-label="시작일" />
          <span className={"faint"}>~</span>
          <InputGroup size="small" type="date" value={range.to} onChange={e => setRange(r => ({
        ...r,
        to: e.target.value
      }))} aria-label="종료일" />
        </> : <>
          <Button size="small" variant="minimal" icon="chevron-left" aria-label="이전 기간" onClick={() => setP(shiftPeriod(unit, p, -1))} />
          <ClaimPeriodLabel className={"dm-period-label"}>{p.label}</ClaimPeriodLabel>
          <Button size="small" variant="minimal" icon="chevron-right" aria-label="다음 기간" onClick={() => setP(shiftPeriod(unit, p, 1))} disabled={p.to > today} />
        </>}
    </ClaimPeriod>;
  let body;
  if (res.loading && !res.rows) body = <ClaimState className={"dm-state"}><Spinner size={24} /></ClaimState>;else if (res.error) body = <Callout intent="danger" icon="error" title="현황을 불러오지 못했습니다">{res.error}</Callout>;else if (!period) body = <Callout intent="warning" icon="calendar" title="기간을 확인해 주세요">시작일이 종료일보다 늦습니다.</Callout>;else {
    body = <ClaimPage className={"dm-page"}>
        <Stats items={[{
        label: `청구 접수액 · ${d.received.count}건`,
        value: usdWhole(d.received.claimed_cents),
        sub: vs(d.received.claimed_cents, prev?.received.claimed_cents)
      }, {
        label: `합의액 · ${d.agreed.count}건`,
        value: usdWhole(d.agreed.agreed_cents),
        sub: vs(d.agreed.agreed_cents, prev?.agreed.agreed_cents),
        tone: 'accent'
      }, {
        label: `협상 절감액 · 절감률 ${pct(d.agreed.saved_cents, d.agreed.claimed_cents)}`,
        value: usdWhole(d.agreed.saved_cents),
        sub: vs(d.agreed.saved_cents, prev?.agreed.saved_cents),
        tone: 'green'
      }, {
        label: `지급액 · ${d.paid.count}건`,
        value: usdWhole(d.paid.paid_cents),
        sub: vs(d.paid.paid_cents, prev?.paid.paid_cents)
      }, {
        label: '평균 처리 일수',
        value: d.avg_days == null ? '—' : `${d.avg_days}일`,
        sub: prev?.avg_days != null && d.avg_days != null ? `${PREV} ${prev.avg_days}일 · 접수일 → 지급일` : '접수일 → 지급일 · 이 기간 지급 건'
      }]} />
        <Panel code="TREND" title="월별 추이" desc={`${months[0]?.label ?? ''} ~ ${months.at(-1)?.label ?? ''} · 청구 접수액 · 지급액`} actions={<Button size="small" variant="minimal" icon={showTable ? 'timeline-line-chart' : 'th'} text={showTable ? '그래프로 보기' : '표로 보기'} onClick={() => setShowTable(v => !v)} />}>
          {showTable ? <ClaimBoard className={"dt dm-board"}>
              <thead><tr><th>월</th><th className={"r"}>청구 접수액</th><th className={"r"}>합의액</th><th className={"r"}>협상 절감액</th><th className={"r"}>지급액</th></tr></thead>
              <tbody>{months.map(m => <tr key={m.label}>
                  <td>{m.label}</td>
                  <td className={"r num"}>{usd(m.received.claimed_cents)}<div className={"faint tiny"}>{m.received.count}건</div></td>
                  <td className={"r num"}>{usd(m.agreed.agreed_cents)}<div className={"faint tiny"}>{m.agreed.count}건</div></td>
                  <td className={"r num c-green"}>{usd(m.agreed.saved_cents)}</td>
                  <td className={"r num"}>{usd(m.paid.paid_cents)}<div className={"faint tiny"}>{m.paid.count}건</div></td>
                </tr>)}</tbody>
            </ClaimBoard> : <ClaimPadDiv className={"dm-pad"}>
              <LineChart labels={mLabels} aria={`${months.length}개월 청구 접수액과 지급액 추이. 표로 보기에서 숫자를 볼 수 있습니다`} series={[{
            label: '청구 접수액',
            color: 'var(--s-claim)',
            values: months.map(m => m.received.claimed_cents)
          }, {
            label: '지급액',
            color: 'var(--s-paid)',
            values: months.map(m => m.paid.paid_cents)
          }]} />
            </ClaimPadDiv>}
        </Panel>
        <Panel code="NEGO" title="협상 성과" desc={`${negoLabel} 합의 ${N.agreed.count}건 기준 · 재계산으로 확인한 과다 청구액 중 협상으로 줄인 금액${sel == null ? ' · 막대를 누르면 그 달만 봅니다' : ''}`} actions={sel != null && <Button size="small" variant="minimal" icon="undo" text={`${period.label} 전체 보기`} onClick={() => setSel(null)} />}>
          <ClaimNego className={"dm-nego"}>
            <ClaimNegoSum className={"dm-nego-sum"}>
              <ClaimNegoHero className={"dm-nego-hero"}><span className={"faint tiny"}>협상 절감액</span><b className={"num c-green"}>{usd(N.agreed.saved_cents)}</b>
                <span className={"tiny"}>청구액 {usd(N.agreed.claimed_cents)} → 합의액 {usd(N.agreed.agreed_cents)} (절감률 {pct(N.agreed.saved_cents, N.agreed.claimed_cents)})</span></ClaimNegoHero>
              {N.nego.found_cents > 0 && <>
                  <ClaimSplitBar className={"dm-split-bar"} role="img" aria-label={`과다 청구액 ${usd(N.nego.found_cents)} 중 절감 ${usd(N.nego.kept_cents)}, 선주 청구 수용 ${usd(N.nego.conceded_cents)}`}>
                    <span style={{
                  flex: N.nego.kept_cents,
                  background: 'var(--s-saved)'
                }} />
                    {N.nego.conceded_cents > 0 && <span style={{
                  flex: N.nego.conceded_cents,
                  background: 'var(--s-base)'
                }} />}
                  </ClaimSplitBar>
                  <ClaimNegoLegend className={"dm-nego-legend tiny"}>
                    <li><i style={{
                    background: 'var(--s-saved)'
                  }} />절감 <b className={"num"}>{usd(N.nego.kept_cents)}</b> (과다 청구액의 {pct(N.nego.kept_cents, N.nego.found_cents)})</li>
                    <li><i style={{
                    background: 'var(--s-base)'
                  }} />선주 청구 수용 <b className={"num"}>{usd(N.nego.conceded_cents)}</b></li>
                    <li className={"faint"}>과다 청구액(청구액 − 재계산 금액) <span className={"num"}>{usd(N.nego.found_cents)}</span></li>
                  </ClaimNegoLegend>
                </>}
            </ClaimNegoSum>
            <div className={"dm-nego-chart"}>
              <StackedBars labels={mLabels} aria={`${months.length}개월 합의 건 청구액: 합의액과 협상 절감액(합의일 기준)`} parts={[{
              label: '합의액',
              color: 'var(--s-base)',
              values: months.map(m => m.agreed.agreed_cents)
            }, {
              label: '협상 절감액',
              color: 'var(--s-saved)',
              values: months.map(m => m.agreed.saved_cents)
            }]} selected={sel} onPick={i => setSel(v => v === i ? null : i)} note={i => <span className={"faint"}>절감률 {pct(months[i].agreed.saved_cents, months[i].agreed.claimed_cents)} · 합의 {months[i].agreed.count}건</span>} />
            </div>
          </ClaimNego>
          {/* 막대를 고를 때마다 건수가 달라도 목록 높이 · 줄 위치가 그대로(쪽 표) */}
          <PagedTable key={`nego-${negoLabel}`} className={"dm-tall"} empty={`${negoLabel}에 합의한 청구가 없습니다`} head={[['청구 번호'], ['선주'], ['청구액', true], ['재계산 금액', true], ['합의액', true], ['절감액', true], ['절감률', true]]} rows={N.nego.rows.map(r => <tr key={r.claim_id} className={"click"} tabIndex={0} onClick={() => openClaim(r.claim_id)} onKeyDown={e => e.key === 'Enter' && openClaim(r.claim_id)} title="청구 검토로 이동">
                <td><span className={"num"}>{r.claim_id}</span><div className={"faint tiny"}>{r.vessel} · 합의일 <span className={"num"}>{r.agreed_at?.slice(5, 10)}</span></div></td>
                <td className={"tiny"} title={r.owner ?? ''}>{r.owner ?? '선주 미상'}</td>
                <td className={"r num"}>{usd(r.claimed_cents)}</td>
                <td className={"r num"}>{usd(r.recalculated_cents)}</td>
                <td className={"r num"}>{usd(r.agreed_cents)}</td>
                <td className={"r num c-green"}>{usd(r.saved_cents)}</td>
                <td className={"r num"}>{pct(r.saved_cents, r.claimed_cents)}</td>
              </tr>)} />
        </Panel>
        <ClaimTwoClaimPair className={"dm-two dm-pair"}>
          <Panel code="OPEN" title="미결 청구" desc={`지급 전 ${d.open.count}건(보류 포함) · 청구액 합계 ${usd(d.open.claimed_cents)} · 기간과 무관`} actions={<Button size="small" variant="minimal" icon="th-list" text="청구 목록" onClick={() => go('claims')} />}>
            <PagedTable key={`open-${period.from}`} head={[['처리 상태'], ['건수', true], ['청구액', true]]} empty="미결 청구가 없습니다" rows={d.by_stage.map(g => <tr key={g.key} className={"click"} tabIndex={0} onClick={() => openStage(g.key)} onKeyDown={e => e.key === 'Enter' && openStage(g.key)} title="이 상태의 청구 목록으로 이동">
                  <td><St tone={STAGE[g.key].tone}>{STAGE[g.key].label}</St> <Icon icon="chevron-right" size={12} className={"faint"} /></td><td className={"r num"}>{g.count}</td><td className={"r num"}>{usd(g.claimed_cents)}</td>
                </tr>)} />
          </Panel>
          <Panel code="OWNER" title="선주별 청구" desc={`${period.label} 접수 기준`}>
            <PagedTable key={`owner-${period.from}-${period.to}`} head={[['선주'], ['건수', true], ['청구액', true]]} empty="이 기간에 접수된 청구가 없습니다" rows={d.by_owner.map(g => <tr key={g.key}><td title={g.key}>{g.key}</td><td className={"r num"}>{g.count}</td><td className={"r num"}>{usd(g.claimed_cents)}</td></tr>)} />
          </Panel>
        </ClaimTwoClaimPair>
        <Panel code="ISSUE" title="쟁점 유형별" desc={`${period.label} 접수 기준 · 한 청구에 쟁점이 여러 개면 각각 셉니다`}>
          {!d.by_issue.length ? <ClaimPad className={"faint dm-pad"}>이 기간에 쟁점이 있는 청구가 없습니다.</ClaimPad> : <ClaimBoard className={"dt dm-board"}>
              <thead><tr><th>쟁점</th><th className={"r"}>건수</th><th className={"r"}>해당 청구액</th></tr></thead>
              <tbody>{d.by_issue.map(g => <tr key={g.key}><td>{FINDING[g.key] ?? g.key}</td><td className={"r num"}>{g.count}</td><td className={"r num"}>{usd(g.claimed_cents)}</td></tr>)}</tbody>
            </ClaimBoard>}
        </Panel>
        {!SERVER && <p className={"faint tiny"}>시연 데이터: 지난 청구 45건의 청구액 · 재계산 금액 · 쟁점은 엔진의 실제 대조 결과이고, 접수일 · 합의 · 지급 기록은 합성입니다.</p>}
      </ClaimPage>;
  }
  return <Screen tab="board" title="체선료 현황" desc="기간별 청구 접수 · 합의 · 지급 현황입니다. 집계 기준일은 각각 접수일 · 합의일 · 지급일입니다." actions={controls}>
      {body}
    </Screen>;
}
export default ClaimDashboard;
const ClaimPeriod = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;

  & .bp6-input-group {
    width: 150px;
  }
  & {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
`;
const ClaimPeriodLabel = styled.b`
  min-width: 110px;
  text-align: center;
`;
const ClaimBoard = styled(DataTable)`
  & td {
    white-space: nowrap;
  }
  & th {
    white-space: nowrap;
  }
  & tr.click {
    cursor: pointer;
  }
  & tr.click:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
`;
const ClaimPadDiv = styled.div`
  margin: 0;
  padding: 10px 12px;
`;
const ClaimNego = styled.div`
  --s-claim: #338ced;
  --s-paid: #e76624;
  --s-saved: #00a888;
  --s-base: #3a4654;

  html:root[data-theme='light'] & {
    --s-claim: #257de0;
    --s-paid: #f47230;
    --s-saved: #00b894;
    --s-base: #c4ccd5;
  }
  & {
    display: grid;
    grid-template-columns: minmax(260px, 1fr) minmax(0, 2fr);
    gap: 16px;
    padding: 12px;
    align-items: start;
  }
  @media (max-width: 1100px) {
    & {
      grid-template-columns: 1fr;
    }
  }
`;
const ClaimNegoSum = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;
const ClaimNegoHero = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;

  & b {
    font-size: 26px;
    line-height: 1.2;
  }
`;
const ClaimSplitBar = styled.div`
  display: flex;
  gap: 2px;
  height: 14px;

  & span {
    border-radius: 2px;
    min-width: 2px;
  }
`;
const ClaimNegoLegend = styled.ul`
  & i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: 6px;
    vertical-align: -1px;
  }
  & {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
`;
const ClaimTwoClaimPair = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
  align-items: start;

  & > .panel .panel-desc {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
