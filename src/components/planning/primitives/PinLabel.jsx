import styled from "@emotion/styled";
const PinLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: calc(13.5px * var(--fs));

  & .bp6-input-group {
    width: 74px;
  }
  & .bp6-input {
    height: 34px;
    font: calc(14px * var(--fs)) var(--sans);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  &.changed .bp6-input {
    color: var(--amber);
    font-weight: 700;
    box-shadow: inset 0 0 0 1px var(--amber);
  }
  &.changed .pin-in {
    color: var(--amber);
    font-weight: 700;
    border-color: var(--amber);
  }
`;
export default PinLabel;
