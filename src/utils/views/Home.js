import { fmtFull } from "../time.js";
import L from "leaflet";
import { classNames, scopeMarkup } from "../../styles/classNames.js";
import styles from "../../components/operations/operations.module.css";
const MAP_BOUNDS = [[35.398, 129.359], [35.509, 129.484]];
const MAP_FIT = {
  padding: [24, 24]
};
const MAP_VIEWS = [{
  id: 'piers',
  label: '부두',
  bounds: [[35.4735, 129.356], [35.5055, 129.3995]]
}, {
  id: 'sea',
  label: '부이, 정박지',
  bounds: [[35.394, 129.412], [35.456, 129.477]]
}, {
  id: 'all',
  label: '전체',
  bounds: MAP_BOUNDS
}];
const BERTH_ZOOM = 14.5;
const WIND_ALERT_MS = 14;
const tipHtml = ({
  title,
  sub,
  chip,
  tone = 'idle',
  meter,
  big,
  rows = [],
  hint
}) => scopeMarkup([styles], `<div class="tip">
  <div class="tip-head"><b>${escapeHtml(title)}</b>${chip ? `<span class="tip-chip ${tone}">${escapeHtml(chip)}</span>` : ''}</div>
  ${sub ? `<div class="tip-sub">${escapeHtml(sub)}</div>` : ''}
  ${meter ? `<div class="tip-meter">${meter.map(m => `<span class="${m}"></span>`).join('')}</div>` : ''}
  ${big ? `<div class="tip-big"><b>${escapeHtml(big.value)}</b><span>${escapeHtml(big.label)}</span></div>` : ''}
  ${rows.length ? `<dl class="tip-rows">${rows.map(([k, v, cls, pct]) => `<dt>${escapeHtml(k)}</dt><dd class="${cls ?? ''}">${escapeHtml(v)}</dd>${pct != null ? `<span class="tip-pct"><span class="tip-bar"><i style="width:${Math.round(pct * 100)}%"></i></span>${Math.round(pct * 100)}%</span>` : '<span></span>'}`).join('')}</dl>` : ''}
  ${hint ? `<div class="tip-hint">${escapeHtml(hint)}</div>` : ''}
</div>`);
let measureCanvas = null;
const measureCtx = () => (measureCanvas ??= document.createElement('canvas')).getContext('2d');
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[char]);
const weekdayOf = min => WEEK[new Date(`${fmtFull(min).replace(' ', 'T')}:00Z`).getUTCDay()];
function shipIcon({
  name,
  phase,
  cog,
  selected,
  ticking,
  extra = '',
  next = 0
}) {
  return L.divIcon({
    className: classNames([styles], 'home-map-vessel-wrap'),
    html: scopeMarkup([styles], `<div class="home-map-vessel ${phase}${selected ? ' selected' : ''}${next ? ' next' : ''}${ticking ? ' ticking' : ''}"><svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true">${ticking ? '<circle class="home-dem-ring" r="11" fill="none" stroke-dasharray="3 2"/>' : ''}<g transform="rotate(${cog})"><path d="M0 -9 L4.5 -3 L4.5 8 L-4.5 8 L-4.5 -3 Z"/><rect x="-2.5" y="2" width="5" height="3"/></g></svg>${next ? `<span class="home-map-vessel-no">${next}</span>` : ''}<span class="home-map-vessel-label">${escapeHtml(name)}${extra ? ` <em>${escapeHtml(extra)}</em>` : ''}</span></div>`),
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
}
const PHASE_TEXT = {
  coming: '입항 전',
  waiting: '정박지 대기',
  berthed: '작업 중',
  left: '떠남'
};
export { MAP_BOUNDS };
export { MAP_FIT };
export { MAP_VIEWS };
export { BERTH_ZOOM };
export { WIND_ALERT_MS };
export { tipHtml };
export { measureCanvas };
export { measureCtx };
export { WEEK };
export { escapeHtml };
export { weekdayOf };
export { shipIcon };
export { PHASE_TEXT };
