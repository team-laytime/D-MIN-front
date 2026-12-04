import styled from "@emotion/styled";
function Stats({
  items,
  className = ''
}) {
  return <CommonStats className={`stats ${className}`}>
      {items.map(s => <CommonStat className={"stat"} key={s.label}>
          <CommonStatLabel className={"stat-label"}>{s.label}</CommonStatLabel>
          <CommonStatValue className={`stat-value ${s.tone ? `c-${s.tone}` : ''}`}>{s.value}</CommonStatValue>
          {s.sub && <CommonStatSub className={"stat-sub"}>{s.sub}</CommonStatSub>}
        </CommonStat>)}
    </CommonStats>;
}
export default Stats;
const CommonStats = styled.div`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  border: 1px solid var(--line);
  background: var(--bg-2);
`;
const CommonStat = styled.div`
  padding: 9px 14px 10px;
  min-width: 0;

  & + .stat {
    border-left: 1px solid var(--line);
  }
`;
const CommonStatLabel = styled.div`
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);
  letter-spacing: 0.02em;
  white-space: nowrap;
`;
const CommonStatValue = styled.div`
  margin-top: 2px;
  font-family: var(--mono);
  font-size: calc(18px * var(--fs));
  font-weight: 500;
  color: var(--fg);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  &.c-amber {
    color: var(--amber);
  }
`;
const CommonStatSub = styled.div`
  margin-top: 1px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;
