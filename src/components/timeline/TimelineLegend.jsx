import styled from "@emotion/styled";
function TimelineLegend({
  hlLabel = '표시한 배',
  keys = ['work', 'dem', 'night', 'hl', 'fixed', 'nightBand', 'block'],
  hint = '막대를 누르면 계획 일정'
}) {
  const L = {
    work: ['gt-key', '작업(접안~이안)'],
    wait: ['gt-key wait', '도착 후 대기'],
    dem: ['gt-key dem', '체선 발생'],
    night: ['gt-key night', '야간 접안'],
    hl: ['gt-key hl', hlLabel],
    fixed: ['gt-key fixed', '고정한 배'],
    nightBand: ['gt-key band', '야간 20~06시'],
    block: ['gt-key block', '사용 불가']
  };
  return <TimelineLegendElement className={"gt-legend"}>{keys.map(k => <span key={k}><TimelineKey className={L[k][0]} />{L[k][1]}</span>)}{hint && <span className={"faint"}>{hint}</span>}</TimelineLegendElement>;
}
export default TimelineLegend;
const TimelineLegendElement = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--line);
  font-size: calc(10.5px * var(--fs));
  color: var(--fg-2);

  & > span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
`;
const TimelineKey = styled.i`
  &:where(.gt-key) {
    display: inline-block;
    width: 14px;
    height: 9px;
    border: 1px solid var(--fg-3);
    background: var(--bg-4);
  }
  &:where(.gt-key).dem {
    border-color: var(--red);
    background: var(--dem-bg);
  }
  &:where(.gt-key).night {
    border-color: var(--amber);
    background: var(--amber-wash);
  }
  &:where(.gt-key).hl {
    border-color: var(--blue);
    box-shadow: inset 0 0 0 1px var(--blue);
  }
  &:where(.gt-key).fixed {
    border-style: dashed;
  }
  &:where(.gt-key).band {
    border-color: var(--line-2);
    background: var(--night);
  }
  &:where(.gt-key).block {
    border: 1px dashed var(--red);
    background: var(--red-wash);
  }
  &:where(.gt-key).wait {
    height: 0;
    border: 0;
    border-top: 2px dashed var(--amber);
    background: none;
  }
`;
