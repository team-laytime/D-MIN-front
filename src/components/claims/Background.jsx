import { REQUIRED_DOCS, DOC_KIND } from "../../utils/demurrage.js";
import { useState, Fragment } from "react";
import { cpText } from "../../utils/views/ClaimReview.js";
import { Icon } from "@blueprintjs/core";
import FormBar from "./FormBar.jsx";
import DocsPanel from "./DocsPanel.jsx";
import ContractPanel from "./ContractPanel.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
// 서류 · 양식 · 계약 조건: 검토의 배경 정보라 한 줄 요약으로 접어 두고 누르면 펼친다(빠진 서류나 계약 조건이 없으면 처음부터 펼침)
function Background({
  run,
  receipts,
  by,
  onFormDone
}) {
  const cx = useCssClassNames([styles]);
  const missing = REQUIRED_DOCS.filter(k => !run.documents.some(d => d.kind === k));
  const [open, setOpen] = useState(missing.length > 0 || !run.cp_terms);
  const f = run.extract?.form;
  const cp = run.cp_terms;
  const parts = [missing.length ? <span className={cx("c-red")}>{missing.map(k => DOC_KIND[k]).join(' · ')} 미접수</span> : <span className={cx("c-green")}>서류 완비</span>, f && <span>{f.id ? `양식 ${f.id}` : '새 양식'}</span>, cp ? <span>{cp.cp_form ?? 'C/P'} · 체선료율 <span className={cx("num")}>{cpText(cp.demurrage_rate_per_day, 'rate')}</span></span> : <span className={cx("c-amber")}>계약 조건 없음</span>].filter(Boolean);
  return <div className={cx("dm-bg")}>
      <button type="button" className={cx("dm-bg-head")} aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <Icon icon={open ? 'chevron-down' : 'chevron-right'} size={14} />
        <b>서류 · 양식 · 계약 조건</b>
        <span className={cx("dm-bg-sum tiny")}>{parts.map((x, i) => <Fragment key={i}>{i > 0 && <span className={cx("faint")}> · </span>}{x}</Fragment>)}</span>
        <span className={cx("faint tiny dm-bg-toggle")}>{open ? '접기' : '자세히'}</span>
      </button>
      {open && <div className={cx("dm-bg-body")}>
          <FormBar run={run} by={by} onDone={onFormDone} />
          <div className={cx("dm-two")}>
            <DocsPanel run={run} receipts={receipts} by={by} />
            <ContractPanel run={run} />
          </div>
        </div>}
    </div>;
}

// 지난 청구(완료 · 보류 · 오래된 협상): 목업에는 요약만 있어 읽기 전용으로 금액 · 쟁점 · 처리 기록을 보인다
export default withStyles(Background, [styles]);
