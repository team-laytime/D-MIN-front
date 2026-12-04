import styled from '@emotion/styled';
const StatusIndicator=styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;

  &::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    flex: none;
  }
  &.ok {
    color: var(--green);
  }
  &.warn {
    color: var(--amber);
  }
  &.bad {
    color: var(--red);
  }
  &.unknown {
    color: var(--violet);
  }
  &.idle {
    color: var(--fg-3);
  }
  &.live {
    color: var(--accent);
  }
`;
export default StatusIndicator;
