import { bodyOf, fmtValue, ocrLow, KIND } from "../../utils/contract.js";
import { Button } from "@blueprintjs/core";
import Val from "./Val.jsx";
import { rowStatus } from "../../utils/views/ContractTerms.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
// 칠한 곳을 눌렀을 때의 설명(쪽 이미지에서는 그 위치 아래, 본문에서는 위쪽 줄)
function PopInfo({
  k,
  doc,
  row,
  rv,
  cur,
  onGoto,
  onClose
}) {
  const cx = useCssClassNames([styles]);
  const c = bodyOf(doc)[k];
  const v = fmtValue(k === 'bad_weather_half' ? {} : row ?? {}, c.value, cur);
  return <>
      <div className={cx("ct-pop-head")}><b>{row?.label ?? k}</b><Button size="small" variant="minimal" icon="cross" aria-label="설명 닫기" onClick={onClose} /></div>
      <div>이 문서 값 <b><Val text={v} /></b></div>
      <div className={cx(row?.status === 'review' && !rv ? 'c-amber' : 'muted')}>{rowStatus(row, rv)}</div>
      {ocrLow(c.evidence) && <div className={cx("c-amber")}>인식 낮음 · 원본 확인</div>}
      {row?.src?.doc_id && row.src.doc_id !== doc.doc_id && <div className={cx("faint")}>적용값은 {KIND[row.src.kind]} <span className={cx("num")}>{row.src.doc_id}</span> 값</div>}
      {row && <Button size="small" icon="th" text="추출값 표에서 보기" onClick={() => onGoto(row.key)} />}
    </>;
}

// recap 본문: 근거 문장 위치를 찾아(findQuoteInText) 겹치는 구간은 합치고, 칠한 구간을 누르면 설명
export default withStyles(PopInfo, [styles]);
