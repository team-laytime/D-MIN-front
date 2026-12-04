import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./layout.module.css";
function Brand({
  size = 15
}) {
  const cx = useCssClassNames([styles]);
  // 11-25 사용자가 준 로고 이미지(public/brand/dmin-logo.png)로 바꿈
  return <span className={cx("brand")} style={{
    fontSize: size
  }}>
      <img src="/brand/dmin-logo.png" alt="" width={size + 9} height={size + 9} style={{
      borderRadius: 4,
      background: '#fff'
    }} />
      <b>D-MIN</b>
    </span>;
}
export default withStyles(Brand, [styles]);
