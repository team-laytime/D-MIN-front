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
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./live-preview.module.css";
function LivePreview({
  slot,
  computing,
  waitFor,
  runId: runIdProp
}) {
  const cx = useCssClassNames([styles]);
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
    return <div className={cx("live-wait muted")}><Icon icon="time" size={14} /> {waitFor ? `${waitFor} 계산이 끝나면 이어서 계산합니다` : '계산을 기다리는 중입니다'}</div>;
  }
  const fee = snap?.totalDemurrageCents;
  if (fee != null && firstFee.current == null) firstFee.current = fee;
  const saved = fee != null ? firstFee.current - fee : 0;
  const range = shownSim && {
    start: Math.floor(Math.min(0, ...shownSim.placements.map(p => p.etb)) / 360) * 360,
    end: (scen.days ?? 3) * 1440 + 1440
  };
  return <div className={cx("live-panel")}>
      <div className={cx("live-fee")}>
        <div className={cx("live-stat")}>
          <span className={cx("live-fee-label")}>후보 {slot} 탐색 회차</span>
          <SearchCounter total={snap?.branches ?? 0} rate={snap?.branchesPerSecond ?? 0} seq={snap?.seq} counting />
        </div>
        <div className={cx("live-stat")}>
          <span className={cx("live-fee-label")}>예상 체선료</span>
          {fee != null ? <FeeTicker cents={fee} /> : <b className={cx("num live-fee-value muted")}>—</b>}
          {saved > 0 && <span className={cx("num live-fee-saved")}>처음보다 −{money(saved)}</span>}
        </div>
        <span className={cx("live-meta num")}><Icon icon="refresh" size={12} className={cx("live-spin")} /> 실시간 계산 · <Elapsed seconds={snap?.elapsedSeconds ?? 0} counting /></span>
      </div>
      {shownSim ? <LiveGantt sim={shownSim} scen={scen} range={range} /> : <><div className={cx("live-wait muted")}>첫 배치를 찾는 중입니다…</div><SkelGantt /></>}
    </div>;
}
export default withStyles(LivePreview, [styles]);
