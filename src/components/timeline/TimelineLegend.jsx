import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../comparison/comparison.module.css";
function TimelineLegend({
  hlLabel = '표시한 배',
  keys = ['work', 'dem', 'night', 'hl', 'fixed', 'nightBand', 'block'],
  hint = '막대를 누르면 계획 일정'
}) {
  const cx = useCssClassNames([styles]);
  const L = {
    work: ['gt-key', '작업(접안~이안)'],
    wait: ['gt-key wait', '도착 후 대기'],
    dem: ['gt-key dem', '체선 발생'],
    night: ['gt-key night', '야간 접안'],
    hl: ['gt-key hl', hlLabel],
    fixed: ['gt-key fixed', '고정한 배'],
    nightBand: ['gt-key band', '야간 20~06시'],
    block: ['gt-key block', '사용 불가']
  };
  return <div className={cx("gt-legend")}>{keys.map(k => <span key={k}><i className={cx(L[k][0])} />{L[k][1]}</span>)}{hint && <span className={cx("faint")}>{hint}</span>}</div>;
}
export default withStyles(TimelineLegend, [styles]);
