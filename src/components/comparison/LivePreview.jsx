import LiveFeeValue from "./primitives/LiveFeeValue.jsx";
import { LiveSpinAnimation } from "../../styles/animations.js";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useState, useRef, useEffect } from "react";
import { loadLive, liveSim } from "../../api/planning.js";
import { POLL_MS, GANTT_MS } from "../../utils/views/LivePreview.js";
import { Icon } from "@blueprintjs/core";
import SearchCounter from "./SearchCounter.jsx";
import FeeTicker from "./FeeTicker.jsx";
import { money } from "../../utils/time.js";
import Elapsed from "./Elapsed.jsx";
import LiveGantt from "./LiveGantt.jsx";
import SkelGantt from "../skeleton/SkelGantt.jsx";
function LivePreview({
  slot,
  computing,
  queued,
  waitFor,
  runId: runIdProp
}) {
  const {
    scen,
    result
  } = useApp();
  const runId = runIdProp ?? result.runId; // 조건 반영이면 그 실행
  const [snap, setSnap] = useState(null);
  const [shownSim, setShownSim] = useState(null);
  const firstFee = useRef(null);
  const lastGantt = useRef(0);
  const mine = d => d?.slot === slot; // 서버가 이 실행 것만 준다

  useEffect(() => {
    if (!computing || runId == null) return undefined;
    let stop = false,
      timer;
    const tick = async () => {
      try {
        const d = await loadLive(runId);
        if (!stop && mine(d)) setSnap(s => s?.seq === d.seq ? s : d);
      } catch {/* 실시간 진행을 못 받아도 계산에는 상관없다(다음에 다시) */}
      if (!stop) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [computing, runId, slot]); // eslint-disable-line react-hooks/exhaustive-deps

  // 배치 그림은 GANTT_MS에 한 번까지만(너무 잦으면 버벅임). 마지막 것은 늦게라도 반영. 배정이 같은 값(누적만 바뀜)이면 그대로
  const vessels = snap?.vessels;
  useEffect(() => {
    const sim = liveSim(snap, scen);
    if (!sim) return undefined;
    const wait = Math.max(0, GANTT_MS - (Date.now() - lastGantt.current));
    const timer = setTimeout(() => {
      lastGantt.current = Date.now();
      setShownSim(sim);
    }, wait);
    return () => clearTimeout(timer);
  }, [vessels, scen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!computing) {
    // 12-04 대기 중이면 실행기가 앞선 계산을 끝내야 시작한다(숫자 · 타이머는 보이지 않는다)
    const waitText = queued ? '대기 중 · 앞선 계산이 끝나면 시작합니다' : waitFor ? `${waitFor} 계산이 끝나면 이어서 계산합니다` : '계산을 기다리는 중입니다';
    return <LiveWait className={"live-wait muted"} role="status"><Icon icon="time" size={14} /> {waitText}</LiveWait>;
  }
  const fee = snap?.totalDemurrageCents;
  if (fee != null && firstFee.current == null) firstFee.current = fee;
  const saved = fee != null ? firstFee.current - fee : 0;
  const range = shownSim && {
    start: Math.floor(Math.min(0, ...shownSim.placements.map(p => p.etb)) / 360) * 360,
    end: (scen.days ?? 3) * 1440 + 1440
  };
  return <LivePanel className={"live-panel"}>
      <LiveFee className={"live-fee"}>
        <LiveStat className={"live-stat"}>
          <LiveFeeLabel className={"live-fee-label"}>후보 {slot} 탐색 회차</LiveFeeLabel>
          <SearchCounter total={snap?.branches ?? 0} rate={snap?.branchesPerSecond ?? 0} seq={snap?.seq} counting />
        </LiveStat>
        <LiveStat className={"live-stat"}>
          <LiveFeeLabel className={"live-fee-label"}>예상 체선료</LiveFeeLabel>
          {fee != null ? <FeeTicker cents={fee} /> : <LiveFeeValue className={"num live-fee-value muted"}>—</LiveFeeValue>}
          {saved > 0 && <LiveFeeSaved className={"num live-fee-saved"}>처음보다 −{money(saved)}</LiveFeeSaved>}
        </LiveStat>
        <LiveMeta className={"live-meta num"}><LiveSpin icon="refresh" size={12} className={"live-spin"} /> 실시간 계산 · {snap ? <Elapsed seconds={snap.elapsedSeconds ?? 0} counting /> : '—'}</LiveMeta>
      </LiveFee>
      {shownSim ? <LiveGantt sim={shownSim} scen={scen} range={range} /> : <><LiveWait className={"live-wait muted"}>첫 배치를 찾는 중입니다…</LiveWait><SkelGantt /></>}
    </LivePanel>;
}
export default LivePreview;
const LiveWait = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px;
  font-size: calc(13px * var(--fs));
`;
const LivePanel = styled.div`
  display: flex;
  flex-direction: column;

  & .pg-bar {
    transition: none !important;
    animation: none !important;
  }
  & .pg-bar * {
    transition: none !important;
    animation: none !important;
  }
`;
const LiveFee = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px 36px;
  padding: 10px 14px 8px;
  border-bottom: 1px solid var(--line);
`;
const LiveStat = styled.div`
  display: flex;
  align-items: baseline;
  gap: 10px;
`;
const LiveFeeLabel = styled.span`
  color: var(--fg-2);
  font-size: calc(12px * var(--fs));
`;
const LiveFeeSaved = styled.span`
  color: var(--green, #2e7d32);
  font-size: calc(13px * var(--fs));
  font-weight: 600;
`;
const LiveMeta = styled.span`
  margin-left: auto;
  align-self: center;
  color: var(--fg-2);
  font-size: calc(11px * var(--fs));
  display: inline-flex;
  align-items: center;
  gap: 5px;
`;
const LiveSpin = styled(Icon)`
  &:where(.${LiveSpinAnimation}) {
    animation: ${LiveSpinAnimation} 1.2s linear infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    &:where(.${LiveSpinAnimation}) {
      animation: none !important;
    }
  }
`;
