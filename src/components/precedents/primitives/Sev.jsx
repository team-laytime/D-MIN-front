import styled from "@emotion/styled";
const Sev = styled.span`
  &.mail {
    color: var(--amber);
    background: var(--amber-wash);
    border-color: color-mix(in srgb, var(--amber) 45%, transparent);
  }
  &.ok {
    color: var(--green);
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 45%, transparent);
  }
  & {
    flex: 0 0 auto;
    font: 600 calc(11px * var(--fs))/1.5 var(--sans);
    padding: 0 6px;
    border: 1px solid;
    white-space: nowrap;
  }
  &.high {
    color: var(--red);
    background: var(--red-wash);
    border-color: color-mix(in srgb, var(--red) 45%, transparent);
  }
  &.mid {
    color: var(--amber);
    background: var(--amber-wash);
    border-color: color-mix(in srgb, var(--amber) 45%, transparent);
  }
  &.low {
    color: var(--fg-3);
    background: var(--bg-3);
    border-color: var(--line-2);
  }
`;
export default Sev;
