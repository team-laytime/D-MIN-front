import ClaimCol from "./primitives/ClaimCol.jsx";
import ClaimList from "./primitives/ClaimList.jsx";
import ClaimState from "./primitives/ClaimState.jsx";
import ClaimPage from "./primitives/ClaimPage.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useDemurrage, choicesOf, setChoices, pickClaim } from "../../hooks/useDemurrage.js";
import { useState, useEffect, useMemo } from "react";
import { listClaims, getRun, getItems, listReceipts, runScenario, applyEdits } from "../../api/demurrage.js";
import { lineId, STAGE, EDIT_ERROR } from "../../utils/demurrage.js";
import { HTMLSelect, Button, NonIdealState, Spinner, Callout, SegmentedControl } from "@blueprintjs/core";
import ArchivedView from "./ArchivedView.jsx";
import Summary from "./Summary.jsx";
import BriefingPanel from "./BriefingPanel.jsx";
import { useBriefingWait } from "../../hooks/claims/useBriefingWait.js";
import WorkflowPanel from "./WorkflowPanel.jsx";
import Background from "./Background.jsx";
import { OP, FIELD, md } from "../../utils/views/ClaimReview.js";
import ItemsPanel from "./ItemsPanel.jsx";
import SourcePanel from "./SourcePanel.jsx";
import DeductionPanel from "./DeductionPanel.jsx";
import LinesPanel from "./LinesPanel.jsx";
import TotalsPanel from "./TotalsPanel.jsx";
import EditsPanel from "./EditsPanel.jsx";
import ScenarioPanel from "./ScenarioPanel.jsx";
import OurSofPanel from "./OurSofPanel.jsx";
import { checkedCodes, ourSofChoice, weatherRuleText } from "../../utils/sofDiff.js";
import Panel from "../common/Panel.jsx";
import Screen from "../common/Screen.jsx";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
function ClaimReview() {
  const {
    role,
    go
  } = useApp();
  const {
    pick,
    rev,
    tick
  } = useDemurrage();
  const [receipts, setReceipts] = useState([]);
  const [claims, setClaims] = useState(null);
  const [res, setRes] = useState({
    loading: true
  });
  const [items, setItems] = useState([]);
  const [view, setView] = useState('items');
  const [focus, setFocus] = useState(null);
  const [rejected, setRejected] = useState([]);
  const [scen, setScen] = useState(null);
  const [sofPick, setSofPick] = useState({ id: null, codes: null }); // 우리 SOF 차이 중 고른 사건(null = 전부). 청구마다 따로
  const [retry, setRetry] = useState(0);
  const choices = choicesOf(pick);
  // 우리 SOF가 켜져 있으면 계산에 쓰는 choices.our_sof가 곧 체크 상태. 꺼져 있을 때만 고른 값을 따로 기억한다
  const sofCodes = checkedCodes(choices.our_sof, sofPick.id === pick ? sofPick.codes : null);
  const pickSof = (codes, all) => {
    setSofPick({ id: pick, codes });
    if (choices.our_sof) setChoices(pick, { ...choices, our_sof: ourSofChoice(codes, all) });
  };
  useEffect(() => {
    listClaims().then(setClaims, () => setClaims([]));
  }, [rev]);
  useEffect(() => {
    if (!pick) return undefined;
    let live = true;
    setRes({
      loading: true
    });
    setItems([]);
    setFocus(null);
    setRejected([]);
    setScen(null);
    Promise.all([getRun(pick), getItems(pick)]).then(([data, it]) => {
      if (live) {
        setRes({
          data
        });
        setItems(it);
      }
    }, e => live && setRes({
      error: e.message
    }));
    listReceipts().then(r => live && setReceipts(r));
    return () => {
      live = false;
    };
  }, [pick, rev, retry]);
  // 가짜 서버가 바뀌면(서류 「추출 중」이 끝남 등) 보던 자리를 지킨 채 조용히 다시 불러온다
  useEffect(() => {
    if (!tick) return undefined;
    let live = true;
    listClaims().then(c => live && setClaims(c));
    listReceipts().then(r => live && setReceipts(r));
    if (pick) Promise.all([getRun(pick), getItems(pick)]).then(([data, it]) => {
      if (live) {
        setRes(r => r.data ? {
          data
        } : r);
        setItems(it);
      }
    }, () => {});
    return () => {
      live = false;
    };
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = res.data;
  // AI 브리핑을 기다리는 동안(C/P 연결 직후 · 쓰는 중) run만 다시 읽는다
  const [briefWaiting, recheckBriefing] = useBriefingWait(run?.claim_id === pick ? run : null, next => setRes(r => r.data?.claim_id === next.claim_id ? {
    data: next
  } : r));
  useEffect(() => {
    if (!run || run.archived || run.claim_id !== pick) return undefined; // 청구를 바꾼 직후엔 아직 앞 청구의 run이라 건너뜀
    let live = true;
    runScenario(pick, choices).then(s => live && setScen(s));
    return () => {
      live = false;
    };
  }, [run, pick, choices]);
  // 볼 것에서 줄로 옮겨 가면 그 줄이 보이게
  useEffect(() => {
    if (focus?.id && view === 'lines') document.getElementById(`dm-row-${focus.id}`)?.scrollIntoView({
      block: 'center'
    });
  }, [focus, view]);

  // 볼 것마다 원문 자리: 서버 items는 쟁점에 줄이 없어 reconcile.findings의 line_nos로 찾는다
  const targets = useMemo(() => {
    const lines = run?.extract?.claim_lines ?? [];
    return items.map(it => {
      // 근거 없는 모델 값 막기(서버 항목엔 id가 없다) → 그 줄로 이어서 거기서 확인 · 고치기
      const nc = it.kind === 'blocker' && /^not confirmed: line (\d+): /.exec(it.reason);
      if (nc) {
        const l = lines.find(x => x.line_no === Number(nc[1]));
        return l ? {
          ...it,
          id: l.id,
          page: l.page,
          quote: l.quote
        } : it;
      }
      if (it.kind !== 'finding' || it.id) return it;
      const no = (run.reconcile.findings ?? []).find(f => f.type === it.reason)?.line_nos?.[0];
      const l = lines.find(x => x.line_no === no);
      return l ? {
        ...it,
        id: lineId(l),
        page: l.page,
        quote: l.quote
      } : it;
    });
  }, [items, run]);
  const edited = useMemo(() => new Set((run?.edits_log ?? []).filter(e => e.applied && e.op !== 'confirm').map(e => e.op === 'set_gross' ? 'gross' : e.to?.id && e.op.startsWith('add') ? e.to.id : e.id)), [run]);
  const apply = async edits => {
    if (!edits.length) return;
    const {
      run: next,
      results
    } = await applyEdits(pick, edits, role.name);
    setRes({
      data: next
    });
    setItems(await getItems(pick));
    setRejected(results.filter(r => !r.applied));
  };
  const openItem = it => {
    setFocus(it);
    const ex = run.extract;
    const rows = !ex ? [] : ex.deduction_form ? ['gross', ...ex.deduction_form.items.map(i => i.id), ...ex.claim_lines.map(l => l.id)] : ex.claim_lines.map(l => l.id);
    if (it.id && rows.includes(it.id)) setView('lines');
  };
  const picker = claims?.length > 0 && <>
      <ClaimPicker size="small" value={pick ?? ''} onChange={e => pickClaim(e.target.value || null)} aria-label="청구 선택" className={"dm-picker"}>
        {!pick && <option value="">청구 선택</option>}
        {/* 목록과 같은 순서(진행 중 → 보류 → 완료)를 묶음으로 */}
        {[['진행 중', c => !['on_hold', 'paid'].includes(c.stage)], ['보류', c => c.stage === 'on_hold'], ['완료', c => c.stage === 'paid']].map(([g, ok]) => {
        const xs = claims.filter(ok);
        return xs.length > 0 && <optgroup key={g} label={`${g} ${xs.length}건`}>{xs.map(c => <option key={c.claim_id} value={c.claim_id}>{`${c.claim_id} · ${c.vessel} · ${STAGE[c.stage].label}`}</option>)}</optgroup>;
      })}
      </ClaimPicker>
      <Button size="small" icon="arrow-left" text="청구 목록" onClick={() => go('claims')} />
    </>;
  let body;
  if (!pick) body = <NonIdealState icon="search-text" title="검토할 청구를 선택하세요" description="청구 목록에서 행을 누르거나 위에서 선택합니다." action={<Button intent="primary" text="청구 목록으로" onClick={() => go('claims')} />} />;else if (res.loading) body = <ClaimState className={"dm-state"}><Spinner size={24} /><span className={"faint"}>청구를 불러오는 중</span></ClaimState>;else if (res.error) body = <Callout intent="danger" icon="error" title="청구를 불러오지 못했습니다">{res.error} <Button size="small" text="다시 불러오기" onClick={() => setRetry(n => n + 1)} /></Callout>;else if (run.archived) body = <ArchivedView run={run} />;else {
    const ex = run.extract;
    const tz = ex?.port_tz ?? 'Asia/Seoul';
    const views = [{
      value: 'items',
      label: `검토 항목 ${items.length}`
    }, {
      value: 'lines',
      label: ex?.deduction_form ? '총 기간 · 공제 내역' : '청구 내역'
    },
    // 우리 SOF(부두 하역팀 기록)는 서버에만 있다. 탭 순서 = 판단 순서(확인 → 맞대기 → 금액 정하기 → 문서)
    ...(CLAIM_CONTRACT_SERVER ? [{
      value: 'oursof',
      label: '우리 SOF 대조'
    }] : []), {
      value: 'scenario',
      label: '제시액 정하기'
    }, {
      value: 'opinion',
      label: '내부 검토 의견서'
    }, {
      value: 'edits',
      label: `수정 이력 ${run.edits_log.length}`
    }];
    body = <ClaimPage className={"dm-page"}>
        <Summary run={run} scen={scen} />
        <BriefingPanel briefing={run.briefing} claimId={run.claim_id} linked={run.pairing?.deal_id != null} waiting={briefWaiting} onRecheck={recheckBriefing} />
        <WorkflowPanel run={run} scen={scen} by={role.name} onDone={next => setRes({
        data: next
      })} />
        <Background key={run.claim_id} run={run} receipts={receipts.filter(r => r.claimId === run.claim_id)} by={role.name} onFormDone={async next => {
        setRes({
          data: next
        });
        setItems(await getItems(pick));
        setFocus(null);
        setRejected([]);
      }} />
        <ClaimViews className={"dm-views"}><SegmentedControl size="small" value={view} onValueChange={setView} options={views} /></ClaimViews>
        {rejected.length > 0 && (view === 'lines' || view === 'items') && <ClaimCallout intent="warning" icon="warning-sign" title={`수정 ${rejected.length}건이 거절되었습니다`} className={"dm-callout"}>
            <ClaimList className={"dm-list"}>{rejected.map((r, i) => <li key={i}>{OP[r.op] ?? r.op} {r.id ?? r.to?.id ?? ''} {FIELD[r.field] ?? ''}: {EDIT_ERROR[r.error] ?? r.error}</li>)}</ClaimList>
            <Button size="small" variant="minimal" text="수정 이력 보기" onClick={() => setView('edits')} />
          </ClaimCallout>}
        {view === 'items' && <ClaimSplit className={"dm-split"}>
            <ItemsPanel items={targets} focus={focus} onPick={openItem} onFocus={setFocus} />
            <SourcePanel run={run} focus={focus} />
          </ClaimSplit>}
        {view === 'lines' && !ex && <NonIdealState icon="document" title="판독 결과가 없습니다" description="대조 전에 막혀 청구서를 판독하지 않았습니다. 막힌 이유를 먼저 해결해 주세요." />}
        {view === 'lines' && ex && <>
            <ClaimSplit className={"dm-split"}>
              <ClaimCol className={"dm-col"}>
                {ex.deduction_form ? <DeductionPanel run={run} edited={edited} focusId={focus?.id} onFocus={r => setFocus({
              id: r.id
            })} apply={apply} /> : <LinesPanel run={run} edited={edited} focusId={focus?.id} onFocus={r => setFocus({
              id: r.id
            })} apply={apply} />}
              </ClaimCol>
              <SourcePanel run={run} focus={focus} />
            </ClaimSplit>
            <TotalsPanel run={run} ex={ex} tz={tz} edited={run.edits_log} apply={apply} />
          </>}
        {view === 'edits' && <EditsPanel log={run.edits_log} tz={tz} />}
        {view === 'scenario' && <ScenarioPanel run={run} scen={scen} pick={pick} choices={choices} by={role.name} rev={rev} sofCodes={sofCodes} />}
        {view === 'oursof' && <OurSofPanel claimId={run.claim_id} picked={sofCodes} onPick={pickSof} weatherRule={weatherRuleText(run.cp_terms)} />}
        {view === 'opinion' && <Panel code="OPINION" title="내부 검토 의견서" desc="팀 안에서 보는 검토 초안입니다. 선주에게 보내는 메일은 위 처리 상태의 「선주에게 의견 보냄」에서 씁니다" pad>
            {/* 마크다운은 html · 링크 · 그림을 글자로 바꿔 렌더한다(위 md) */}
            <ClaimMd className={"dm-md"} dangerouslySetInnerHTML={{
          __html: md.parse(run.opinion_md || '_의견서가 없습니다._', {
            async: false
          })
        }} />
          </Panel>}
      </ClaimPage>;
  }
  return <Screen tab="claim" title="청구 검토" desc={`선주 청구를 계약 조건대로 다시 계산한 금액과 맞대 보고, 선주에게 제시할 금액을 정합니다.${CLAIM_CONTRACT_SERVER ? '' : ' 시연용 합성 청구입니다.'}`} actions={picker}>
      {body}
    </Screen>;
}
export default ClaimReview;
const ClaimCallout = styled(Callout)`
  width: auto;
  margin: 10px 12px;
`;
const ClaimPicker = styled(HTMLSelect)`
  & select {
    max-width: 360px;
  }
`;
const ClaimViews = styled.div`
  display: flex;
`;
const ClaimSplit = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 10px;
  align-items: start;

  @media (max-width: 1399px) {
    & {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
const ClaimMd = styled.div`
  max-width: 760px;
  line-height: 1.65;

  & h1 {
    font-size: calc(17px * var(--fs));
    margin: 0 0 8px;
  }
  & h2 {
    font-size: calc(14px * var(--fs));
    margin: 14px 0 6px;
  }
  & blockquote {
    margin: 0 0 10px;
    padding: 4px 10px;
    border-left: 2px solid var(--amber);
    color: var(--fg-2);
  }
  & p {
    margin: 0 0 8px;
  }
  & ul {
    margin: 0 0 8px;
  }
  & ol {
    margin: 0 0 8px;
  }
`;
