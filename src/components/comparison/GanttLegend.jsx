import styled from "@emotion/styled";
function GanttLegend({
  keys,
  refLabel = '후보 A'
}) {
  const L = {
    bar: ['', '접안 ~ 이안'],
    dem: ['dem', '체선 구간'],
    wait: ['wait', '정박지 대기 중 체선 시작'],
    pin: ['pin', '고정한 배'],
    chg: ['chg', `${refLabel}와 부두가 다른 배`],
    night: ['night', '야간 20~06시']
  };
  return <GanttLegendElement className={"pg-legend"}>{keys.map(k => <span key={k}><Pin className={L[k][0]} />{L[k][1]}</span>)}</GanttLegendElement>;
}
export default GanttLegend;
const GanttLegendElement = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  font-size: calc(12px * var(--fs));
  color: var(--fg-2);

  & span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  & i {
    display: inline-block;
    width: 22px;
    height: 12px;
    border: 1.5px solid var(--fg-2);
    background: var(--bg-2);
  }
  & i.dem {
    background: repeating-linear-gradient(
      135deg,
      var(--red) 0 2px,
      transparent 2px 5px
    );
    border-color: var(--fg-2);
  }
  & i.wait {
    width: 14px;
    border: 0;
    background:
      linear-gradient(to left, transparent 0 10px, var(--red) 10px 14px),
      linear-gradient(var(--red), var(--red)) right center / 100% 2px no-repeat;
  }
  & i.pin {
    border-style: dashed;
    border-color: var(--fg);
  }
  & i.chg {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  & i.night {
    border: 0;
    background: var(--night);
    outline: 1px solid var(--line-2);
  }
  & i.nb {
    box-shadow: inset 0 3px 0 var(--amber);
  }
  & .faint {
    margin-left: auto;
  }
`;
const Pin = styled.i`
  &:where(.pin) {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: calc(13.5px * var(--fs));
  }
  &:where(.pin) .bp6-input-group {
    width: 74px;
  }
  &:where(.pin) .bp6-input {
    height: 34px;
    font: calc(14px * var(--fs)) var(--sans);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  &:where(.pin).changed .bp6-input {
    color: var(--amber);
    font-weight: 700;
    box-shadow: inset 0 0 0 1px var(--amber);
  }
  &:where(.pin).changed .pin-in {
    color: var(--amber);
    font-weight: 700;
    border-color: var(--amber);
  }
`;
