import styled from "@emotion/styled";
const ReportChartLabel = styled.text`
  font-family: var(--sans);
  font-size: calc(12px * var(--fs));
  fill: var(--fg);

  &.small {
    font-size: calc(11px * var(--fs));
    fill: var(--fg-2);
  }
`;
export default ReportChartLabel;
