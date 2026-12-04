import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 탭 그림: 선박, 부두(잔교와 계선주), 운영 여건(탱크와 바람). 24 격자 선 그림 */
function TabIcon({
  kind
}) {
  const cx = useCssClassNames([styles]);
  const p = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round'
  };
  return <svg className={cx("pi-ico")} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      {kind === 'vessel' && <g {...p}><path d="M2.5 14.5h19l-2.6 4.5H5.1z" /><path d="M7 14.5V10h7v4.5" /><path d="M9.5 10V6.5h2.2V10" /><path d="M16 14.5v-2.5h2.5v2.5" /></g>}
      {kind === 'berth' && <g {...p}><path d="M2 12.5h20" /><path d="M2 15h20" /><path d="M5 15v5.5M12 15v5.5M19 15v5.5" /><path d="M8 12.5V9.5h2.6v3" /><path d="M7.4 9.5h3.8" /><path d="M14.5 6.5c1.5-1.5 3.5-1.5 5 0" /></g>}
      {kind === 'weather' && <g {...p}><path d="M4 20V9.5a3.5 2 0 0 1 7 0V20" /><path d="M4 13.5h7" /><path d="M13.5 8h5.5a2.25 2.25 0 1 0-2.25-2.25" /><path d="M13.5 11.5h7.5a2.25 2.25 0 1 1-2.25 2.25" /><path d="M2.5 20h19" /></g>}
    </svg>;
}

/** 부두 탭: 왼쪽 선석 목록, 오른쪽 그 선석의 제원과 사용 불가 구간(고칠 수 있음) */
export default withStyles(TabIcon, [styles]);
