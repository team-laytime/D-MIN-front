import { useEffect } from "react";
import { MAP_VIEWS, MAP_FIT } from "../../utils/views/Home.js";
import { MAP_CONTEXT } from "../../utils/vesselState.js";
import L from "leaflet";
function usePortMap({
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
}) {
  // 지도 수명과 선박 표식 갱신을 분리합니다. StrictMode 재마운트도 같은 정리 경로를 씁니다.
  useEffect(() => {
    const map = L.map(mapElement.current, {
      zoomControl: false,
      minZoom: 11,
      maxZoom: 18,
      zoomSnap: 0.5
    });
    // 11-25 「Leaflet」 글자와 국기는 뺀다(필수 아님). OpenStreetMap 저작권 표기는 타일 이용 조건이라 작게 남긴다.
    map.attributionControl.setPrefix(false);
    mapRef.current = map;
    L.control.zoom({
      position: 'bottomright'
    }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      className: cx('home-base-tiles'),
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    map.fitBounds(MAP_VIEWS[0].bounds, MAP_FIT);
    setZoom(map.getZoom());
    map.on('zoomend', () => setZoom(map.getZoom()));
    map.on('moveend', () => setViewTick(x => x + 1));
    // 11-26 지도 위 상세(툴팁)가 지도 밖으로 나가 잘리지 않게, 열릴 때 · 지도를 옮길 때 지도 안으로 밀어 넣는다
    //   기준은 실제로 보이는 영역: 지도 요소와, 넘치는 부분을 가리는 바깥 틀들의 겹치는 부분
    const visibleRect = () => {
      let {
        left,
        top,
        right,
        bottom
      } = map.getContainer().getBoundingClientRect();
      for (let p = map.getContainer().parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const b = p.getBoundingClientRect();
        left = Math.max(left, b.left);
        top = Math.max(top, b.top);
        right = Math.min(right, b.right);
        bottom = Math.min(bottom, b.bottom);
      }
      return {
        left,
        top,
        right,
        bottom
      };
    };
    const clampTip = tip => {
      const el = tip?.getElement?.();
      if (!el) return;
      el.style.marginLeft = '';
      el.style.marginTop = '';
      requestAnimationFrame(() => {
        const r = el.getBoundingClientRect(),
          c = visibleRect(),
          pad = 6;
        const dx = r.right > c.right - pad ? c.right - pad - r.right : r.left < c.left + pad ? c.left + pad - r.left : 0;
        const dy = r.bottom > c.bottom - pad ? c.bottom - pad - r.bottom : r.top < c.top + pad ? c.top + pad - r.top : 0;
        el.style.marginLeft = dx ? `${dx}px` : '';
        el.style.marginTop = dy ? `${dy}px` : '';
      });
    };
    map.on('tooltipopen', e => clampTip(e.tooltip));
    clampRef.current = clampTip;
    map.on('moveend zoomend', () => map.eachLayer(l => {
      const tip = l.getTooltip?.();
      if (tip && l.isTooltipOpen?.()) clampTip(tip);
    }));
    // 11-25 배 움직임 애니메이션: 5분 칸 사이를 CSS 전환으로 채운다. 확대, 축소 중에는 끈다(배가 늦게 따라오는 것 방지).
    const el = mapElement.current;
    el.classList.add('anim');
    let animTimer = 0;
    map.on('zoomstart', () => {
      window.clearTimeout(animTimer);
      el.classList.remove('anim');
    });
    map.on('zoomend', () => {
      animTimer = window.setTimeout(() => el.classList.add('anim'), 80);
    });
    for (const anchorage of MAP_CONTEXT.anchorages) {
      L.circle(anchorage.center, {
        radius: 900,
        color: '#e9a83a',
        weight: 1,
        dashArray: '4 4',
        fillColor: '#e9a83a',
        fillOpacity: 0.035,
        interactive: false
      }).addTo(map);
    }
    routeLayer.current = L.layerGroup().addTo(map);
    markerLayer.current = L.layerGroup().addTo(map);
    const resize = new ResizeObserver(() => map.invalidateSize({
      pan: false
    }));
    resize.observe(mapElement.current);
    return () => {
      resize.disconnect();
      markers.current.clear();
      routeSignature.current = null;
      markerLayer.current = null;
      routeLayer.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, []);
}
export default usePortMap;
