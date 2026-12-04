import styled from "@emotion/styled";
function Brand({
  size = 15
}) {
  // 11-25 사용자가 준 로고 이미지(public/brand/dmin-logo.png)로 바꿈
  return <BrandElement className={"brand"} style={{
    fontSize: size
  }}>
      <img src="/brand/dmin-logo.png" alt="" width={size + 9} height={size + 9} style={{
      borderRadius: 4,
      background: '#fff'
    }} />
      <b>D-MIN</b>
    </BrandElement>;
}
export default Brand;
const BrandElement = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--fg-2);

  & b {
    color: var(--fg);
    font-family: var(--mono);
    font-weight: 600;
    letter-spacing: 0.14em;
  }
`;
