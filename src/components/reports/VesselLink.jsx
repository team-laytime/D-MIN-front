import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./reports.module.css";
// 문서 속 선박 이름은 선박 카드로 이어진다(메일 첨부 미리보기에서는 글자만).
function VesselLink({
  simId,
  vid,
  name,
  onVessel
}) {
  const cx = useCssClassNames([styles]);
  if (!onVessel) return <b>{name}</b>;
  return <button type="button" className={cx("rpt-obj")} title="계획 일정 열기" onClick={() => onVessel(simId, vid)}>{name}</button>;
}

/** 보고서 본문. m = buildCandidateReport() 결과. 체선료 지불 부서 메일의 첨부로도 쓴다. */
export default withStyles(VesselLink, [styles]);
