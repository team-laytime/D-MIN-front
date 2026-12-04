import Chip from "../common/Chip.jsx";
import CtSrcHead from "./primitives/CtSrcHead.jsx";
import styled from "@emotion/styled";
import { docFile, pageImage } from "../../hooks/useContract.js";
import { checkHint } from "../../utils/views/ContractTerms.js";
import { fmtValue, ocrLow } from "../../utils/contract.js";
import SrcLabel from "./SrcLabel.jsx";
import Val from "./Val.jsx";
import { Button } from "@blueprintjs/core";
import Crop from "./Crop.jsx";
import Quote from "./Quote.jsx";
import ScanPage from "./ScanPage.jsx";
function Source({
  s,
  row,
  cur,
  pick,
  onOpen
}) {
  const file = !s.clause && docFile(s.doc_id);
  // 근거 위치가 없는 확인 대상: 원본을 열 때 무엇을 찾아야 하는지 같이 넘긴다
  const hint = s.section === 'rider' && !s.ev ? checkHint(s) : row.reason === 'rate' && s.doc_id === row.check?.doc_id ? `OCR이 이 값을 읽지 못해 근거 위치가 없습니다. 쪽을 넘기며 「${row.label}」 칸을 찾아 확인합니다.` : null;
  const open = () => onOpen(s.doc_id, s.page, hint);
  const value = pick ? fmtValue(row, s.value, cur) : null;
  // 근거 박스가 있으면 스캔본 · 글자층 PDF 모두 원본 쪽에서 잘라 위치를 보인다. 글자층은 아래 원문 문장이 정확한 글자다
  const crop = s.ev?.boxes?.length && pageImage(s.doc_id, s.page);
  const quoteTitle = s.scan ? 'OCR 판독 결과' : '원문 문장';
  return <div className={"ct-src"}>
      <CtSrcHead className={"ct-src-head"}>
        <span><SrcLabel s={s} /></span>
        {s.clause && <Chip className={"chip"}>양식 조항 요약</Chip>}
        {pick && <span>이 문서 값 <b><Val text={value} /></b></span>}
        {s.scan && <Chip className={"chip amber"}>{s.ev?.ocr ? 'OCR 판독' : '스캔본'}</Chip>}
        {ocrLow(s.ev) && <span className={"c-amber"}>인식 낮음 · 원본 확인</span>}
        {file && <Button size="small" variant="minimal" icon="document-open" text="원본 보기" onClick={open} />}
      </CtSrcHead>
      {crop ? <CtCropWrap className={"ct-crop-wrap"}><Crop s={s} onOpen={open} /><div><span className={"faint tiny"}>{quoteTitle}</span><Quote text={s.quote} value={s.value ?? row.value} scan={s.scan} /></div></CtCropWrap> : s.scan ? <CtScan className={"ct-scan"}><ScanPage s={s} hint={hint} onOpen={onOpen} /><div><span className={"faint tiny"}>OCR 판독 결과</span><Quote text={s.quote} value={s.value ?? row.value} scan /></div></CtScan> : <Quote text={s.quote} value={s.clause ? null : s.value ?? row.value} />}
    </div>;
}
export default Source;
const CtCropWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 4px;
`;
const CtScan = styled.div`
  display: grid;
  grid-template-columns: 180px 1fr;
  gap: 12px;
  margin-top: 4px;
  align-items: start;
`;
