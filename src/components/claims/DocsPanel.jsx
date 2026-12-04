import { REQUIRED_DOCS, DOC_KIND, timeText, RECEIPT_ERROR } from "../../utils/demurrage.js";
import { receive } from "../../api/demurrage.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
// 받은 서류: 검토에 필요한 서류(청구서 · laytime 계산서 · SOF · NOR)가 다 왔는지. 빠진 것은 그 자리에서 올린다.
function DocsPanel({
  run,
  receipts,
  by
}) {
  const cx = useCssClassNames([styles]);
  const kinds = [...REQUIRED_DOCS, ...Object.keys(DOC_KIND).filter(k => !REQUIRED_DOCS.includes(k) && run.documents.some(d => d.kind === k))];
  const missing = REQUIRED_DOCS.filter(k => !run.documents.some(d => d.kind === k));
  const upload = (kind, list) => list.length && receive([...list].map(f => ({
    name: f.name,
    size: f.size
  })), by, {
    claimId: run.claim_id,
    kind
  });
  const errors = receipts.filter(r => r.status === 'error');
  return <Panel code="DOCS" title="구비 서류" desc={missing.length ? `${missing.map(k => DOC_KIND[k]).join(' · ')}이(가) 없어 대조하지 못할 수 있습니다` : '검토에 필요한 서류가 모두 있습니다'}>
      <ul className={cx("dm-docs")}>
        {kinds.map(k => {
        const got = run.documents.filter(d => d.kind === k);
        const busy = receipts.some(r => r.status === 'extracting' && r.kind === k);
        return <li key={k}>
              <St tone={got.length ? 'ok' : busy ? 'live' : 'bad'}>{DOC_KIND[k]}</St>
              <span className={cx("dm-doc-main")}>
                {got.length ? got.map(d => <span key={d.name} className={cx("tiny")}><span className={cx("dm-name-in")}>{d.name}</span> <span className={cx("faint")}>· {d.by ?? '—'} · <span className={cx("num")}>{timeText(d.at).slice(5)}</span></span></span>) : <span className={cx(`tiny ${busy ? '' : 'c-red'}`)}>{busy ? '판독 중' : '미접수'}</span>}
              </span>
              {!got.length && !busy && <label className={cx("dm-up bp6-button bp6-small")}>
                  <input type="file" accept=".pdf,.eml,.txt" className={cx("dm-file")} aria-label={`${DOC_KIND[k]} 올리기`} onChange={e => {
              upload(k, e.target.files);
              e.target.value = '';
            }} />
                  올리기
                </label>}
            </li>;
      })}
      </ul>
      {errors.length > 0 && <p className={cx("dm-pad c-red tiny")}>{errors.map(r => `${r.name}: ${RECEIPT_ERROR[r.error] ?? r.error}`).join(' · ')}</p>}
    </Panel>;
}

// 계약 조건: 이 청구를 계산할 때 서버가 쓴 용선계약 조건(run.cp_terms). 계약 담당 화면에 같은 배의 C/P가 있으면 그 상태도 함께(목업 연결).
export default withStyles(DocsPanel, [styles]);
