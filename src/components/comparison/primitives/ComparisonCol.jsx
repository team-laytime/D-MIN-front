import styled from "@emotion/styled";
const ComparisonCol = styled.span`
  flex-wrap: wrap;
  text-align: left;

  & {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    background: none;
    padding: 0;
    font: 600 calc(12px * var(--fs)) var(--sans);
    color: var(--fg);
    cursor: pointer;
  }
`;
export default ComparisonCol;
