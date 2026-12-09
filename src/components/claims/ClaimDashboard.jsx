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
import { periodOf, dashboardOf, shiftPeriod, monthlyOf, usd, STAGE, FINDING } from "../../utils/demurrage.js";
import { SegmentedControl, InputGroup, Button, Spinner, Callout } from "@blueprintjs/core";
import { UNITS, pct, cutOf } from "../../utils/views/ClaimDashboard.js";
import Stats from "../common/Stats.jsx";
import Panel from "../common/Panel.jsx";
import LineChart from "../charts/LineChart.jsx";
import PagedTable from "./PagedTable.jsx";
import Screen from "../common/Screen.jsx";
// 할 일 카드: [처리 상태, 카드 이름, 덧붙일 말]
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
  const stageOf = key => d?.by_stage.find(g => g.key === key) ?? {
    count: 0,
    claimed_cents: 0
  };
  // 검토할 청구 = 검토 시작 전(접수) + 검토 중
  const toReview = ['received', 'reviewing'].map(stageOf).reduce((m, g) => ({
    count: m.count + g.count,
    claimed_cents: m.claimed_cents + g.claimed_cents
  }), {
    count: 0,
    claimed_cents: 0
  });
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
        {/* 위쪽 카드 4칸: 할 일(미결 · 검토할 청구 · 지급 대기)은 기간과 상관없이 지금 지급 전인 청구, 절감액은 고른 기간의 합의 기준. 할 일 칸은 누르면 그 처리 상태의 청구 목록으로 간다 */}
        <Stats items={[{
        label: '미결 청구',
        value: `${d.open.count}건`,
        sub: `청구액 ${usd(d.open.claimed_cents)}${stageOf('on_hold').count ? ` · 보류 ${stageOf('on_hold').count}건 포함` : ''}`,
        onClick: () => openStage(''),
        title: '청구 목록 전체'
      }, {
        label: '검토할 청구',
        value: `${toReview.count}건`,
        sub: `접수 ${stageOf('received').count} · 검토 중 ${stageOf('reviewing').count} · 청구액 ${usd(toReview.claimed_cents)}`,
        tone: toReview.count ? 'amber' : undefined,
        onClick: () => openStage(stageOf('received').count ? 'received' : 'reviewing'),
        title: stageOf('received').count ? '접수 청구 목록(검토 시작 전)' : '검토 중 청구 목록'
      }, {
        label: '지급 대기',
        value: `${stageOf('agreed').count}건`,
        sub: `합의액 ${usd(d.to_pay_agreed_cents)}`,
        tone: stageOf('agreed').count ? 'green' : undefined,
        onClick: () => openStage('agreed'),
        title: '합의 청구 목록'
      }, {
        label: '절감액',
        value: usd(d.agreed.saved_cents),
        sub: `${period.label} 합의 ${d.agreed.count}건 · 절감률 ${pct(d.agreed.saved_cents, d.agreed.claimed_cents)}`,
        tone: d.agreed.saved_cents > 0 ? 'green' : undefined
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
        {/* 협상 성과는 끝난 청구 1건씩(한 달에 몇 건뿐이라 월 합계는 흔들림이 크다). 기간 합계는 머리줄에만 */}
        <Panel code="NEGO" title="협상 성과" desc={`${period.label} 합의 ${d.agreed.count}건 · 합계 절감 ${usd(d.agreed.saved_cents)} (절감률 ${pct(d.agreed.saved_cents, d.agreed.claimed_cents)}) · 합의일 기준`}>
          <PagedTable key={`nego-${period.from}-${period.to}`} className={"dm-tall"} empty={`${period.label}에 합의한 청구가 없습니다`} head={[['청구 번호'], ['선주'], ['청구액', true], ['재계산액', true], ['합의액', true], ['절감액', true], ['과다 청구 중 줄인 몫']]} rows={d.nego.rows.map(r => {
            const { found, kept, beyond } = cutOf(r);
            return <tr key={r.claim_id} className={"click"} tabIndex={0} onClick={() => openClaim(r.claim_id)} onKeyDown={e => e.key === 'Enter' && openClaim(r.claim_id)} title="청구 검토로 이동">
                <td><span className={"num"}>{r.claim_id}</span><div className={"faint tiny"}>{r.vessel} · 합의일 <span className={"num"}>{r.agreed_at?.slice(5, 10)}</span></div></td>
                <td className={"tiny"} title={r.owner ?? ''}>{r.owner ?? '선주 미상'}</td>
                <td className={"r num"}>{usd(r.claimed_cents)}</td>
                <td className={"r num"}>{r.recalculated_cents == null ? '—' : usd(r.recalculated_cents)}</td>
                <td className={"r num"}>{usd(r.agreed_cents)}</td>
                <td className={"r num c-green"}>{usd(r.saved_cents)}<div className={"faint tiny"}>절감률 {pct(r.saved_cents, r.claimed_cents)}</div></td>
                <td>{found > 0 ? <ClaimKept title={`과다 청구액 ${usd(found)} 중 줄인 몫 ${usd(kept)}, 선주 청구 수용 ${usd(found - kept)}`}>
                    <ClaimKeptBar role="img" aria-label={`과다 청구액 중 ${pct(kept, found)} 줄임`}><span style={{
                      width: `${Math.round(kept / found * 100)}%`
                    }} /></ClaimKeptBar>
                    <span className={"num tiny"}>{pct(kept, found)}</span>
                  </ClaimKept> : <span className={"faint tiny"}>과다 청구 없음</span>}
                  {beyond > 0 && <div className={"faint tiny"}>재계산액보다<br /><span className={"num"}>{usd(beyond)}</span> 더 깎음</div>}</td>
              </tr>;
          })} />
          <p className={"faint tiny"}>과다 청구 중 줄인 몫: 청구액에서 재계산액을 뺀 과다 청구액 가운데 합의로 깎은 비율입니다. 100%면 과다 청구를 모두 깎았습니다.</p>
        </Panel>
        <ClaimTwoClaimPair className={"dm-two dm-pair"}>
          <Panel code="OWNER" title="선주별 청구" desc={`${period.label} 접수 기준`}>
            <PagedTable key={`owner-${period.from}-${period.to}`} head={[['선주'], ['건수', true], ['청구액', true]]} empty="이 기간에 접수된 청구가 없습니다" rows={d.by_owner.map(g => <tr key={g.key}><td title={g.key}>{g.key}</td><td className={"r num"}>{g.count}</td><td className={"r num"}>{usd(g.claimed_cents)}</td></tr>)} />
          </Panel>
        <Panel code="ISSUE" title="쟁점 유형별" desc={`${period.label} 접수 기준 · 한 청구에 쟁점이 여러 개면 각각 셉니다`}>
          {!d.by_issue.length ? <ClaimPad className={"faint dm-pad"}>이 기간에 쟁점이 있는 청구가 없습니다.</ClaimPad> : <ClaimBoard className={"dt dm-board"}>
              <thead><tr><th>쟁점</th><th className={"r"}>건수</th><th className={"r"}>해당 청구액</th></tr></thead>
              <tbody>{d.by_issue.map(g => <tr key={g.key}><td>{FINDING[g.key] ?? g.key}</td><td className={"r num"}>{g.count}</td><td className={"r num"}>{usd(g.claimed_cents)}</td></tr>)}</tbody>
            </ClaimBoard>}
        </Panel>
        </ClaimTwoClaimPair>
        {!SERVER && <p className={"faint tiny"}>시연 데이터: 지난 청구 45건의 청구액 · 재계산액 · 쟁점은 엔진의 실제 대조 결과이고, 접수일 · 합의 · 지급 기록은 합성입니다.</p>}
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
// 1건씩 「과다 청구 중 줄인 몫」 막대
const ClaimKept = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  white-space: nowrap;
`;
const ClaimKeptBar = styled.span`
  flex: 1;
  height: 8px;
  border-radius: 2px;
  background: var(--bg-4);
  overflow: hidden;

  & span {
    display: block;
    height: 100%;
    background: var(--green);
  }
`;
