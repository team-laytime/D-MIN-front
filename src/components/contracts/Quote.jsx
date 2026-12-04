import { findInQuote } from "../../utils/contract.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function Quote({
  text,
  value,
  scan
}) {
  const cx = useCssClassNames([styles]);
  if (!text) return <p className={cx("ct-quote faint")}>{scan ? 'OCR 판독 결과에 이 항목이 없습니다.' : '원문 문장이 없습니다.'}</p>;
  const hit = findInQuote(text, value);
  // 값 위치를 못 찾으면 문장 전체가 추출 근거다
  return <p className={cx("ct-quote")}>{hit ? <>{hit[0]}<mark>{hit[1]}</mark>{hit[2]}</> : <mark>{text}</mark>}</p>;
}

// 근거 줄을 원본 쪽에서 잘라 확대한다. 위치는 모두 쪽 대비 비율이라 %로 놓는다. 위아래로 한 줄쯤 여유, 가로는 쪽 너비의 절반 이상(맥락 · 선명도).
export default withStyles(Quote, [styles]);
