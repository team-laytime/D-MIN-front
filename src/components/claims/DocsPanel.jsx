import ClaimFile from "./primitives/ClaimFile.jsx";
import ClaimPad from "./primitives/ClaimPad.jsx";
import styled from "@emotion/styled";
import { REQUIRED_DOCS, DOC_KIND, timeText, RECEIPT_ERROR } from "../../utils/demurrage.js";
import { receive } from "../../api/demurrage.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { AI_WAIT } from "../../utils/aiWriting.js";
// 받은 서류: 검토에 필요한 서류(청구서 · laytime 계산서 · SOF · NOR)가 다 왔는지. 빠진 것은 그 자리에서 올린다.
function DocsPanel({
  run,
  receipts,
  by
}) {
  const kinds = [...REQUIRED_DOCS, ...Object.keys(DOC_KIND).filter(k => !REQUIRED_DOCS.includes(k) && run.documents.some(d => d.kind === k))];
  const missing = REQUIRED_DOCS.filter(k => !run.documents.some(d => d.kind === k));
  const upload = (kind, list) => list.length && receive([...list], by, {
    claimId: run.claim_id,
    kind
  });
  const errors = receipts.filter(r => r.status === 'error');
  return <Panel code="DOCS" title="구비 서류" desc={missing.length ? `${missing.map(k => DOC_KIND[k]).join(' · ')}이(가) 없어 대조하지 못할 수 있습니다` : '검토에 필요한 서류가 모두 있습니다'}>
      <ClaimDocs className={"dm-docs"}>
        {kinds.map(k => {
        const got = run.documents.filter(d => d.kind === k);
        const busy = receipts.some(r => r.status === 'extracting' && r.kind === k);
        return <li key={k}>
              <St tone={got.length ? 'ok' : busy ? 'live' : 'bad'}>{DOC_KIND[k]}</St>
              <ClaimDocMain className={"dm-doc-main"}>
                {got.length ? got.map(d => <span key={d.name} className={"tiny"}><ClaimNameIn className={"dm-name-in"}>{d.name}</ClaimNameIn> <span className={"faint"}>· {d.by ?? '—'} · <span className={"num"}>{timeText(d.at).slice(5)}</span></span></span>) : <span className={`tiny ${busy ? '' : 'c-red'}`}>{busy ? `판독 중 · ${AI_WAIT.read}` : '미접수'}</span>}
              </ClaimDocMain>
              {!got.length && !busy && <ClaimUp className={"dm-up bp6-button bp6-small"}>
                  <ClaimFile type="file" accept=".pdf,.eml,.txt" className={"dm-file"} aria-label={`${DOC_KIND[k]} 올리기`} onChange={e => {
              upload(k, e.target.files);
              e.target.value = '';
            }} />
                  올리기
                </ClaimUp>}
            </li>;
      })}
      </ClaimDocs>
      {errors.length > 0 && <ClaimPad className={"dm-pad c-red tiny"}>{errors.map(r => `${r.name}: ${RECEIPT_ERROR[r.error] ?? r.error}`).join(' · ')}</ClaimPad>}
    </Panel>;
}

// 계약 조건: 이 청구를 계산할 때 서버가 쓴 용선계약 조건(run.cp_terms). 계약 담당 화면에 같은 배의 C/P가 있으면 그 상태도 함께(목업 연결).
export default DocsPanel;
const ClaimDocs = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 34px;
    padding: 4px 12px;
    border-bottom: 1px solid var(--line);
  }
  & li:last-child {
    border-bottom: 0;
  }
  & .st {
    width: 180px;
    flex: none;
  }
`;
const ClaimDocMain = styled.span`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  margin-right: auto;
`;
const ClaimNameIn = styled.span`
  font-family: var(--mono);
`;
const ClaimUp = styled.label`
  position: relative;
  overflow: hidden;
`;
