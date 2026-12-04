import { fmt } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 기준 시각에 이미 접안해 작업 중인 배: 예상 이안 시각부터 그 선석에 계획 대상 배가 들어갈 수 있다 */
function Occupied({
  list,
  berthById
}) {
  const cx = useCssClassNames([styles]);
  return <section className={cx("tp env-box")}>
      <header className={cx("tp-head")}><h3>현재 접안 중인 배</h3><span className={cx("env-count")}>{list.length}척</span></header>
      {list.length === 0 ? <div className={cx("bt-none")}>없음</div> : <table className={cx("env-table")}>
          <thead><tr><th>선석</th><th>선박</th><th>화물</th><th className={cx("r")}>예상 이안 시각</th></tr></thead>
          <tbody>
            {list.map(o => <tr key={`${o.bid}-${o.etb}`}>
                <th>{berthById[o.bid]?.label ?? o.bid}</th>
                <td>{o.name}</td>
                <td>{o.product} {o.dir}</td>
                <td className={cx("r num")}>{fmt(o.etu)}</td>
              </tr>)}
          </tbody>
        </table>}
    </section>;
}

/** 야간 도선 제한: 규칙(엔진 파라미터)과 이번 계획에서 대상인 배 */
export default withStyles(Occupied, [styles]);
