import { getIn, PARAM_FIELDS, TANK_RULE } from "../../utils/scenDiff.js";
import NumField from "./NumField.jsx";
import { Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 고칠 수 있는 엔진 값 한 칸: 이름, 값, 단위, 기본값과 되돌리기 */
function ParamInput({
  f,
  scen,
  setParam,
  resetParam
}) {
  const cx = useCssClassNames([styles]);
  const set = getIn(scen.params, f.path);
  const changed = set != null && set !== f.def;
  const val = path => {
    const x = PARAM_FIELDS.find(y => y.path.join('.') === path);
    return getIn(scen.params, x.path) ?? x.def;
  };
  const check = v => {
    if (f.path[0] === 'tank') {
      if (v < TANK_RULE.min || v > TANK_RULE.max) return `안전재고는 ${TANK_RULE.min}% 미만, ${TANK_RULE.max}% 초과로 설정할 수 없습니다.`;
      if (f.path[1] === 'safe_min_pct' && v >= val('tank.safe_max_pct')) return `안전재고 하한은 상한(${val('tank.safe_max_pct')}%)보다 작아야 합니다.`;
      if (f.path[1] === 'safe_max_pct' && v <= val('tank.safe_min_pct')) return `안전재고 상한은 하한(${val('tank.safe_min_pct')}%)보다 커야 합니다.`;
    } else if (v < f.min || v > f.max) return `${f.label}은 ${f.min}~${f.max}${f.unit} 사이로 입력해 주세요.`;
    setParam(f, v);
    return null;
  };
  return <label className={cx(`pin ${changed ? 'changed' : ''}`)}>
      <span className={cx("pin-k")}>{f.label}</span>
      <NumField value={set ?? f.def} label={f.label} onCommit={check} />
      <span className={cx("pin-u")}>{f.unit}</span>
      {set != null ? <button type="button" className={cx("vt-undo")} title={`기본값 ${f.def}${f.unit}로`} aria-label={`${f.label} 기본값으로`} onClick={() => resetParam(f)}><Icon icon="undo" size={13} /></button> : <span className={cx("pin-def")}>기본</span>}
    </label>;
}

/** 생산계획과 탱크 재고: 탱크 묶음마다 시간별 재고 흐름(기존 계획대로, 최적화 전), 안전 범위 띠, 주별 생산, 공정 투입 */
export default withStyles(ParamInput, [styles]);
