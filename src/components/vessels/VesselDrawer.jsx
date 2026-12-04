import { useApp } from "../../stores/AppProvider.jsx";
import { useDarkClass } from "../../stores/theme.js";
import { useState, useRef, useEffect, useMemo } from "react";
import { stateAt } from "../../utils/plan.js";
import { vesselIdOf } from "../../utils/dataset.js";
import { money, fmtDur } from "../../utils/time.js";
import VesselDrawerView from "./VesselDrawerView.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./vessels.module.css";
function VesselDrawer() {
  const cx = useCssClassNames([styles]);
  const {
    drawer,
    drawerSim: sim,
    result,
    all,
    scen,
    closeDrawer,
    isScheduler,
    tour,
    scenarioId
  } = useApp();
  const dark = useDarkClass();
  const [view, setView] = useState(drawer?.mode ?? 'card');
  const scrollRef = useRef(null);
  useEffect(() => {
    setView(drawer?.mode ?? 'card');
  }, [drawer?.simId, drawer?.vid, drawer?.mode]);
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: 0
    });
  }, [view]);
  const me = useMemo(() => {
    if (!drawer || !sim || !scen) return null;
    const p = sim.placements.find(x => x.vid === drawer.vid);
    if (!p) return null;
    return stateAt(sim, scen, drawer.at ?? p.etb).find(s => s.v.id === drawer.vid) ?? null;
  }, [drawer?.vid, drawer?.at, sim, scen]); // eslint-disable-line react-hooks/exhaustive-deps
  // 데이터에 비어 있던 계약 칸(통지 시간, 기상 공제 비율)은 화면 모델이 기본값을 채우므로 원본 요청에서 다시 본다.
  const raw = useMemo(() => drawer && scen ? scen.request.vessels.find(x => vesselIdOf(x) === drawer.vid) ?? null : null, [drawer?.vid, scen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!drawer || !sim || !me) return null;
  const {
    v,
    p
  } = me;
  const d = p.dem;
  const berthOf = id => scen.berths.find(b => b.id === id);
  const bname = id => berthOf(id)?.name ?? id;
  const berth = berthOf(p.bid);
  const live = drawer.at !== null && drawer.at !== undefined;
  const t = live ? drawer.at : p.etb;
  const amt = cents => isScheduler ? <span className={cx("num")}>{money(cents)}</span> : '비공개';
  const rateText = isScheduler ? <span className={cx("num")}>${v.contract.rateUsd.toLocaleString('en-US')}/일</span> : '비공개';
  const tourActive = tour.index !== null;

  // 비교: 최저 체선료 후보(실제 접안 실적과는 비교하지 않는다, 11-25)
  const best = all[0];
  const bestP = best && best.id !== sim.id ? best.placements.find(x => x.vid === v.id) : null;
  const eta = p.eta ?? v.eta;
  const rate = v.rates[p.bid];
  const steps = [{
    k: '도착 (ETA)',
    at: eta,
    f: '선박이 울산항에 도착하는 예정 시각입니다. 입항 신고 값입니다.'
  }, {
    k: 'NOR 제출',
    at: v.nor,
    f: v.nor == null ? 'NOR 제출 시각 자료가 없습니다.' : '선장이 하역 준비가 끝났다고 알린 시각입니다.'
  }, {
    k: '정박시간 개시',
    at: p.ls,
    f: '이 시각부터 허용 시간을 셉니다. NOR, LayCan, 계약 조건으로 정해집니다.'
  }, {
    k: '접안',
    at: p.etb,
    f: `${berth?.name ?? p.bid}에 배를 댑니다. ${p.waitMin > 0 ? `도착 뒤 정박지에서 ${fmtDur(p.waitMin)} 기다릴 예정입니다.` : '도착 뒤 기다리지 않고 바로 댑니다.'}${p.night ? ' 야간 접안입니다.' : ''}${p.fixed ? ' 스케줄러가 고정한 자리입니다.' : ''}`
  }, {
    k: '작업 시작',
    at: p.ws,
    f: '접안 뒤 호스를 연결하고 하역을 시작합니다.'
  }, {
    k: '작업 완료',
    at: p.wf,
    f: `${v.product} ${v.ton.toLocaleString()} t ${v.dir} 작업이 끝납니다.${[p.wf != null && p.ws != null && ` 작업 ${fmtDur(p.wf - p.ws)}`, rate && ` 이 부두 하역 속도 ${Math.round(rate).toLocaleString()} t/h`].filter(Boolean).join(',')}${p.wf != null && p.ws != null || rate ? '.' : ''}`
  }, {
    k: '호스 분리',
    at: p.hose,
    f: '하역 호스를 뗍니다. 정박시간은 여기서 멈춥니다.'
  }, {
    k: '정박시간 종료',
    at: p.le,
    f: `정박시간 개시에서 허용 시간 ${v.contract.laytimeH}시간이 지난 시각입니다. 호스 분리가 이보다 늦으면 그만큼 체선입니다.`
  }, {
    k: '이안',
    at: p.etu,
    f: '부두를 떠납니다. 이 뒤로 다음 선박이 이 부두를 쓸 수 있습니다.'
  }];

  // 시간 흐름 막대: 엔진 시각만 쓴다
  const marks = [eta, v.nor, p.ls, p.etb, p.hose, p.le, p.etu].filter(x => x != null);
  // 11-25 축은 사건 구간마다 log(길이) 비율로 그린다: 긴 정박지 대기가 화면을 다 먹지 않고, 짧은 작업, 체선도 읽힌다.
  const stops = [...new Set(marks)].sort((a, b) => a - b);
  const wts = stops.slice(1).map((m, i) => Math.max(1.5, Math.log2(1 + (m - stops[i]) / 30)));
  const sum = wts.reduce((a, b) => a + b, 0) || 1;
  const pos = m => {
    if (m <= stops[0]) return 0;
    let acc = 0;
    for (let i = 1; i < stops.length; i++) {
      if (m <= stops[i]) return (acc + wts[i - 1] * ((m - stops[i - 1]) / Math.max(1, stops[i] - stops[i - 1]))) / sum;
      acc += wts[i - 1];
    }
    return 1;
  };
  const X = m => `${(3 + pos(m) * 94).toFixed(2)}%`;
  const W = (a, b) => `${Math.max(1.2, (pos(b) - pos(a)) * 94).toFixed(2)}%`;
  // 그림 아래 시각 글자: 가까운 시각끼리 겹치지 않게 줄을 나눈다(왼쪽부터, 앞 글자와 GAP% 안이면 다음 줄)
  const TICK_GAP = 22,
    TICK_ROW_PX = 28;
  const ticks = (() => {
    const ms = [{
      k: '도착',
      at: eta
    }, {
      k: '접안',
      at: p.etb
    }, {
      k: '호스 분리',
      at: p.hose
    }, {
      k: '이안',
      at: p.etu
    }].filter(m => m.at != null).map(m => ({
      ...m,
      x: 3 + pos(m.at) * 94
    })).sort((a, b) => a.x - b.x);
    const last = [];
    for (const m of ms) {
      let row = last.findIndex(x => m.x - x >= TICK_GAP);
      if (row < 0) row = last.length;
      last[row] = m.x;
      m.row = row;
    }
    return {
      ms,
      h: Math.max(1, last.length) * TICK_ROW_PX + 2
    };
  })();
  return <VesselDrawerView TICK_ROW_PX={TICK_ROW_PX} W={W} X={X} amt={amt} berth={berth} berthOf={berthOf} best={best} bestP={bestP} bname={bname} closeDrawer={closeDrawer} d={d} dark={dark} eta={eta} isScheduler={isScheduler} live={live} me={me} p={p} rateText={rateText} raw={raw} scenarioId={scenarioId} scrollRef={scrollRef} setView={setView} sim={sim} steps={steps} ticks={ticks} tourActive={tourActive} v={v} view={view} />;
}
export default withStyles(VesselDrawer, [styles]);
