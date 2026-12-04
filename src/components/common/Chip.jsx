import styled from '@emotion/styled';
const Chip=styled.span`
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border: 1px solid var(--line-2);
  color: var(--fg-2);
  font-family: var(--mono);
  font-size: calc(10.5px * var(--fs));
  letter-spacing: 0.02em;
  white-space: nowrap;

  &.accent {
    border-color: rgba(255, 112, 67, 0.5);
    color: var(--accent);
  }
  &.amber {
    border-color: rgba(233, 168, 58, 0.5);
    color: var(--amber);
  }
  &.red {
    border-color: rgba(242, 85, 93, 0.55);
    color: var(--red);
  }
  &.green {
    border-color: rgba(60, 207, 145, 0.5);
    color: var(--green);
  }
  &.violet {
    border-color: rgba(165, 148, 255, 0.5);
    color: var(--violet);
  }
  &.blue {
    border-color: rgba(106, 162, 255, 0.5);
    color: var(--blue);
  }
  &.accent {
    border-color: var(--accent);
    color: var(--accent);
  }
  &.violet {
    border-color: var(--violet);
    color: var(--violet);
  }
`;
export default Chip;
