import VesselNotesEmpty from "./primitives/VesselNotesEmpty.jsx";
import VesselNotesMeta from "./primitives/VesselNotesMeta.jsx";
import styled from "@emotion/styled";
import { useState } from "react";
import { role, notesOf, addNote, removeNote } from "../../stores/workspace.js";
import Panel from "../common/Panel.jsx";
import { TextArea, Button } from "@blueprintjs/core";
import { PEOPLE, mentionsOf } from "../../utils/views/VesselDrawer.js";
import Mentions from "./Mentions.jsx";
/** 선박 메모: 현장 연락, 특이사항. 공유 범위, 작성자(역할), @태그 알림을 보인다. 스케줄러만 쓰고, 자기 메모만 지운다. */
function VesselNotes({
  scenarioId,
  vessel,
  canWrite
}) {
  const [text, setText] = useState('');
  const me = role()?.name;
  const notes = [...notesOf(scenarioId, vessel.id)].reverse();
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    addNote(scenarioId, vessel.id, vessel.name, t);
    setText('');
  };
  const tag = p => setText(x => `${x}${x && !x.endsWith(' ') ? ' ' : ''}@${p} `);
  return <Panel code="NOTES" title="메모">
      {canWrite && <VesselNotesForm className={"vessel-notes-form"}>
          <TextArea fill rows={3} value={text} placeholder="예: @대리점 담당 NOR 제출 예정 시각 변동 없음 확인 부탁" aria-label="메모 내용" onChange={e => setText(e.target.value)} onKeyDown={e => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
      }} />
          <VdTags className={"vd-tags"}>{PEOPLE.map(p => <button type="button" key={p} onClick={() => tag(p)}>@{p}</button>)}</VdTags>
          <VesselNotesActions className={"vessel-notes-actions"}>
            <Button size="small" intent="primary" icon="add" disabled={!text.trim()} onClick={submit}>메모 추가</Button>
          </VesselNotesActions>
        </VesselNotesForm>}
      {notes.length ? <VesselNotesElement className={"vessel-notes"}>
          {notes.map(n => <li key={n.id}>
              <VesselNotesMeta className={"vessel-notes-meta tiny"}><b>{n.who}</b><span className={"faint"}>선박 스케줄러</span><span className={"num faint"}>{n.at}</span>
                {canWrite && n.who === me && <Button size="small" variant="minimal" icon="trash" aria-label="메모 삭제" onClick={() => removeNote(scenarioId, vessel.id, vessel.name, n.id)} />}
              </VesselNotesMeta>
              <p className={"small"}>{<Mentions text={n.text} />}</p>
              {mentionsOf(n.text).length > 0 && <p className={"tiny c-accent"}>알림 보냄: {mentionsOf(n.text).join(', ')}</p>}
            </li>)}
        </VesselNotesElement> : <VesselNotesEmpty className={"small muted vessel-notes-empty"}>아직 메모가 없습니다.</VesselNotesEmpty>}
    </Panel>;
}

/** 변경 이력: 이 선박의 입력(ETA, 고정)이 언제 누구에 의해 어떻게 바뀌었는지. */
export default VesselNotes;
const VesselNotesForm = styled.div`
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
`;
const VdTags = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 6px;

  & button {
    height: 20px;
    padding: 0 6px;
    border: 1px solid var(--line-2);
    background: var(--bg-1);
    color: var(--accent);
    font-size: calc(11px * var(--fs));
    cursor: pointer;
  }
`;
const VesselNotesActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
`;
const VesselNotesElement = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    padding: 9px 12px;
    border-bottom: 1px solid var(--line);
  }
  & li:last-child {
    border-bottom: 0;
  }
  & li p {
    margin-top: 3px;
    line-height: 1.6;
    white-space: pre-wrap;
  }
`;
