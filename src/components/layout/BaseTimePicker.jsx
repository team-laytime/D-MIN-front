import styled from "@emotion/styled";
import { useState } from "react";
import { Button, HTMLSelect, Icon, PopoverNext } from "@blueprintjs/core";
import { useApp } from "../../stores/AppProvider.jsx";
import { pickBase, pickedBase } from "../../stores/timeBase.js";
import { fmtFull, toMin } from "../../utils/time.js";

// 화면 시각은 모두 기준 시각부터의 분이라, 바꾸면 새로 불러 확정 일정 · 메일 간트를 그 시각으로 다시 그린다(로그인은 그대로).
const apply = (roleId, iso) => {
  pickBase(roleId, iso);
  globalThis.location.reload();
};
const HOURS = Array.from({
  length: 24
}, (_, h) => `${String(h).padStart(2, '0')}:00`);

/**
 * 이용자 · 지불 · 계약 담당의 기준 시각(화면의 「지금」). 12-08 스케줄러 머리글(DatasetPicker)처럼 「현재 … KST」 시계 하나를 누르면 고르는
 * 창이 열린다(따로 있던 「기준 시각」 버튼과 시계를 합침). 기본은 적용 중인 확정을 스케줄러가 계산한 기준 시각이고, 고른 시각은 이 브라우저에만 남는다.
 */
function BaseTimePicker() {
  const {
    role,
    scheduleKnown,
    schedulerAt
  } = useApp();
  const picked = pickedBase(role.id);
  const current = scheduleKnown ? fmtFull(0) : null;
  const sched = schedulerAt ? fmtFull(toMin(schedulerAt)) : null;
  const [draft, setDraft] = useState('');
  const [day, hm] = draft.split(' ');
  const valid = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(draft) && draft !== current;
  return <PopoverNext placement="bottom-end" arrow={false} onOpening={() => setDraft(current ?? sched ?? '')} content={<Pop role="dialog" aria-label="기준 시각 고르기">
        <PopK>스케줄러 기준 시각</PopK>
        <PopItem type="button" className={`num ${!picked ? 'on' : ''}`} disabled={!picked || !sched} onClick={() => apply(role.id, null)} title={picked ? '스케줄러 기준 시각으로 돌아갑니다' : '지금 이 시각을 쓰고 있습니다'}>
          {sched ?? '확정 없음'}{picked && sched && <span className="faint tiny"> 으로 돌아가기</span>}
        </PopItem>
        <PopK>직접 고르기 <span className="faint">이 브라우저에만 적용</span></PopK>
        <PopPick>
          <PopDate type="date" className="num" value={day ?? ''} aria-label="기준 날짜" onChange={e => setDraft(`${e.target.value} ${hm ?? '00:00'}`)} />
          <HTMLSelect value={hm ?? '00:00'} aria-label="기준 시각" onChange={e => setDraft(`${day ?? (sched ?? '').split(' ')[0]} ${e.target.value}`)} options={!hm || HOURS.includes(hm) ? HOURS : [hm, ...HOURS]} />
          <Button intent="primary" text="열기" disabled={!valid} onClick={() => apply(role.id, `${draft.replace(' ', 'T')}:00+09:00`)} />
        </PopPick>
      </Pop>}>
      <Trigger type="button" className="clock mono" aria-label="현재 시각 바꾸기" title="눌러서 이 화면의 현재 시각 바꾸기(이 브라우저에만)">
        {current ? <><span className="faint">현재</span> <b>{current}</b> <span className="faint">KST</span></> : <span className="faint">아직 정해진 스케줄 없음</span>}
        {picked && <Picked className="tiny">직접 고름</Picked>}
        <Icon icon="caret-down" size={12} className="faint" />
      </Trigger>
    </PopoverNext>;
}
export default BaseTimePicker;
// 아래 모양은 DatasetPicker(스케줄러 시계 · 팝업)와 같게 둔다
const Trigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  background: none;
  color: var(--fg);
  font-size: calc(12px * var(--fs));
  cursor: pointer;

  & b {
    font-weight: 500;
  }
  &:hover,
  &[aria-expanded='true'] {
    border-color: var(--line-2);
    background: var(--bg-2);
  }
`;
const Picked = styled.span`
  padding: 0 4px;
  border: 1px solid var(--amber);
  color: var(--amber);
`;
const Pop = styled.div`
  width: 344px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
const PopK = styled.div`
  font-size: calc(11.5px * var(--fs));
  font-weight: 600;
  color: var(--fg-2);

  & .faint {
    font-weight: 400;
    margin-left: 4px;
  }
`;
const PopItem = styled.button`
  height: 30px;
  margin-bottom: 4px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg);
  font-size: calc(12.5px * var(--fs));
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--line-3);
    background: var(--bg-3);
  }
  &.on {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 700;
    cursor: default;
  }
`;
const PopPick = styled.div`
  display: flex;
  gap: 6px;
  align-items: center;

  & .bp6-html-select select {
    height: 30px;
  }
`;
const PopDate = styled.input`
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--line-2);
  background: var(--bg);
  color: var(--fg);
  font: inherit;
`;
