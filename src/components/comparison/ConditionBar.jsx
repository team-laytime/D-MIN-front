import { Button } from "@blueprintjs/core";
import { changeText } from "../../utils/incidents.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../planning/planning.module.css";
import styles1 from "./comparison.module.css";
/** 12-03 조건 반영 띠: 지금 보는 후보가 어떤 조건을 넣은 것인지 · 기준으로 돌아가기(체크 모두 풀기) */
function ConditionBar({
  scen,
  cv,
  onBack
}) {
  const cx = useCssClassNames([styles, styles1]);
  const incs = cv.incIds.map(id => scen.incidents.find(i => i.id === id)).filter(Boolean);
  return <div className={cx("cond-bar")} role="region" aria-label="조건 반영">
      <Button icon="arrow-left" onClick={onBack}>기준으로</Button>
      <div className={cx("cond-bar-body")}>
        <b>조건 반영 {cv.running ? '· 계산 중' : ''}</b>
        <span className={cx("small")}>계획 조건은 아직 그대로입니다. 아래 후보는 이 조건 {incs.length}건을 넣고 계산한 값이고, 이 후보로 확정하면 조건도 함께 반영됩니다.</span>
        <ul className={cx("cond-bar-list")}>{incs.map(inc => <li key={inc.id}><span className={cx("sev mail")}>{inc.kind}</span> {changeText(scen, inc)}</li>)}</ul>
      </div>
    </div>;
}

/** 마운트될 때 한 번 run을 부른다(조건 반영 뒤 이어서 확정) */
export default withStyles(ConditionBar, [styles, styles1]);
