import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
const MemoryChip = () => {
  const cx = useCssClassNames([styles]);
  return <span className={cx("chip")} title="같은 양식에서 사람이 고친 · 확인한 기록으로 배운 라벨 위치로 읽은 값">양식 기억에서 옴</span>;
};
export default withStyles(MemoryChip, [styles]);
