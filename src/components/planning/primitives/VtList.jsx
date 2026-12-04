import styled from "@emotion/styled";
const VtList = styled.section`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-right: 1px solid var(--line-2);

  @media (max-width: 1100px) {
    & {
      border-right: 0;
      border-bottom: 1px solid var(--line-2);
      max-height: 60vh;
    }
  }
`;
export default VtList;
