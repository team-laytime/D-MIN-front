import { pageImage } from "../../hooks/useContract.js";
import { riderRange } from "../../utils/views/ContractTerms.js";
import { Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
// 근거 위치를 모르는 스캔본(문자 인식이 값을 못 읽음 · 특약에 조항이 없는지 확인): 쪽 전체를 작게, 누르면 원본 보기
function ScanPage({
  s,
  hint,
  onOpen
}) {
  const cx = useCssClassNames([styles]);
  const page = s.page ?? 1;
  const url = pageImage(s.doc_id, page);
  const rider = s.section === 'rider' && !s.ev && s.page;
  const label = rider ? `원본 특약 ${riderRange(s)}` : s.page ? `원본 ${s.page}쪽` : '원본 (근거 쪽 모름)';
  if (!url) return <div className={cx("ct-scan-page ph")} role="img" aria-label={`${label} 스캔 이미지 (자리 표시)`}><Icon icon="media" size={20} /><span>{label} 스캔 이미지</span></div>;
  return <figure className={cx("ct-scan-fig")}>
      <button type="button" className={cx("ct-scan-btn")} onClick={() => onOpen(s.doc_id, page, hint)} aria-label={`${label} 원본 보기`}><img className={cx("ct-scan-page")} src={url} alt="" /></button>
      <figcaption className={cx("faint tiny")}>{rider ? `특약 ${riderRange(s)}` : s.page ? `${s.page}쪽` : '근거 위치를 모릅니다'} · 누르면 원본 보기</figcaption>
    </figure>;
}
export default withStyles(ScanPage, [styles]);
