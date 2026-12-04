import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
// 값 표시: 모노 글꼴은 숫자 · 시각 · ID · 짧은 코드(KRUSN · USD)에만. 이름 · 한글 문장은 본문 글꼴(DESIGN.md: 모노 글꼴에 한글을 넣지 않는다)
function Val({
  text
}) {
  const cx = useCssClassNames([styles]);
  const [, base, unit = ''] = text.match(/^(.*?)( \/일)?$/);
  const data = !/[가-힣]/.test(base) && (/\d/.test(base) || /^[A-Z]{2,6}$/.test(base));
  return data ? <><span className={cx("num")}>{base}</span>{unit}</> : text;
}
// shortcut: 합성 계약서는 모두 A4 세로라 쪽 비율을 고정한다. 다른 크기 문서가 오면 이미지 크기에서 읽는다.
export default withStyles(Val, [styles]);
