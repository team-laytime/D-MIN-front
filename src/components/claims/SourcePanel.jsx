import ClaimPad from "./primitives/ClaimPad.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { reasonText, isGuess } from "../../utils/demurrage.js";
// 원문 위치: 목업은 문서 미리보기 자리 + 인용 글. 진짜 서버가 붙으면 쪽 이미지를 받아 그린다.
function SourcePanel({
  run,
  focus
}) {
  const ex = run.extract;
  const ded = ex?.deduction_form;
  const row = !focus?.id || !ex ? null : ded && focus.id === 'gross' ? ded.gross : ded?.items.find(i => i.id === focus.id) ?? ex.claim_lines.find(l => l.id === focus.id);
  const src = row ?? focus;
  const file = run.documents.find(d => d.kind === 'invoice')?.name ?? '청구서';
  return <ClaimSource code="SOURCE" title="원문 근거" className={"dm-source"}>
      {!focus ? <ClaimPad className={"faint dm-pad"}>검토 항목이나 행을 누르면 원문 근거가 여기에 표시됩니다.</ClaimPad> : !src?.quote ? <ClaimPad className={"faint dm-pad"}>{focus.reason ? `${reasonText(focus.reason)} — ` : ''}원문에서 표시할 위치가 없습니다.</ClaimPad> : <ClaimPadClaimSrc className={"dm-pad dm-src"}>
              <ClaimSrcHead className={"dm-src-head"}><b className={"num"}>{file}</b><span>{src.page}쪽</span>{focus.reason && <span className={"c-amber"}>{reasonText(focus.reason)}</span>}</ClaimSrcHead>
              <ClaimDoc className={"dm-doc"} aria-label="문서 미리보기 자리">
                <ClaimDocMark className={"dm-doc-mark"}>SYNTHETIC 문서 미리보기 · {src.page}쪽</ClaimDocMark>
                <ClaimDocBar className={"dm-doc-bar"} /><ClaimDocBar className={"dm-doc-bar short"} />
                <ClaimDocHit className={"dm-doc-hit"}>{src.quote}</ClaimDocHit>
                <ClaimDocBar className={"dm-doc-bar"} /><ClaimDocBar className={"dm-doc-bar"} /><ClaimDocBar className={"dm-doc-bar short"} />
              </ClaimDoc>
              <ClaimQuote className={"dm-quote"}>{src.quote}</ClaimQuote>
              {src.review?.some(isGuess) && <p className={"c-red tiny"}>모델 추정 — 확인 필요: 이 원문에는 산입 비율 · 산입 시간 근거가 없습니다. 원본을 보고 청구 내역에서 「값 확인」이나 「값 수정」을 해 주세요.</p>}
              <p className={"faint tiny"}>원문 인용은 권한 있는 이 화면에만 보이고, 로그 · 분석 도구로 보내지 않습니다.</p>
            </ClaimPadClaimSrc>}
    </ClaimSource>;
}
export default SourcePanel;
const ClaimSource = styled(Panel)`
  @media (max-width: 1399px) {
    & {
      position: static;
    }
  }
  & {
    position: sticky;
    top: 0;
  }
`;
const ClaimPadClaimSrc = styled.div`
  margin: 0;
  padding: 10px 12px;

  & {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
`;
const ClaimSrcHead = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  color: var(--fg-3);
  font-size: calc(11.5px * var(--fs));

  & b {
    color: var(--fg);
    font-weight: 500;
  }
`;
const ClaimDoc = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 12px;
  aspect-ratio: 1 / 1.1;
  border: 1px solid var(--line-3);
  background: var(--bg-3);
  overflow: hidden;
`;
const ClaimDocMark = styled.div`
  color: var(--fg-3);
  font-size: calc(10.5px * var(--fs));
  letter-spacing: 0.04em;
`;
const ClaimDocBar = styled.div`
  height: 6px;
  background: var(--line-2);

  &.short {
    width: 60%;
  }
`;
const ClaimDocHit = styled.div`
  padding: 4px 6px;
  outline: 2px solid var(--accent);
  background: var(--accent-wash);
  font-family: var(--mono);
  font-size: calc(11px * var(--fs));
  color: var(--fg);
  word-break: break-word;
`;
const ClaimQuote = styled.blockquote`
  margin: 0;
  padding: 6px 10px;
  border-left: 2px solid var(--line-3);
  color: var(--fg);
  line-height: 1.6;
  font-family: var(--mono);
  font-size: calc(12px * var(--fs));
`;
