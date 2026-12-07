import styled from "@emotion/styled";
import { useState } from "react";
import { Button, Icon, PopoverNext } from "@blueprintjs/core";
import { useApp } from "../../stores/AppProvider.jsx";
import { pickBase, pickedBase } from "../../stores/timeBase.js";
import { fmtFull, toMin } from "../../utils/time.js";

const kstText = iso => fmtFull(toMin(iso)).replace(/-/g, '/');
// 화면 시각은 모두 기준 시각부터의 분이라, 바꾸면 새로 불러 확정 일정 · 메일 간트를 그 시각으로 다시 그린다(로그인은 그대로).
const apply = (roleId, iso) => {
  pickBase(roleId, iso);
  globalThis.location.reload();
};

/**
 * 이용자 · 지불 · 계약 담당의 기준 시각(화면의 「지금」). 기본은 적용 중인 확정을 스케줄러가 계산한 기준 시각이고,
 * 고른 시각은 이 브라우저에만 남는다(시연 · 연동 확인용, 다른 사람 화면은 그대로).
 */
function BaseTimePicker() {
  const {
    role,
    scheduleKnown,
    schedulerAt
  } = useApp();
  const picked = pickedBase(role.id);
  const [draft, setDraft] = useState('');
  const current = scheduleKnown ? fmtFull(0) : null;
  const open = () => setDraft(current ? current.replace(' ', 'T') : '');
  const valid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(draft);
  return <PopoverNext placement="bottom-end" onOpening={open} content={<Pop role="dialog" aria-label="기준 시각 고르기">
        <PopK>스케줄러 기준 시각</PopK>
        <PopRow>
          <b className="num">{schedulerAt ? kstText(schedulerAt) : '확정 없음'}</b>
          <Button small text={picked ? '이 시각으로 돌아가기' : '지금 쓰는 중'} disabled={!picked || !schedulerAt} onClick={() => apply(role.id, null)} />
        </PopRow>
        <PopK>직접 고르기 <span className="faint">이 브라우저에만 적용</span></PopK>
        <PopRow>
          <input type="datetime-local" className="num" value={draft} aria-label="기준 시각" onChange={e => setDraft(e.target.value)} />
          <Button intent="primary" small text="열기" disabled={!valid || draft === current?.replace(' ', 'T')} onClick={() => apply(role.id, `${draft}:00+09:00`)} />
        </PopRow>
      </Pop>}>
      <Trigger type="button" aria-label="기준 시각 고르기">
        <Icon icon="calendar" size={13} className="faint" />
        <span className="faint tiny">기준 시각</span>
        <b className="num">{current ? current.replace(/-/g, '/') : '-'}</b>
        {picked && <span className="faint tiny">(직접 고름)</span>}
        <Icon icon="caret-down" size={12} className="faint" />
      </Trigger>
    </PopoverNext>;
}
export default BaseTimePicker;
const Trigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  padding: 0 8px 0 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg);
  font: inherit;
  cursor: pointer;
`;
const Pop = styled.div`
  display: grid;
  gap: 8px;
  padding: 12px;
  min-width: 300px;
`;
const PopK = styled.div`
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);
`;
const PopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  & input {
    height: 26px;
    border: 1px solid var(--line-2);
    background: var(--bg);
    color: var(--fg);
    font: inherit;
    padding: 0 6px;
  }
`;
