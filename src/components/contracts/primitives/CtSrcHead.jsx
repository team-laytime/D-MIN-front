import styled from "@emotion/styled";
const CtSrcHead = styled.div`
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
export default CtSrcHead;
