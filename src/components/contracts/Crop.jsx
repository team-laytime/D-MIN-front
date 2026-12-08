import styled from "@emotion/styled";
import { pageImage } from "../../hooks/useContract.js";
import { PAGE_RATIO } from "../../utils/views/ContractTerms.js";
// 근거 줄을 원본 쪽에서 잘라 확대한다. 위치는 모두 쪽 대비 비율이라 %로 놓는다. 위아래로 한 줄쯤 여유, 가로는 쪽 너비의 절반 이상(맥락 · 선명도).
function Crop({
  s,
  onOpen,
  small = false,
  url = pageImage(s.doc_id, s.page) // 청구 검토는 청구 쪽 계약서 주소를 넘긴다
}) {
  const bx = s.ev?.boxes;
  if (!url || !bx?.length) return null;
  const lo = Math.min(...bx.map(b => b[0]));
  const hi = Math.max(...bx.map(b => b[2]));
  const W = Math.min(1, Math.max(hi - lo + 0.06, 0.5));
  const x0 = Math.min(Math.max(0, (lo + hi) / 2 - W / 2), 1 - W);
  const y0 = Math.max(0, Math.min(...bx.map(b => b[1])) - 0.02);
  const H = Math.min(1, Math.max(...bx.map(b => b[3])) + 0.02) - y0;
  const pct = v => `${v * 100}%`;
  return <CtCrop type="button" className={`ct-crop ${small ? 'small' : ''}`} style={{
    aspectRatio: `${W} / ${H * PAGE_RATIO}`
  }} onClick={onOpen} aria-label={`원본 ${s.page}쪽에서 근거 위치 크게 보기`} title="원본 쪽에서 크게 보기">
      <img src={url} alt="" style={{
      width: pct(1 / W),
      left: pct(-x0 / W),
      top: pct(-y0 / H)
    }} />
      {bx.map((b, i) => <CtBox key={i} className={"ct-box"} style={{
      left: pct((b[0] - x0) / W),
      top: pct((b[1] - y0) / H),
      width: pct((b[2] - b[0]) / W),
      height: pct((b[3] - b[1]) / H)
    }} />)}
    </CtCrop>;
}

// 근거 위치를 모르는 스캔본(문자 인식이 값을 못 읽음 · 특약에 조항이 없는지 확인): 쪽 전체를 작게, 누르면 원본 보기
export default Crop;
const CtCrop = styled.button`
  position: relative;
  display: block;
  width: 100%;
  max-width: 680px;
  padding: 0;
  overflow: hidden;
  border: 0;
  box-shadow: 0 0 0 1px var(--line-3);
  background: #fff;
  cursor: zoom-in;

  &.small {
    max-width: 420px;
  }
  & img {
    position: absolute;
    max-width: none;
  }
`;
const CtBox = styled.span`
  position: absolute;
  outline: 2px solid var(--accent);
  background: var(--accent-wash);
  mix-blend-mode: multiply;
  pointer-events: none;

  &.other {
    outline: 1px dashed var(--blue);
    background: none;
  }
`;
