import styled from "@emotion/styled";
const Vd2Head = styled.header`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 57px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--line-2);

  & h3 {
    margin: 0;
    font-size: calc(18px * var(--fs));
    font-weight: 700;
    color: var(--fg);
  }
`;
export default Vd2Head;
