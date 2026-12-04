import { fmt } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 생산계획과 탱크 재고: 탱크 묶음마다 시간별 재고 흐름(기존 계획대로, 최적화 전), 안전 범위 띠, 주별 생산, 공정 투입 */
function TankPlan({
  tanks,
  basis = '기존 계획대로',
  win,
  safe,
  inputs
}) {
  const cx = useCssClassNames([styles]);
  if (!tanks.length) return null;
  const weeks = tanks[0].weeks;
  const W = 600,
    H = 56;
  // 시간축: 기준 시각부터 계획 창 끝까지. 0시 눈금
  const t0 = win.start,
    t1 = win.end;
  const x = t => (t - t0) / Math.max(1, t1 - t0) * W;
  const days = [];
  for (let t = t0 + ((15 * 60 - t0) % 1440 + 1440) % 1440; t < t1; t += 1440) days.push(t);
  const rate = r => r == null ? '-' : r >= 0 ? `생산 ${Math.round(r).toLocaleString()}` : `투입 ${Math.round(-r).toLocaleString()}`;
  const [lo, hi] = safe;
  const y = pct => H - Math.max(0, Math.min(100, pct)) / 100 * H;
  return <section className={cx("tp")}>
      <header className={cx("tp-head")}>
        <h3>생산계획과 탱크 재고</h3>
        <div className={cx("tp-inputs")}>{inputs}</div>
      </header>
      <table className={cx("tp-table")}>
        <colgroup><col className={cx("tp-c-name")} /><col className={cx("tp-c-now")} /><col />{weeks.map(w => <col key={w.from} className={cx("tp-c-rate")} />)}</colgroup>
        <thead>
          <tr>
            <th>탱크 묶음</th>
            <th className={cx("r")}>현재</th>
            <th className={cx("tp-axis-h")}>
              <span className={cx("tp-axis-t")}>재고 흐름 <small>{basis}</small></span>
              <svg className={cx("tp-axis")} viewBox={`0 0 ${W} 14`} preserveAspectRatio="none" aria-hidden="true">
                {days.map(t => <line key={t} x1={x(t)} x2={x(t)} y1={8} y2={14} />)}
              </svg>
              <div className={cx("tp-days")}>{days.map(t => <span key={t} style={{
                left: `${x(t) / W * 100}%`
              }}>{fmt(t).slice(0, 5)}</span>)}</div>
            </th>
            {weeks.map((w, i) => <th key={w.from} className={cx("r")}>{i === 0 ? '이번 주' : `${fmt(w.from).slice(0, 5)}부터`} <small>t/h</small></th>)}
          </tr>
        </thead>
        <tbody>
          {tanks.map(t => {
          const f = t.base;
          const step = f?.step ?? 60;
          const fs = f?.start ?? null;
          const pts = f ? f.lv.map((lv, i) => [x(fs + i * step), y(lv / t.cap * 100), lv / t.cap * 100]).filter(([px]) => px >= 0 && px <= W) : [];
          const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
          const minP = pts.length ? Math.min(...pts.map(p => p[2])) : null;
          const maxP = pts.length ? Math.max(...pts.map(p => p[2])) : null;
          const out = pts.some(p => p[2] < lo || p[2] >= hi);
          const known = t.cap != null && t.start != null; // 용량 · 기준 시각 재고는 후보 A를 계산하면 채워진다
          const now = known ? t.start / t.cap * 100 : null;
          return <tr key={t.name}>
                <th>{t.name}{t.count != null && <small>{t.count}개</small>}</th>
                <td className={cx("r tp-now")}><b>{now != null ? `${now.toFixed(0)}%` : '—'}</b></td>
                <td className={cx("tp-spark")}>
                  {!known ? <span className={cx("tp-wait")}>재고 흐름은 후보 계산 뒤에 표시</span> : <>
                  <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${t.name} 재고 ${minP?.toFixed(0)}~${maxP?.toFixed(0)}%`}>
                    <rect x={0} y={y(hi)} width={W} height={y(lo) - y(hi)} className={cx("tp-band")} />
                    {days.map(d => <line key={d} x1={x(d)} x2={x(d)} y1={0} y2={H} className={cx("tp-grid")} />)}
                    <path d={`${line} L${pts.at(-1)?.[0] ?? 0},${H} L0,${H} Z`} className={cx("tp-area")} />
                    <path d={line} className={cx(`tp-line ${out ? 'out' : ''}`)} vectorEffect="non-scaling-stroke" />
                  </svg>
                  <span className={cx("tp-range")}>{minP != null ? `${minP.toFixed(0)}~${maxP.toFixed(0)}%` : '-'}</span>
                  </>}
                </td>
                {weeks.map((w, i) => {
              const r = t.weeks[i]?.rate;
              return <td key={w.from} className={cx(`r tp-rate ${r >= 0 ? 'up' : 'down'}`)}>{rate(r)}</td>;
            })}
              </tr>;
        })}
        </tbody>
      </table>
    </section>;
}

/** 기준 시각에 이미 접안해 작업 중인 배: 예상 이안 시각부터 그 선석에 계획 대상 배가 들어갈 수 있다 */
export default withStyles(TankPlan, [styles]);
