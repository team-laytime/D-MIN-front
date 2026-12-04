import styled from "@emotion/styled";
const ComparisonTop = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;

  &.with-req {
    grid-template-columns: minmax(0, 1fr) minmax(300px, 30%);
  }
  @media (max-width: 1180px) {
    &.with-req {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
export default ComparisonTop;
