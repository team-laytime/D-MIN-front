import styled from "@emotion/styled";
function Stats({
  items,
  className = ''
}) {
  return <CommonStats className={`stats ${className}`}>
      {/* onClick이 있는 칸은 버튼(눌러서 그 목록으로) */}
      {items.map(s => <CommonStat className={`stat ${s.onClick ? 'click' : ''}`} key={s.label} as={s.onClick ? 'button' : 'div'} type={s.onClick ? 'button' : undefined} onClick={s.onClick} title={s.title}>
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

  &.click {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  &.click:hover {
    background: var(--bg-3);
  }
  &.click:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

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
