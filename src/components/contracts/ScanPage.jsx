import styled from "@emotion/styled";
import { pageImage } from "../../hooks/useContract.js";
import { riderRange } from "../../utils/views/ContractTerms.js";
import { Icon } from "@blueprintjs/core";
// 근거 위치를 모르는 스캔본(문자 인식이 값을 못 읽음 · 특약에 조항이 없는지 확인): 쪽 전체를 작게, 누르면 원본 보기
function ScanPage({
  s,
  hint,
  onOpen
}) {
  const page = s.page ?? 1;
  const url = pageImage(s.doc_id, page);
  const rider = s.section === 'rider' && !s.ev && s.page;
  const label = rider ? `원본 특약 ${riderRange(s)}` : s.page ? `원본 ${s.page}쪽` : '원본 (근거 쪽 모름)';
  if (!url) return <CtScanPage className={"ct-scan-page ph"} role="img" aria-label={`${label} 스캔 이미지 (자리 표시)`}><Icon icon="media" size={20} /><span>{label} 스캔 이미지</span></CtScanPage>;
  return <CtScanFig className={"ct-scan-fig"}>
      <CtScanBtn type="button" className={"ct-scan-btn"} onClick={() => onOpen(s.doc_id, page, hint)} aria-label={`${label} 원본 보기`}><CtScanPageImg className={"ct-scan-page"} src={url} alt="" /></CtScanBtn>
      <figcaption className={"faint tiny"}>{rider ? `특약 ${riderRange(s)}` : s.page ? `${s.page}쪽` : '근거 위치를 모릅니다'} · 누르면 원본 보기</figcaption>
    </CtScanFig>;
}
export default ScanPage;
const CtScanPage = styled.div`
  width: 180px;
  aspect-ratio: 1 / 1.414;
  object-fit: contain;
  border: 1px solid var(--line-3);
  background: var(--bg-3);

  &.ph {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px;
    border-style: dashed;
    color: var(--fg-3);
    font-size: calc(11.5px * var(--fs));
    text-align: center;
  }
`;
const CtScanFig = styled.figure`
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 180px;
`;
const CtScanBtn = styled.button`
  display: block;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
`;
const CtScanPageImg = styled.img`
  width: 180px;
  aspect-ratio: 1 / 1.414;
  object-fit: contain;
  border: 1px solid var(--line-3);
  background: var(--bg-3);

  &.ph {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px;
    border-style: dashed;
    color: var(--fg-3);
    font-size: calc(11.5px * var(--fs));
    text-align: center;
  }
`;
