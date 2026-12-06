import styled from "@emotion/styled";
import { useState, useRef, useEffect } from "react";
import { HTMLSelect, Icon, Button } from "@blueprintjs/core";
import { clashesOf } from "../../utils/views/Shell.js";
/**
 * 11-26 데이터셋 고르기: 상단에는 「기준 시각 2025/11/09 09:00」 버튼 하나. 누르면 시연 날짜(바로 열림)와 직접 고르기(날짜 · 정시 + 열기).
 * 직접 고를 때 「열기」를 눌러야 바뀐다(바꿀 때마다 하역 속도 · 후보 계산이 돌기 때문). 날짜별 파일은 예전처럼 목록.
 */
function DatasetPicker({
  datasets,
  scenarioId,
  onOpen
}) {
  const [file, start] = (scenarioId ?? '').split('@');
  const d = datasets.find(x => x.id === file) ?? datasets.at(-1);
  const [draft, setDraft] = useState(start ?? '');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  useEffect(() => {
    setDraft(start ?? '');
  }, [start]);
  // 바깥을 누르거나 Esc면 닫는다
  useEffect(() => {
    if (!open) return;
    const onDown = e => {
      if (!wrapRef.current?.contains(e.target)) {
        setOpen(false);
        setDraft(start ?? '');
      }
    };
    const onKey = e => {
      if (e.key === 'Escape') {
        setOpen(false);
        setDraft(start ?? '');
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, start]);
  if (!d || d.kind !== 'year') {
    return <ScenSelect className={"scen-select"} id="scen" data-tour="scen">
        <span className={"faint tiny"}>데이터셋</span>
        <HTMLSelect minimal value={scenarioId ?? ''} onChange={e => onOpen(e.target.value)} aria-label="데이터셋" options={datasets.length ? datasets.map(x => ({
        value: x.id,
        label: x.label
      })) : [{
        value: '',
        label: '불러오는 중'
      }]} />
      </ScenSelect>;
  }
  const [day, hm] = draft.split(' ');
  const wellFormed = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(draft) && day >= d.range.from && day <= d.range.to;
  // 11-26 같은 선석에 두 척이 동시에 있던 기록(겹침)이 계획 기간(기준 시각 + days)에 걸리면 시연용으로 고르지 않는다
  const clash = wellFormed ? clashesOf(draft, d.days, d.overlaps ?? []) : [];
  const valid = wellFormed && !clash.length;
  const close = () => {
    setOpen(false);
    setDraft(start ?? '');
  };
  const pick = to => {
    setOpen(false);
    if (to && to !== start) onOpen(`${d.id}@${to}`);
  };
  const hours = Array.from({
    length: 24
  }, (_, h) => `${String(h).padStart(2, '0')}:00`);
  return <ScenWrap className={"scen-wrap"} ref={wrapRef}>
      <ScenSelectScenTrigger type="button" className={"scen-select scen-trigger"} id="scen" data-tour="scen" aria-expanded={open} onClick={() => open ? close() : setOpen(true)} aria-label="기준 시각 고르기">
        <Icon icon="calendar" size={13} className={"faint"} />
        <span className={"faint tiny"}>기준 시각</span>
        <b className={"num"}>{start ? start.replace(/-/g, '/') : '불러오는 중'}</b>
        <Icon icon={open ? 'caret-up' : 'caret-down'} size={12} className={"faint"} />
      </ScenSelectScenTrigger>
      {open && <ScenPop className={"scen-pop"} role="dialog" aria-label="기준 시각 고르기">
          <ScenPopK className={"scen-pop-k"}>시연 날짜</ScenPopK>
          <ScenPopList className={"scen-pop-list"}>
            {d.shortcuts.map(x => <ScenPopItem key={x} type="button" className={`scen-pop-item num ${x === start ? 'on' : ''}`} onClick={() => pick(x)} title={x}>{x.slice(5).replace('-', '/')}</ScenPopItem>)}
          </ScenPopList>
          <ScenPopK className={"scen-pop-k"}>직접 고르기 <span className={"faint"}>{d.range.from.slice(0, 4)}년 안</span></ScenPopK>
          <ScenPopPick className={"scen-pop-pick"}>
            <ScenPopDate type="date" className={"scen-pop-date num"} value={day ?? ''} min={d.range.from} max={d.range.to} aria-label="기준 날짜" onChange={e => setDraft(`${e.target.value} ${hm ?? '09:00'}`)} />
            <HTMLSelect value={hm ?? '09:00'} aria-label="기준 시각" onChange={e => setDraft(`${day ?? d.default_start.split(' ')[0]} ${e.target.value}`)} options={hours.includes(hm) || !hm ? hours : [hm, ...hours]} />
            <Button intent="primary" text="열기" disabled={!valid || draft === start} onClick={() => pick(draft)} />
          </ScenPopPick>
          {clash.length > 0 && <ScenPopWarn className={"scen-pop-warn"}>
              {d.days * 24}시간 안에 같은 선석에 두 척이 동시에 있던 기록이 있어 고를 수 없습니다.
              <ScenPopWarnList className={"scen-pop-warn-list"}>{clash.slice(0, 3).map(w => `${w.berth} ${w.start.slice(5).replace('-', '/')}~${w.end.slice(11)}`).join(', ')}{clash.length > 3 ? ` 외 ${clash.length - 3}건` : ''}</ScenPopWarnList>
            </ScenPopWarn>}
        </ScenPop>}
    </ScenWrap>;
}

/** 기준 시각(KST 'YYYY-MM-DD HH:MM')부터 days일 안에 걸리는 선석 겹침 구간 */
export default DatasetPicker;
const ScenSelect = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding-left: 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);

  & .bp6-html-select select {
    background: transparent !important;
    box-shadow: none !important;
    font-size: calc(12px * var(--fs));
    height: 26px;
  }
`;
const ScenWrap = styled.div`
  position: relative;
`;
const ScenSelectScenTrigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding-left: 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);

  & .bp6-html-select select {
    background: transparent !important;
    box-shadow: none !important;
    font-size: calc(12px * var(--fs));
    height: 26px;
  }
  & {
    gap: 8px;
    padding-right: 8px;
    color: var(--fg);
    font: inherit;
    cursor: pointer;
  }
  & b {
    font-size: calc(13px * var(--fs));
    font-weight: 600;
    letter-spacing: 0.01em;
  }
  &:hover {
    border-color: var(--line-3);
  }
`;
const ScenPop = styled.div`
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 30;
  width: 344px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 1px solid var(--line-3);
  background: var(--bg-2);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
`;
const ScenPopK = styled.div`
  font-size: calc(11.5px * var(--fs));
  font-weight: 600;
  color: var(--fg-2);

  & .faint {
    font-weight: 400;
    margin-left: 4px;
  }
`;
const ScenPopList = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 4px;
`;
const ScenPopItem = styled.button`
  height: 30px;
  white-space: nowrap;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg);
  font-size: calc(12.5px * var(--fs));
  cursor: pointer;

  &:hover {
    border-color: var(--line-3);
    background: var(--bg-3);
  }
  &.on {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 700;
  }
`;
const ScenPopPick = styled.div`
  display: flex;
  gap: 6px;
  align-items: center;

  & .bp6-html-select select {
    height: 30px;
  }
`;
const ScenPopDate = styled.input`
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 6px;
  border: 1px solid var(--line-2);
  background: var(--input-bg);
  color: var(--fg);
  font-size: calc(12.5px * var(--fs));
  /* 12-05 운영체제가 아니라 앱 테마를 따른다. 'light dark'면 다크 모드 PC에서 흰 입력칸에 흰 달력 아이콘이 그려져 안 보였다 */
  color-scheme: light;
  html:root:not([data-theme='light']) & {
    color-scheme: dark;
  }
  &::-webkit-calendar-picker-indicator {
    opacity: 0.65;
    cursor: pointer;
    margin: 0;
    padding: 2px;
  }
`;
const ScenPopWarn = styled.p`
  white-space: normal;
  word-break: keep-all;
  overflow-wrap: anywhere;
  margin: 0;
  padding: 6px 8px;
  border-left: 3px solid var(--amber);
  background: var(--amber-wash);
  color: var(--fg);
  font-size: calc(11.5px * var(--fs));
  line-height: 1.5;
`;
const ScenPopWarnList = styled.span`
  display: block;
  white-space: normal;
  overflow-wrap: anywhere;
  margin-top: 2px;
  color: var(--fg-2);
  font-family: var(--mono);
  font-size: calc(11px * var(--fs));
`;
