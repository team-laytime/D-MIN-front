import { useApp } from "../../stores/AppProvider.jsx";
import { Tooltip } from "@blueprintjs/core";
import { fmtFull } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./layout.module.css";
// 시계 자리에는 데이터셋의 기준 시각 T(화면의 「지금」)를 보인다. 실제 오늘 날짜와 섞이면 재생 중인 데이터가 헷갈린다.
function Clock() {
  const cx = useCssClassNames([styles]);
  const {
    scen
  } = useApp();
  return <Tooltip content="현재 시각. 이 시각 뒤의 일은 계획에 쓰지 않습니다" placement="bottom">
      <span className={cx("clock mono")}>
        <span className={cx("faint")}>현재</span> <b>{scen ? fmtFull(0) : '-'}</b> <span className={cx("faint")}>KST</span>
      </span>
    </Tooltip>;
}
export default withStyles(Clock, [styles]);
