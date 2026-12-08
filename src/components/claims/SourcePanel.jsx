import ClaimPad from "./primitives/ClaimPad.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { reasonText, isGuess } from "../../utils/demurrage.js";
import { useState } from "react";
import { Button } from "@blueprintjs/core";
import { claimDoc } from "../../api/demurrage.js";
import OriginalViewer from "./OriginalViewer.jsx";
// 원문 위치: 파일 · 쪽 + 쪽 그림(있으면) + 인용 글, 「원본 보기」로 원본에서 그 문장을 칠해 본다(목업은 원본 파일이 없어 글만)
function SourcePanel({
  run,
  focus
}) {
  const [open, setOpen] = useState(false);
  const [bad, setBad] = useState(null); // 받지 못한 쪽 그림 주소: 글자(txt) 원본은 쪽 그림이 없다
  const ex = run.extract;
  const ded = ex?.deduction_form;
  const row = !focus?.id || !ex ? null : ded && focus.id === 'gross' ? ded.gross : ded?.items.find(i => i.id === focus.id) ?? ex.claim_lines.find(l => l.id === focus.id);
  const src = row ?? focus;
  // 근거 문서는 보통 청구서. shortcut: SOF 근거 행은 doc_kind 'sof'로 온다고 본다(엔진이 아직 근거 문서 종류를 주지 않음) — 엔진 칸 이름이 정해지면 맞춘다
  const kind = src?.doc_kind === 'sof' ? 'sof' : 'invoice';
  const kindName = kind === 'sof' ? 'SOF' : '청구서';
  const doc = run.documents.find(d => d.kind === kind);
  const file = doc?.name ?? kindName;
  const urls = doc && src?.quote ? claimDoc(run.claim_id, kind) : null;
  const thumb = urls && src.page ? urls.page(src.page) : null;
  return <ClaimSource code="SOURCE" title="원문 근거" className={"dm-source"}>
      {!focus ? <ClaimPad className={"faint dm-pad"}>검토 항목이나 행을 누르면 원문 근거가 여기에 표시됩니다.</ClaimPad> : !src?.quote ? <ClaimPad className={"faint dm-pad"}>{focus.reason ? `${reasonText(focus.reason)} — ` : ''}원문에서 표시할 위치가 없습니다.</ClaimPad> : <ClaimPadClaimSrc className={"dm-pad dm-src"}>
              <ClaimSrcHead className={"dm-src-head"}><b className={"num"}>{file}</b><span>{src.page}쪽</span>{focus.reason && <span className={"c-amber"}>{reasonText(focus.reason)}</span>}{urls && <Button size="small" variant="minimal" icon="document-open" text="원본 보기" onClick={() => setOpen(true)} />}</ClaimSrcHead>
              {thumb && thumb !== bad && <ClaimThumb type="button" onClick={() => setOpen(true)} aria-label={`원본 ${src.page}쪽 크게 보기`} title="원본에서 크게 보기"><img src={thumb} alt="" onError={() => setBad(thumb)} /></ClaimThumb>}
              <ClaimQuote className={"dm-quote"}>{src.quote}</ClaimQuote>
              {src.review?.some(isGuess) && <p className={"c-red tiny"}>모델 추정 — 확인 필요: 이 원문에는 산입 비율 · 산입 시간 근거가 없습니다. 원본을 보고 청구 내역에서 「값 확인」이나 「값 수정」을 해 주세요.</p>}
            </ClaimPadClaimSrc>}
      {open && urls && <OriginalViewer url={urls.file} name={file} title={`${kindName} 원본 · ${file}`} page={src.page} quote={src.quote} onClose={() => setOpen(false)} />}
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
  & .bp6-button {
    margin-left: auto;
  }
`;
const ClaimThumb = styled.button`
  align-self: flex-start;
  padding: 0;
  border: 1px solid var(--line-3);
  background: var(--bg-3);
  cursor: zoom-in;

  & img {
    display: block;
    width: 160px;
    aspect-ratio: 1 / 1.414;
    object-fit: contain;
  }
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
