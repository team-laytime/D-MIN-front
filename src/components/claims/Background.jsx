import ClaimTwo from "./primitives/ClaimTwo.jsx";
import styled from "@emotion/styled";
import { REQUIRED_DOCS, DOC_KIND } from "../../utils/demurrage.js";
import { formNo } from "../../utils/contract.js";
import { useState, Fragment } from "react";
import { cpText } from "../../utils/views/ClaimReview.js";
import { Icon } from "@blueprintjs/core";
import FormBar from "./FormBar.jsx";
import DocsPanel from "./DocsPanel.jsx";
import ContractPanel from "./ContractPanel.jsx";
// 서류 · 양식 · 계약 조건: 검토의 배경 정보라 한 줄 요약으로 접어 두고 누르면 펼친다(빠진 서류나 계약 조건이 없거나, 계약 값이 바뀌어 다시 계산했으면 처음부터 펼침)
function Background({
  run,
  receipts,
  by,
  onFormDone
}) {
  const missing = REQUIRED_DOCS.filter(k => !run.documents.some(d => d.kind === k));
  const [open, setOpen] = useState(missing.length > 0 || !run.cp_terms || Boolean(run.cp_terms_change) || Boolean(run.cp_terms_stale));
  const f = run.extract?.form;
  const cp = run.cp_terms;
  const parts = [missing.length ? <span className={"c-red"}>{missing.map(k => DOC_KIND[k]).join(' · ')} 미접수</span> : <span className={"c-green"}>서류 완비</span>, f && <span>{f.id ? `청구서 서식 ${formNo(f.id)}` : '새 서식'}</span>, cp ? <span>{cp.cp_form ?? 'C/P'} · 체선료율 <span className={"num"}>{cpText(cp.demurrage_rate_per_day, 'rate')}</span></span> : <span className={"c-amber"}>계약 조건 없음</span>, run.cp_terms_change && <span className={"c-amber"}>계약 값이 바뀌어 다시 계산함</span>, run.cp_terms_stale && <span className={"c-amber"}>연결한 뒤 계약 값이 바뀜</span>].filter(Boolean);
  return <ClaimBg className={"dm-bg"}>
      <ClaimBgHead type="button" className={"dm-bg-head"} aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <Icon icon={open ? 'chevron-down' : 'chevron-right'} size={14} />
        <b>서류 · 서식 · 계약 조건</b>
        <ClaimBgSum className={"dm-bg-sum tiny"}>{parts.map((x, i) => <Fragment key={i}>{i > 0 && <span className={"faint"}> · </span>}{x}</Fragment>)}</ClaimBgSum>
        <ClaimBgToggle className={"faint tiny dm-bg-toggle"}>{open ? '접기' : '자세히'}</ClaimBgToggle>
      </ClaimBgHead>
      {open && <ClaimBgBody className={"dm-bg-body"}>
          <FormBar run={run} by={by} onDone={onFormDone} />
          <ClaimTwo className={"dm-two"}>
            <DocsPanel run={run} receipts={receipts} by={by} />
            <ContractPanel run={run} onDone={onFormDone} />
          </ClaimTwo>
        </ClaimBgBody>}
    </ClaimBg>;
}

// 지난 청구(완료 · 보류 · 오래된 협상): 목업에는 요약만 있어 읽기 전용으로 금액 · 쟁점 · 처리 기록을 보인다
export default Background;
const ClaimBg = styled.div`
  border: 1px solid var(--line);
  background: var(--bg-2);
`;
const ClaimBgHead = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 0;
  background: none;
  color: var(--fg);
  text-align: left;
  cursor: pointer;
  font: inherit;

  &:hover {
    background: var(--bg-4);
  }
  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
`;
const ClaimBgSum = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
const ClaimBgToggle = styled.span`
  margin-left: auto;
  flex: none;
`;
const ClaimBgBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 10px 10px;

  & .dm-form {
    border-style: dashed;
  }
`;
