import styled from "@emotion/styled";
import { H72 } from "../../utils/views/SchedulePanel.js";
import { fmt } from "../../utils/time.js";
/** 72시간 막대. g0 = 시간축 왼쪽 끝 */
function Bar({
  p,
  v,
  g0,
  t,
  label = true
}) {
  const left = Math.max(0, (p.etb - g0) / H72) * 100;
  const width = (Math.min(p.etu, g0 + H72) - Math.max(p.etb, g0)) / H72 * 100;
  const st = p.etu <= t ? 'done' : p.etb <= t ? 'on' : '';
  return <HomeSchedBar className={`home-sched-bar ${st}`} style={{
    left: `${left}%`,
    width: `${width}%`
  }} title={`${v?.name ?? p.vid} ${fmt(p.etb)}~${fmt(p.etu)}`}>{label ? v?.name ?? p.vid : null}</HomeSchedBar>;
}
export default Bar;
const HomeSchedBar = styled.span`
  position: absolute;
  top: 3px;
  bottom: 3px;
  padding: 0 4px;
  overflow: hidden;
  white-space: nowrap;
  font-size: calc(10px * var(--fs));
  line-height: 16px;
  color: #fff;
  background: var(--accent);
  border-right: 1px solid var(--bg-1);

  &.done {
    background: var(--fg-3);
  }
  &.on {
    background: var(--green);
  }
`;
