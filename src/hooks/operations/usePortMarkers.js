import { useEffect } from "react";
import { fmt, fmtDur } from "../../utils/time.js";
import { measureCtx, tipHtml, escapeHtml, shipIcon } from "../../utils/views/Home.js";
import { MAP_CONTEXT, anchorageFor } from "../../utils/vesselState.js";
import { poseAt } from "../../utils/vesselMotion.js";
import L from "leaflet";
import { seaRoute, arriveRoute } from "../../utils/seaRoutes.js";
import { scopeMarkup } from "../../styles/classNames.js";
import styles from "../../components/operations/operations.module.css";
function usePortMarkers({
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
}) {
  useEffect(() => {
    if (!mapRef.current || !markerLayer.current) return;
    const wanted = new Set();
    const update = (key, pos, icon, title, tooltip, onClick, zIndexOffset = 0, hoverKey = null) => {
      wanted.add(key);
      let marker = markers.current.get(key);
      if (!marker) {
        marker = L.marker(pos, {
          icon,
          zIndexOffset
        }).addTo(markerLayer.current); // title을 주면 브라우저 기본 툴팁이 상세 창을 가린다
        marker.getElement()?.setAttribute('aria-label', title);
        markers.current.set(key, marker);
      } else {
        const before = marker.getLatLng();
        if (before.lat !== pos[0] || before.lng !== pos[1]) marker.setLatLng(pos);
        if (marker.options.zIndexOffset !== zIndexOffset) marker.setZIndexOffset(zIndexOffset);
        // 내용이 같으면 아이콘을 다시 만들지 않는다(마우스오버 중 깜빡임과 툴팁 닫힘 방지)
        if (marker.options.icon?.options?.html !== icon.options.html) {
          marker.setIcon(icon);
          marker.getElement()?.setAttribute('aria-label', title);
        }
      }
      // 클릭 시각과 대상은 최신 값으로 바꾸되 이벤트 자체는 한 번만 연결한다.
      marker._homeClick = onClick;
      if (!marker._homeClickBound) {
        marker.on('click', () => marker._homeClick?.());
        marker._homeClickBound = true;
      }
      // 우리 마우스오버 처리만 떼고 붙인다(Leaflet 툴팁이 쓰는 mouseover/mouseout은 건드리지 않는다)
      if (marker._homeHoverKey !== hoverKey) {
        if (marker._hov) {
          marker.off('mouseover', marker._hov.on);
          marker.off('mouseout', marker._hov.off);
        }
        marker._hov = null;
        marker._homeHoverKey = hoverKey;
        if (hoverKey) {
          marker._hov = {
            on: () => setHover(hoverKey),
            off: () => setHover(h => h === hoverKey ? null : h)
          };
          marker.on('mouseover', marker._hov.on);
          marker.on('mouseout', marker._hov.off);
        }
      }
      if (tooltip) {
        if (marker.getTooltip()) {
          if (marker.getTooltip().getContent() !== tooltip) {
            marker.setTooltipContent(tooltip);
            if (marker.isTooltipOpen()) clampRef.current?.(marker.getTooltip());
          }
        } // 내용이 바뀌면 크기도 바뀐다
        else marker.bindTooltip(tooltip, {
          direction: 'auto',
          offset: [14, 0],
          className: cx('home-map-tip'),
          opacity: 1
        });
      } else if (marker.getTooltip()) marker.unbindTooltip();
    };
    const open = vid => {
      setSelected(vid);
      openVessel(plan.id, vid, {
        at: t
      });
    };
    const hoverVessel = hover?.startsWith('vessel:') ? states.find(st => st.v.id === hover.slice(7)) : null;
    const hotPier = hover?.startsWith('pier:') ? hover.slice(5) : hoverVessel ? bById[hoverVessel.p.bid]?.pier : null;
    // 부두(묶음) 표식: 멀리 볼 때. 작업 중 선석 수 / 전체 선석 수.
    // 11-25 부두 표식은 확대와 상관없이 늘 제자리에 있다. 가까이 보면 육지 쪽(서쪽)에 전체 이름표,
    //   멀리 보면(확대 13.5 미만) 부두끼리 몇 px밖에 안 떨어져 겹치므로 짧은 이름표(SK3 + 상태 점)를
    //   남북으로 이웃한 부두끼리 왼쪽, 오른쪽에 번갈아 붙인다.
    const compact = zoom < 13.5;
    // 이름표 자리 고르기(화면 픽셀 기준): 실제 글자 폭을 재고, 부두 점 둘레의 여러 후보(왼쪽, 위, 아래, 오른쪽과
    //   그 위아래로 조금씩 민 자리) 가운데 먼저 놓인 이름표와 겹침이 가장 적은 자리를 쓴다. 가까이 보면 육지 쪽(왼쪽)을 먼저.
    const fullText = pr => {
      const sts = pr.berths.map(b => berthStatus(b));
      const busy = sts.filter(x => x.key === 'busy').length;
      const nm = pr.id === 'BUOY' ? '부이' : pr.id === 'GAS' ? '가스부두' : `${pr.id}부두`;
      return `${nm}  ${sts.some(x => x.key === 'blocked') ? '사용 불가' : busy ? `${busy}/${pr.berths.length} 작업` : '비어 있음'}`;
    };
    const offsetOf = new Map();
    const pierMarks = [];
    if (mapRef.current) {
      const fs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1;
      const ctx = measureCtx();
      const placed = [];
      // 11-25 축소했을 때(확대 13.5 미만): 부두가 몇 px 안에 몰리므로 이름표를 지도 왼쪽 위에 세로 목록으로 모은다.
      //   연결선은 긋지 않는다(사용자 결정). 실제 위치는 부두 점과 마우스오버 강조로 본다.
      const colIds = new Set();
      // 11-26 지도 왼쪽 위 상황 표시(강풍 관측 · 야간)가 있으면 그 자리를 먼저 비워 두고 부두 이름표는 그 아래 · 옆으로 피한다
      const ctxBox = (() => {
        const el = mapElement.current?.parentElement?.querySelector('.home-map-context');
        if (!el || !el.children.length) return null;
        const c = mapElement.current.getBoundingClientRect(),
          r = el.getBoundingClientRect();
        return {
          x: r.left - c.left - 4,
          y: r.top - c.top - 4,
          w: r.width + 8,
          h: r.height + 8
        };
      })();
      if (ctxBox) placed.push(ctxBox);
      if (compact) {
        const h = 11 * fs * 1.25 + 10;
        const step = h + 4;
        const top0 = ctxBox ? ctxBox.y + ctxBox.h + 4 : 10;
        piers.forEach((pr, i) => {
          const pt = mapRef.current.latLngToContainerPoint(pr.berths[0].pos);
          const x = 10,
            y = top0 + i * step;
          offsetOf.set(pr.id, {
            x: x - pt.x,
            y: y - pt.y
          });
          colIds.add(pr.id);
          ctx.font = `700 ${11 * fs}px "IBM Plex Sans KR", sans-serif`;
          placed.push({
            x,
            y,
            w: ctx.measureText(fullText(pr)).width + 34,
            h
          });
          const sts = pr.berths.map(b => berthStatus(b));
          const tone = sts.some(x2 => x2.key === 'blocked') ? 'blocked' : sts.some(x2 => x2.key === 'busy') ? 'busy' : 'idle';
          pierMarks.push({
            id: pr.id,
            at: pr.berths[0].pos,
            tone,
            to: null
          });
        });
      }
      const area = a => placed.reduce((n, b) => n + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
      for (const pr of [...piers].sort((a, b) => b.berths[0].pos[0] - a.berths[0].pos[0])) {
        if (colIds.has(pr.id)) continue;
        const pt = mapRef.current.latLngToContainerPoint(pr.berths[0].pos);
        const text = fullText(pr);
        ctx.font = `700 ${11 * fs}px "IBM Plex Sans KR", sans-serif`;
        const w = ctx.measureText(text).width + 34;
        const h = 11 * fs * 1.25 + 10;
        const g = 6;
        const L = {
            x: -g - w,
            y: -h / 2
          },
          R = {
            x: g + 8,
            y: -h / 2
          },
          T = {
            x: -w / 2,
            y: -g - 6 - h
          },
          B = {
            x: -w / 2,
            y: g + 6
          };
        const base = [L, T, B, R];
        const cand = [...base];
        for (const k of [1, 2]) for (const c of [L, R]) cand.push({
          x: c.x,
          y: c.y - k * h
        }, {
          x: c.x,
          y: c.y + k * h
        });
        let best = cand[0];
        let bestA = Infinity;
        for (const c of cand) {
          const a = area({
            x: pt.x + c.x,
            y: pt.y + c.y,
            w,
            h
          });
          if (a < bestA) {
            best = c;
            bestA = a;
          }
          if (a === 0) break;
        }
        placed.push({
          x: pt.x + best.x,
          y: pt.y + best.y,
          w,
          h
        });
        offsetOf.set(pr.id, best);
        // 이름표가 점에서 떨어져 있으면 점 → 이름표 가장 가까운 변까지 짧은 선
        const nx = Math.max(best.x, Math.min(0, best.x + w)),
          ny = Math.max(best.y, Math.min(0, best.y + h));
        const sts = pr.berths.map(b => berthStatus(b));
        const tone = sts.some(x => x.key === 'blocked') ? 'blocked' : sts.some(x => x.key === 'busy') ? 'busy' : 'idle';
        pierMarks.push({
          id: pr.id,
          at: pr.berths[0].pos,
          tone,
          to: Math.hypot(nx, ny) > 10 ? mapRef.current.containerPointToLatLng([pt.x + nx, pt.y + ny]) : null
        });
      }
    }
    const posStyle = id => {
      const o = offsetOf.get(id);
      return o ? `transform:translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)` : '';
    };
    // 11-25 선석 번호가 보일 만큼 확대하면(near) 부두 이름표와 부두 점은 숨기고 선석 표식만 남긴다
    for (const pier of piers) {
      if (near) continue;
      const sts = pier.berths.map(b => berthStatus(b));
      const busy = sts.filter(s => s.key === 'busy').length;
      const blocked = sts.some(s => s.key === 'blocked');
      const key = blocked ? 'blocked' : busy ? 'busy' : 'idle';
      const at = pier.berths[0].pos;
      const tooltip = tipHtml({
        title: pier.name,
        chip: blocked ? '사용 불가 있음' : `${busy}/${pier.berths.length} 작업`,
        tone: blocked ? 'bad' : busy ? 'ok' : 'idle',
        meter: sts.map(x => x.key === 'busy' ? 'on' : x.key === 'blocked' ? 'bad' : ''),
        rows: pier.berths.map((b, i) => {
          const o = sts[i].occupant;
          return [b.label.replace(/^.*부두\s?/, '') || b.label, o ? `${o.v?.name ?? ''}` : sts[i].next ? `비어 있음, 다음 ${fmt(sts[i].next.etb).split(' ')[1]}` : sts[i].text, o ? 'busy' : 'idle', o ? o.progress : null];
        })
      });
      update(`pier-${pier.id}`, at, L.divIcon({
        className: cx('home-map-label-wrap'),
        html: scopeMarkup([styles], `<span class="hud-tag st-${key}" style="${posStyle(pier.id)}"><i></i><b>${escapeHtml(pier.id === 'BUOY' ? '부이' : pier.id === 'GAS' ? '가스부두' : `${pier.id}부두`)}</b><em>${blocked ? '사용 불가' : busy ? `${busy}/${pier.berths.length} 작업` : '비어 있음'}</em></span>`),
        iconSize: [0, 0]
      }), pier.name, tooltip, () => pickPier(pier.id), 500, `pier:${pier.id}`);
    }
    // 선석 표식: 가까이 볼 때만
    if (near) {
      for (const berth of scen.berths) {
        const st = berthStatus(berth);
        const tooltip = tipHtml({
          title: berth.label,
          chip: st.key === 'busy' ? '작업 중' : st.text,
          tone: st.key === 'busy' ? 'ok' : st.key === 'blocked' ? 'bad' : 'idle',
          rows: [st.occupant ? ['선박', `${st.occupant.v?.name ?? st.occupant.p.vid}, 진행 ${Math.round(st.occupant.progress * 100)}%`] : ['다음 접안', st.next ? fmt(st.next.etb) : '예정 없음'], ['받을 수 있는 배', `DWT ${berth.maxDwt?.toLocaleString() ?? '-'} 이하, 흘수 ${berth.maxDraft ?? '-'}m 이하`]],
          hint: berth.approxPos ? '위치는 근사값' : null
        });
        update(`berth-${berth.id}`, berth.pos, L.divIcon({
          className: cx('home-map-label-wrap'),
          html: scopeMarkup([styles], `<span class="home-map-berth st-${st.key}${berthSel === berth.id ? ' sel' : ''}">${escapeHtml(berth.label)}</span>`),
          iconSize: [0, 0]
        }), berth.name, tooltip, () => setBerthSel(berth.id), 500);
      }
    }
    // 11-25 범례 없이 읽히게: 곧 접안할 배(6시간 안, 최대 4척)는 이름 옆에 「→ 선석 시각」과 바다 경로를 늘 보인다.
    for (const a of MAP_CONTEXT.anchorages) {
      const n = states.filter(st => st.phase === 'waiting' && anchorageFor(st.v).id === a.id).length;
      update(`anch-${a.id}`, [a.center[0] + 0.011, a.center[1]], L.divIcon({
        className: cx('home-map-label-wrap'),
        html: scopeMarkup([styles], `<span class="home-map-anchorage">${escapeHtml(a.label)} <b>${n ? `대기 ${n}척` : '대기 없음'}</b></span>`),
        iconSize: [0, 0]
      }), a.label, null, null, 300);
    }
    const placeOf = {};
    for (const state of states) {
      // 11-25 배 위치는 재생 시각에 맞춰 바다 경로 위를 이어서 움직인다(vesselMotion.js)
      const anch = anchorageFor(state.v);
      const berth = bById[state.p.bid];
      const pose = berth && spotOf[state.v.id] ? poseAt(state, t, spotOf[state.v.id], anch.id, berth) : null;
      if (!pose) continue;
      const pos = pose.pos;
      placeOf[state.v.id] = pos;
      const isSelected = selected === state.v.id;
      const v = state.v;
      update(`vessel-${v.id}`, pos, shipIcon({
        name: v.name,
        phase: pose.moving === 'out' ? 'left' : pose.moving ? 'coming' : state.phase,
        cog: Math.round(pose.cog),
        selected: isSelected,
        ticking: false,
        extra: isSelected && state.phase === 'waiting' ? `→ ${bById[state.p.bid]?.label ?? state.p.bid} ${fmt(state.p.etb).split(' ')[1]} 접안` : state.phase === 'berthed' && isSelected ? `작업 중, ${fmt(state.p.etu).split(' ')[1]} 이안` : ''
      }), `${v.name} 선박 카드`, tipHtml({
        title: v.fullName ?? v.name,
        sub: [v.nameEn, v.cls].filter(Boolean).join(', '),
        chip: state.phase === 'waiting' ? '정박지 대기' : state.phase === 'berthed' ? '작업 중' : '이동 중',
        tone: state.phase === 'waiting' ? 'warn' : state.phase === 'berthed' ? 'ok' : 'idle',
        big: state.phase === 'berthed' ? {
          value: fmtDur(Math.max(0, state.p.etu - t)),
          label: '뒤 이안'
        } : {
          value: fmtDur(Math.max(0, state.p.etb - t)),
          label: `뒤 ${bById[state.p.bid]?.label ?? state.p.bid} 접안`
        },
        rows: [['화물', `${v.product} ${v.dir}, ${v.ton?.toLocaleString() ?? '-'}t`], ['도착', fmt(v.eta)], [state.phase === 'berthed' ? '접안' : '접안 예정', fmt(state.p.etb)], ['이안', fmt(state.p.etu)]]
      }), () => open(v.id), isSelected ? 1200 : 800, `vessel:${v.id}`);
    }
    for (const [key, marker] of markers.current) {
      if (!wanted.has(key)) {
        markerLayer.current.removeLayer(marker);
        markers.current.delete(key);
      }
    }
    // 이동 가이드선 (11-24 화면 리뷰 결정): 스케줄된 배 전부가 아니라 「선택한 배」의 예상 이동 경로만 그린다.
    //   배를 누르면 선박 카드(제원 등)는 그대로 열리고, 그 배가 배정된 선석으로 가는 길만 지도에 나타난다.
    //   색 지도 위에서도 보이게 흰 테두리를 깔고, 구간마다 진행 방향 화살표를 둔다.
    //   이름표는 접안이 빠른 순서로 몇 척만 쌓고 나머지는 「외 N척」으로 줄인다.
    const routeStates = states.filter(state => (state.v.id === selected || state.v.id === hoverVessel?.v.id) && (state.phase === 'waiting' || state.phase === 'coming'));
    const signature = JSON.stringify([near ? [] : pierMarks, hotPier, selected, routeStates.map(state => [state.v.id, state.phase, state.p.bid, spotOf[state.v.id]])]);
    if (routeSignature.current?.key === signature && routeSignature.current.plan === plan && routeSignature.current.scen === scen) return;
    routeSignature.current = {
      key: signature,
      plan,
      scen
    };
    routeLayer.current.clearLayers();
    for (const m of near ? [] : pierMarks) {
      const color = m.tone === 'busy' ? '#3ccf91' : m.tone === 'blocked' ? '#f2555d' : '#93a3b4';
      if (m.to) {
        if (m.strong) L.polyline([m.at, m.to], {
          color: '#06090d',
          weight: 4,
          opacity: 0.55,
          interactive: false
        }).addTo(routeLayer.current);
        L.polyline([m.at, m.to], {
          color,
          weight: m.strong ? 2 : 1.2,
          opacity: 1,
          interactive: false
        }).addTo(routeLayer.current);
      }
      const hot = hotPier === m.id;
      if (hot) L.circleMarker(m.at, {
        radius: 11,
        color,
        weight: 2,
        fill: false,
        opacity: 0.9,
        interactive: false
      }).addTo(routeLayer.current);
      L.circleMarker(m.at, {
        radius: hot ? 6 : 4,
        color: '#0a0f15',
        weight: 1.5,
        fillColor: color,
        fillOpacity: hotPier && !hot ? 0.45 : 1,
        interactive: false
      }).addTo(routeLayer.current);
    }
    const arrow = (a, b, color, opacity) => {
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const deg = Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI;
      L.marker(mid, {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: cx('home-route-arrow-wrap'),
          html: scopeMarkup([styles], `<span class="home-route-arrow" style="transform:translate(-50%,-50%) rotate(${deg}deg);color:${color};opacity:${opacity}">▲</span>`),
          iconSize: [0, 0]
        })
      }).addTo(routeLayer.current);
    };
    // 경로: 누른 배 하나만(기본은 안 그린다). 바다로만 간다(seaRoutes.js).
    for (const state of states) {
      if (state.v.id !== selected && state.v.id !== hoverVessel?.v.id || !(state.phase === 'waiting' || state.phase === 'coming')) continue;
      const berth = bById[state.p.bid];
      if (!berth) continue;
      // 11-25 정박지 자리에서 선석까지 물길. 아직 들어오는 중이면 입구 → 정박지 자리 물길을 앞에 붙인다
      const spot = spotOf[state.v.id];
      if (!spot) continue;
      const toBerth = seaRoute(spot, anchorageFor(state.v).id, berth);
      const path = state.phase === 'coming' ? [...arriveRoute(spot), ...toBerth.slice(1)] : toBerth;
      const sel = state.v.id === selected;
      const color = sel ? '#ff7043' : '#ffab8f';
      const op = sel ? 0.95 : 0.6;
      L.polyline(path, {
        color: '#ffffff',
        weight: sel ? 6 : 4,
        opacity: 0.6,
        interactive: false,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(routeLayer.current);
      L.polyline(path, {
        color,
        weight: sel ? 3 : 2,
        dashArray: '8 5',
        opacity: op,
        interactive: false,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(routeLayer.current);
      for (let i = 0; i < path.length - 1; i++) if (i % 2 === 0) arrow(path[i], path[i + 1], color, op);
    }
  }, [plan, scen, states, selected, t, openVessel, berthSel, near, piers, bById, zoom, viewTick, hover, spotOf, berthStatuses]); // eslint-disable-line react-hooks/exhaustive-deps

  // 마우스오버 강조는 표식 내용을 바꾸지 않고 클래스만 붙였다 뗀다(요소가 바뀌면 마우스가 벗어나도 툴팁이 안 닫힘)
}
export default usePortMarkers;
