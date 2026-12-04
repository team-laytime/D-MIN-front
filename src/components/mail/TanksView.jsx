import ownedStyles from "../reports/reports.module.css";
import { toMin, dayStart, fmt } from "../../utils/time.js";
import { tons, SHIP_MAX } from "../../utils/views/MailBody.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function TanksView({
  B,
  H,
  L,
  R,
  T,
  W,
  plan,
  prod,
  tanks
}) {
  const cx = useCssClassNames([ownedStyles]);
  return <div className={cx("mlb-tanks")}>
      {tanks.map(k => {
      const lv = k.levels_t ?? [];
      const t0 = toMin(k.start),
        step = k.step_min ?? 60;
      const t1 = t0 + (lv.length - 1) * step;
      const x = m => L + (m - t0) / Math.max(1, t1 - t0) * (W - L - R);
      const y = pct => T + (1 - pct / 100) * (H - T - B);
      const pct = v => v / k.capacity_t * 100;
      const lo = pct(k.safe_min_t),
        hi = pct(k.safe_max_t);
      const line = lv.map((v, i) => `${i ? 'L' : 'M'}${x(t0 + i * step).toFixed(1)},${y(pct(v)).toFixed(1)}`).join(' ');
      const days = [];
      for (let m = dayStart(t0) + 1440; m < t1; m += 1440) days.push(m);
      const weeks = prod[k.tank] ?? [];
      const rateText = r => r >= 0 ? `생산 ${Math.round(r).toLocaleString()} t/h` : `공정 투입 ${Math.round(-r).toLocaleString()} t/h`;
      const ships = plan.placements.filter(p => p.tank === k.tank);
      return <section key={k.tank} className={cx("mlb-tank")}>
            <header>
              <b>{k.tank}</b>
              <span>탱크 {k.tanks}기, 현재 {pct(k.initial_t).toFixed(0)}%, 기간 중 {pct(Math.min(...lv)).toFixed(0)}~{pct(Math.max(...lv)).toFixed(0)}%</span>
            </header>
            <div className={cx("mlb-tank-body")}>
              <svg viewBox={`0 0 ${W} ${H}`} className={cx("mlb-tank-chart")} role="img" aria-label={`${k.tank} 재고 흐름`}>
                <rect x={L} y={y(hi)} width={W - L - R} height={y(lo) - y(hi)} className={cx("mlb-t-band")} />
                {[0, 50, 100].map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={cx("mlb-g-grid")} /><text x={L - 4} y={y(v) + 3} textAnchor="end" className={cx("mlb-g-tick")}>{v}%</text></g>)}
                {days.map(m => <g key={m}><line x1={x(m)} x2={x(m)} y1={T} y2={H - B} className={cx("mlb-g-grid")} /><text x={x(m)} y={H - 6} textAnchor="middle" className={cx("mlb-g-tick")}>{fmt(m).slice(0, 5)}</text></g>)}
                {/* 안전 상한, 하한: 굵은 점선 + 오른쪽에 %와 톤 */}
                {[['상한', hi, k.safe_max_t], ['하한', lo, k.safe_min_t]].map(([nm, p, t]) => <g key={nm}>
                    <line x1={L} x2={W - R} y1={y(p)} y2={y(p)} className={cx("mlb-t-limit")} />
                    <text x={W - R + 6} y={y(p) - 2} className={cx("mlb-t-limit-t")}>{nm} {Math.round(p)}%</text>
                    <text x={W - R + 6} y={y(p) + 11} className={cx("mlb-t-limit-s")}>{tons(t)}</text>
                  </g>)}
                <path d={line} className={cx("mlb-t-line")} />
                {/* 기간 중 최고, 최저 지점과 톤 */}
                {(() => {
              if (!lv.length) return null;
              let iMax = 0,
                iMin = 0;
              lv.forEach((v, i) => {
                if (v > lv[iMax]) iMax = i;
                if (v < lv[iMin]) iMin = i;
              });
              const pt = (i, top) => {
                const px = x(t0 + i * step),
                  py = y(pct(lv[i]));
                const tx = Math.min(W - R - 4, Math.max(L + 4, px));
                const anchor = px > W - R - 70 ? 'end' : px < L + 70 ? 'start' : 'middle';
                const ty = top ? Math.max(T - 6, py - 8) : Math.min(H - B + 0, py + 16);
                return <g key={top ? 'max' : 'min'}>
                        <circle cx={px} cy={py} r={3.5} className={cx(`mlb-t-pt ${top ? 'max' : 'min'}`)} />
                        <text x={tx} y={ty} textAnchor={anchor} className={cx("mlb-t-pt-t")}>{top ? '최고' : '최저'} {tons(lv[i])} <tspan className={cx("mlb-t-pt-s")}>{fmt(t0 + i * step)}</tspan></text>
                      </g>;
              };
              return <>{pt(iMax, true)}{iMin !== iMax && pt(iMin, false)}</>;
            })()}
              </svg>
              <p className={cx("mlb-rate")}>생산계획: {weeks.length ? weeks.map((w, i) => `${i === 0 ? '현재' : `${fmt(w.from).slice(0, 5)}부터`} ${rateText(w.rate)}`).join(', ') : '-'}</p>
              {ships.length ? <table className={cx("mlb-table mini")}>
                  <thead><tr><th>접안</th><th>구분</th><th>선박</th><th>화물</th><th className={cx("r")}>물량</th></tr></thead>
                  <tbody>{ships.slice(0, SHIP_MAX).map(p => <tr key={p.vid}><td className={cx("num")}>{fmt(p.etb)}</td><td>{p.in ? '입고' : '출하'}</td><td>{p.name}</td><td>{p.product}</td><td className={cx("r num")}>{tons(p.ton)}</td></tr>)}
                  {ships.length > SHIP_MAX && <tr><td colSpan={5} className={cx("mlb-more")}>외 {ships.length - SHIP_MAX}척, 입고 {ships.filter(p => p.in).length}척, 출하 {ships.filter(p => !p.in).length}척 (전체 {tons(ships.reduce((a, p) => a + (p.ton ?? 0), 0))})</td></tr>}
                  </tbody>
                </table> : <p className={cx("mlb-empty")}>이 기간 입고, 출하 선박 없음</p>}
            </div>
          </section>;
    })}
    </div>;
}
export default withStyles(TanksView, [ownedStyles]);
