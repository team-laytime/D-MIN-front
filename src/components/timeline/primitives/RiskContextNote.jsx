import styled from "@emotion/styled";
const RiskContextNote = styled.p`
  margin: 6px 0 0;
  color: var(--fg-2);
  font-size: calc(11px * var(--fs));
  line-height: 1.5;

  &.rc-soft {
    color: var(--amber);
  }
`;
export default RiskContextNote;
