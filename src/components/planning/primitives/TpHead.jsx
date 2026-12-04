import styled from "@emotion/styled";
const TpHead = styled.header`
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  min-height: 56px;
  padding: 8px 18px;
  border-bottom: 1px solid var(--line-2);

  & h3 {
    margin: 0;
    font-size: calc(15px * var(--fs));
    font-weight: 700;
    color: var(--fg);
  }
`;
export default TpHead;
