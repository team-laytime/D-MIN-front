import ownedStyles from "../reports/reports.module.css";
import TanksView from "./TanksView.jsx";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
/** 제품(탱크 묶음)별: 재고 흐름 그래프 + 생산계획 + 입고, 출하 선박 */
function Tanks({
  plan,
  tank
}) {
  const cx = useCssClassNames([ownedStyles]);
  const tanks = (plan.tanks ?? []).filter(k => !tank || k.tank === tank);
  if (!tanks.length) return <p className={cx("mlb-empty")}>탱크 자료가 없습니다.</p>;
  const prod = Object.fromEntries((plan.production ?? []).map(t => [t.name, t.weeks]));
  const W = 520,
    H = 200,
    L = 46,
    R = 92,
    T = 24,
    B = 22;
  return <TanksView B={B} H={H} L={L} R={R} T={T} W={W} plan={plan} prod={prod} tanks={tanks} />;
}

/** 체선 선박 브리핑: 합계 한 줄 + 표 */
export default withStyles(Tanks, [ownedStyles]);
