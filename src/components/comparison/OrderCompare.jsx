import ownedStyles from "./comparison.module.css";
import { demCents } from "../../utils/views/Timeline.js";
import { money } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function OrderCompare({
  sims,
  scen,
  focusId,
  onPick
}) {
  const cx = useCssClassNames([ownedStyles]);
  const piers = [...new Map(scen.berths.map(b => [b.pier, b.pierName])).entries()];
  const pierOf = Object.fromEntries(scen.berths.map(b => [b.id, b.pier]));
  const cols = sims;
  const cell = (col, pier) => {
    const ps = col.placements.filter(p => pierOf[p.bid] === pier);
    return {
      n: ps.length,
      cents: ps.reduce((s, p) => s + demCents(p), 0)
    };
  };
  return <table className={cx("dt cmp-pier")}>
      <thead><tr><th>부두</th>{cols.map(c => <th key={c.id} className={cx(`r ${c.id === focusId ? 'on' : ''}`)}>
        {onPick && c.id !== 'BASE' ? <button type="button" className={cx("cmp-name")} onClick={() => onPick(c.id)}>{c.label}</button> : c.label}
      </th>)}</tr></thead>
      <tbody>{piers.map(([pier, name]) => <tr key={pier}><td>{name}</td>{cols.map(c => {
          const x = cell(c, pier);
          return <td key={c.id} className={cx(`r num ${c.id === focusId ? 'on' : ''}`)}>{x.n}척 <span className={cx(x.cents ? 'c-red' : 'faint')}>{x.cents ? money(x.cents) : '-'}</span></td>;
        })}</tr>)}</tbody>
    </table>;
}
export default withStyles(OrderCompare, [ownedStyles]);
