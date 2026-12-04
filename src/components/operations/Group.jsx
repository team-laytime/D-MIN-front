import styled from "@emotion/styled";
import { useState } from "react";
import { Icon } from "@blueprintjs/core";
function Group({
  label,
  count,
  children,
  open: open0 = true
}) {
  const [open, setOpen] = useState(open0);
  return <ScheduleGroup className={"sp-group"}>
      <ScheduleGroupHead type="button" className={"sp-group-head"} onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon icon={open ? 'chevron-down' : 'chevron-right'} size={12} /><span>{label}</span><ScheduleCount className={"sp-count num"}>{count}</ScheduleCount>
      </ScheduleGroupHead>
      {open && <ScheduleGroupBody className={"sp-group-body"}>{children}</ScheduleGroupBody>}
    </ScheduleGroup>;
}

/** 72시간 막대. g0 = 시간축 왼쪽 끝 */
export default Group;
const ScheduleGroup = styled.section`
  padding: 2px 0;
`;
const ScheduleGroupHead = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 28px;
  padding: 0 12px;
  border: 0;
  background: none;
  color: var(--fg-2);
  font-size: calc(12px * var(--fs));
  cursor: pointer;
  text-align: left;
`;
const ScheduleCount = styled.span`
  margin-left: 2px;
  color: var(--fg-3);
  font-size: calc(11px * var(--fs));
`;
const ScheduleGroupBody = styled.div`
  display: grid;
  gap: 2px;
  padding: 0 8px;
`;
