import styled from "@emotion/styled";
function Legend({
  items
}) {
  return <ClaimLegend className={"dm-legend"}>{items.map(s => <span key={s.label}><i style={{
        background: s.color
      }} className={s.line ? 'line' : ''} />{s.label}</span>)}</ClaimLegend>;
}

/** 월별 선 그래프. series = [{ label, color, values: cents[] }] (같은 단위 · 축 하나) */
export default Legend;
const ClaimLegend = styled.div`
  --s-claim: #338ced;
  --s-paid: #e76624;
  --s-saved: #00a888;
  --s-base: #3a4654;

  html:root[data-theme='light'] & {
    --s-claim: #257de0;
    --s-paid: #f47230;
    --s-saved: #00b894;
    --s-base: #c4ccd5;
  }
  & i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: 6px;
    vertical-align: -1px;
  }
  & {
    display: flex;
    gap: 16px;
    font-size: 12px;
    color: var(--fg-2);
    margin-bottom: 6px;
  }
  & i.line {
    height: 2px;
    width: 14px;
    vertical-align: 3px;
  }
`;
