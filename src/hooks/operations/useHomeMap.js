import usePortMarkers from "./usePortMarkers.js";
import usePortMap from "./usePortMap.js";
import { useApp } from "../../stores/AppProvider.jsx";
import { useInbox } from "../useInbox.js";
import { activePlan } from "../../stores/workspace.js";
import { useMemo, useState, useEffect, useRef } from "react";
import { spanOf, stateAt, isNight as isNightAt, berthStatus as berthStatusOf } from "../../utils/plan.js";
import { NOW, dayStart, fmt, fmtDur } from "../../utils/time.js";
import { MAP_VIEWS, MAP_FIT, WIND_ALERT_MS, BERTH_ZOOM, measureCtx, tipHtml, escapeHtml, shipIcon } from "../../utils/views/Home.js";
import { MAP_CONTEXT, anchorageFor } from "../../utils/vesselState.js";
import { demCents } from "../../utils/views/Timeline.js";
import { STEP_MIN, poseAt } from "../../utils/vesselMotion.js";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../../components/operations/operations.module.css";
function useHomeMap() {
  const cx = useCssClassNames([styles]);
  const {
    result,
    scen,
    current,
    openVessel,
    go,
    setMailFilter,
    isScheduler,
    drawer
  } = useApp();
  // 11-24 고도화: 반영 여부를 정하지 않은 돌발 상황이 있을 때만 「입항 예정」 아래에 같은 모양의 창을 띄운다.
  const {
    incidents
  } = useInbox();
  // 운영 현황 = 지금 운영 중인 상황 (11-26 사용자 결정). 후보(확정 전 안)는 보이지 않는다.
  //   확정 전: 이전 계획. 따로 없으므로 데이터에 든 예정 ETA · 접안 · 이안(실제 접안 기록)을 최적화 전 계획으로 본다(scen.existing).
  //            (엔진 평가 값으로 바꾸지 않는다 — 이안 시각이 실제와 달라져 막대가 겹침)
  //   확정 뒤: 확정한 계획(확정 스냅숏, 이 데이터셋에서 확정한 것만). 확정 뒤 계획 조건을 고쳐도 그대로다.
  const confirmed = current ? activePlan() : null;
  const plan = useMemo(() => confirmed && confirmed.scenName === scen.name ? {
    id: confirmed.candId,
    label: `확정 계획 v${confirmed.no}`,
    placements: confirmed.placements
  } : scen.existing, [confirmed, scen]);
  const span = useMemo(() => spanOf([plan]), [plan]);
  const START = NOW;
  // 11-26 운영 현황은 계속 바뀌므로 지금부터 72시간까지만 본다 (그래프 · 재생 막대)
  const end = Math.min(START + 72 * 60, Math.max(START + 24 * 60, span.end));
  const ganttRange = useMemo(() => ({
    start: START,
    end
  }), [START, end]);
  const [t, setT] = useState(NOW);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState(null);
  const [berthSel, setBerthSelRaw] = useState(null);
  const [zoom, setZoom] = useState(12);
  const [viewId, setViewId] = useState('piers');
  // 11-25 마우스오버: 'pier:<부두>' 또는 'vessel:<선박>'. 올린 것과 이어진 것(부두 점, 이름표, 간트 줄, 경로)을 강조한다.
  const [hover, setHover] = useState(null);
  const showView = id => {
    setViewId(id);
    mapRef.current?.fitBounds(MAP_VIEWS.find(v => v.id === id).bounds, MAP_FIT);
  };
  const [viewTick, setViewTick] = useState(0); // 지도를 끌어 옮기면 부두 표식 줄을 다시 맞춘다
  const [gView, setGView] = useState('graph');
  // 11-25 부두별 접안 일정: 한 번에 부두 하나만(전체 보기 없음). 처음은 첫 부두.
  const [gPier, setGPier] = useState(null);
  const [gTab, setGTab] = useState('all'); // 'all' = 부두별 접안 일정(전체 선석), 'pier' = 부두별 작업 현황(부두 하나씩)
  // 11-25 스케줄 현황 패널은 아래 일정(그래프, 표)과 겹쳐 없앴다. 부두를 누르면 그 부두로 확대한다.
  const bById = useMemo(() => Object.fromEntries(scen.berths.map(b => [b.id, b])), [scen]);
  const zoomTo = (pos, z = 15.5) => mapRef.current?.setView(pos, z);
  const setBerthSel = id => {
    setBerthSelRaw(id);
    if (id) zoomTo(bById[id].pos, 16);
  };
  const pickPier = pier => {
    setBerthSelRaw(null);
    const pr = piers.find(x => x.id === pier);
    if (pr) zoomTo(pr.berths[0].pos, 15.5);
  };
  // 선박 카드를 닫으면 선택(과 그 배의 이동 경로)도 지운다
  useEffect(() => {
    if (!drawer) setSelected(null);
  }, [drawer]);
  useEffect(() => {
    setT(now => Math.min(now, end));
  }, [end]);
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const clampRef = useRef(null); // 지도 위 상세(툴팁)를 보이는 영역 안으로 (지도 만들 때 채움)
  const markerLayer = useRef(null);
  const routeLayer = useRef(null);
  const routeSignature = useRef(null);
  const markers = useRef(new Map());
  const states = useMemo(() => stateAt(plan, scen, t).sort((a, b) => a.v.eta - b.v.eta), [plan, scen, t]);
  // 정박지 자리: 시간이 흘러도 배마다 같은 자리(정박지별 도착 순 번호로 고정)
  const spotOf = useMemo(() => {
    const out = {};
    const vById = Object.fromEntries(scen.vessels.map(v => [v.id, v]));
    for (const a of MAP_CONTEXT.anchorages) {
      const list = plan.placements.filter(p => vById[p.vid] && anchorageFor(vById[p.vid]).id === a.id).sort((x, y) => (x.eta ?? vById[x.vid].eta) - (y.eta ?? vById[y.vid].eta));
      list.forEach((p, k) => {
        const [lat, lng] = a.spots[k % a.spots.length];
        const round = Math.floor(k / a.spots.length);
        out[p.vid] = [lat - round % 4 * 0.0016, lng + round % 4 * 0.0022 - Math.floor(round / 4) * 0.003];
      });
    }
    return out;
  }, [plan, scen]);

  // 부두(묶음): 데이터셋의 선석 순서를 그대로 따른다.
  const piers = useMemo(() => {
    const out = new Map();
    for (const b of scen.berths) {
      if (!out.has(b.pier)) out.set(b.pier, {
        id: b.pier,
        name: b.pierName,
        berths: []
      });
      out.get(b.pier).berths.push(b);
    }
    return [...out.values()].map(p => ({
      ...p,
      pos: [Math.max(...p.berths.map(b => b.pos[0])) + 0.0013, p.berths[0].pos[1]]
    }));
  }, [scen]);

  // 풍속: 지금 시각부터 24시간 안의 최댓값. 기준 이상일 때만 칩을 띄운다.
  const windAhead = useMemo(() => {
    const ahead = scen.wind.filter(w => w.t >= t - 60 && w.t <= t + 24 * 60);
    if (!ahead.length) return null;
    const top = ahead.reduce((a, b) => b.ms > a.ms ? b : a);
    return top.ms >= WIND_ALERT_MS ? {
      ...top,
      now: ahead.some(w => w.t <= t && t < w.t + 60 && w.ms >= WIND_ALERT_MS)
    } : null;
  }, [scen.wind, t]);
  const isNight = isNightAt(t);
  const gBerths = useMemo(() => (piers.find(pr => pr.id === (gPier ?? piers[0]?.id))?.berths ?? []).map(b => b.id), [piers, gPier]);
  const busyNow = states.filter(st => st.phase === 'berthed').length;
  const waitNow = states.filter(st => st.phase === 'waiting').length;
  const demCount = plan.placements.filter(p => demCents(p) > 0).length;
  const coming = states.filter(state => state.phase === 'coming');
  // 같은 프레임의 라벨·툴팁·탭이 공유한다. 선석마다 전체 계획을 반복 정렬하지 않는다.
  const berthStatuses = useMemo(() => Object.fromEntries(scen.berths.map(berth => [berth.id, berthStatusOf(plan, scen, berth, t)])), [plan, scen, t]);
  const berthStatus = berth => berthStatuses[berth.id];
  const pct = minute => (minute - START) / (end - START) * 100;
  const bands = useMemo(() => {
    const out = [];
    const add = (key, kind, from, to) => {
      const left = Math.max(START, from);
      const right = Math.min(end, to);
      if (right > left) out.push({
        key,
        kind,
        left: (left - START) / (end - START) * 100,
        width: (right - left) / (end - START) * 100
      });
    };
    // 야간 20시~06시 (plan.js isNight와 같은 기준)
    for (let d = dayStart(START) - 1440; d < end; d += 1440) add(`night-${d}`, 'night', d + 20 * 60, d + 30 * 60);
    // 11-26 강풍은 재생 막대에 표시하지 않는다(지도 위 「강풍 관측」 표시로 충분 — 사용자 결정)
    scen.blocks.forEach((b, i) => add(`block-${i}`, 'block', b.start, b.end));
    return out;
  }, [START, end, scen.wind, scen.blocks]);
  const dayTicks = useMemo(() => {
    const out = [{
      key: 'now',
      at: START,
      text: '현재'
    }];
    for (let d = dayStart(START) + 1440; d < end; d += 1440) if (pct(d) > 6) out.push({
      key: d,
      at: d,
      text: fmt(d).split(' ')[0]
    });
    return out;
  }, [START, end]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing) return;
    // 5분씩(팀 엔진의 시간 칸) 나아간다. 속도는 예전과 비슷하게(약 1.4시간/초)
    const timer = window.setInterval(() => setT(now => Math.min(end, now + STEP_MIN)), 60);
    return () => window.clearInterval(timer);
  }, [playing, end]);
  useEffect(() => {
    if (t >= end) setPlaying(false);
  }, [t, end]);

  // 지도 수명과 선박 표식 갱신을 분리합니다. StrictMode 재마운트도 같은 정리 경로를 씁니다.
  usePortMap({
    clampRef,
    cx,
    mapElement,
    mapRef,
    markerLayer,
    markers,
    routeLayer,
    routeSignature,
    setViewTick,
    setZoom
  });
  const near = zoom >= BERTH_ZOOM;
  usePortMarkers({
    bById,
    berthSel,
    berthStatus,
    berthStatuses,
    clampRef,
    cx,
    hover,
    mapElement,
    mapRef,
    markerLayer,
    markers,
    near,
    openVessel,
    pickPier,
    piers,
    plan,
    routeLayer,
    routeSignature,
    scen,
    selected,
    setBerthSel,
    setHover,
    setSelected,
    spotOf,
    states,
    t,
    viewTick,
    zoom
  });
  // eslint-disable-line react-hooks/exhaustive-deps

  // 마우스오버 강조는 표식 내용을 바꾸지 않고 클래스만 붙였다 뗀다(요소가 바뀌면 마우스가 벗어나도 툴팁이 안 닫힘)
  useEffect(() => {
    const hv = hover?.startsWith('vessel:') ? states.find(st => st.v.id === hover.slice(7)) : null;
    const hot = hover?.startsWith('pier:') ? hover.slice(5) : hv ? bById[hv.p.bid]?.pier : null;
    for (const pr of piers) {
      const m = markers.current.get(`pier-${pr.id}`);
      const el = m?.getElement()?.firstElementChild;
      if (!el) continue;
      el.classList.toggle('hl', hot === pr.id);
      el.classList.toggle('dim', !!hot && hot !== pr.id);
      m.setZIndexOffset(hot === pr.id ? 900 : 500);
    }
  }, [hover, piers, states, bById, zoom, viewTick]);

  // 확대 정도에 따라 선박 이름표를 숨긴다(멀리 볼 때 수십 개 이름표가 겹치지 않게, 선택한 선박은 그대로).
  useEffect(() => {
    mapElement.current?.classList.toggle('zoom-far', zoom < 13.5);
  }, [zoom]);
  const openCard = vid => {
    setSelected(vid);
    openVessel(plan.id, vid, {
      at: t
    });
  };
  const step = minutes => {
    setPlaying(false);
    setT(now => Math.max(START, Math.min(end, now + minutes)));
  };
  return {
    START,
    bById,
    bands,
    berthStatus,
    busyNow,
    coming,
    dayTicks,
    demCount,
    end,
    gBerths,
    gPier,
    gTab,
    gView,
    ganttRange,
    go,
    hover,
    incidents,
    isNight,
    isScheduler,
    mapElement,
    openCard,
    pct,
    piers,
    plan,
    playing,
    scen,
    selected,
    setGPier,
    setGTab,
    setGView,
    setHover,
    setMailFilter,
    setPlaying,
    setT,
    showView,
    states,
    step,
    t,
    viewId,
    waitNow,
    windAhead
  };
}
export default useHomeMap;
