import styled from "@emotion/styled";
import { Fragment, useEffect, useState } from "react";
import { Dialog, Button, HTMLSelect } from "@blueprintjs/core";
import DataTable from "../common/DataTable.jsx";
import DateTimeField from "../planning/DateTimeField.jsx";
import { getSof, addSofEntry } from "../../api/sof.js";
import { SOF_EVENTS, SOF_STOPS, callOf, changesOf } from "../../utils/sof.js";
import { NOW, fmt, toMin, toIso, fromInput } from "../../utils/time.js";

const at = iso => iso ? fmt(toMin(iso)) : '-';
const span = r => `${at(r.startedAt)}${r.endedAt ? ` ~ ${at(r.endedAt)}` : ''}`;
const who = r => r.recordedBy?.name ?? `#${r.recordedBy?.id}`;
const label = code => SOF_EVENTS[code] ?? SOF_STOPS[code] ?? code;
const isoOf = min => min == null ? null : toIso(min);
// 칸의 흐린 예시: 데이터(데이터셋 · 공공데이터)가 알려 준 시각 → 확정 일정 예정 시각 → 머리글 「현재」. 값으로 넣지 않는다.
const hintOf = (sof, code) => toMin(sof.proposals.find(p => p.code === code)?.at ?? sof.expected[code]) ?? NOW;
// 「지금」 버튼: 실제 시계(시연 기준 시각이 아님)
const nowMin = () => toMin(new Date().toISOString());
// 확정 일정의 예정 시각 이름(서버 expected: 입항 · 접안 · 작업 종료)
const PLAN_NAMES = { arrived: 'ETA', berthed: 'ETB', sailed: 'ETD' };
// 자동 제안의 근거: 확정 일정의 바탕 데이터셋에 남은 실제 운항 기록
const BASIS = { nor_tendered: 'NOR 제출 기록', berthed: '실제 접안 기록', sailed: '실제 이안 기록' };
// 남긴 줄의 출처: 제안을 그대로 받아들였는지, 직접 넣었는지
// 줄마다 「어떻게 넣었나 · 누가」 같은 꼴: 「직접 입력 · 신PD」 · 「제안대로 입력 · 신PD」
const SOURCE = { DATASET: '제안대로 입력', MANUAL: '직접 입력' };
const sourceText = r => <span className="small muted">{SOURCE[r.source] ?? '직접 입력'} · {who(r)}</span>;
const NEW_STOP = { code: 'STOP_WEATHER', from: null, to: null, reason: '' };

/** 이름이 보이는 입력 칸(중단 · 수정 칸) */
const Field = ({ name, grow = false, children }) => <label className={`sof-field ${grow ? 'grow' : ''}`}><span className="tiny muted">{name}</span>{children}</label>;

/**
 * 우리 SOF 입력(부두 하역팀, 담당 부두 배만). 작업이 끝난 뒤 일지를 보고 한 번에 넣어도 된다.
 * 계획 시각은 예시일 뿐 값으로 넣지 않고, 자동 제안(시연 데이터의 실제 기록)은 「이 시각으로 기록」을 눌러야 기록이 된다. 수정 · 삭제는 사유와 함께 새 줄이 남는다.
 */
function SofDialog({ placement, onClose, onLoad }) {
  const call = callOf(placement?.vid);
  const [sof, setSofState] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState(null);
  const [stop, setStop] = useState(NEW_STOP);
  // 선주 청구가 이미 접수된 입항 건이면 새로 넣는 줄에도 사유를 받는다(서버도 막음)
  const [lateReason, setLateReason] = useState('');
  const setSof = s => {
    setSofState(s);
    onLoad?.(s);
  };
  useEffect(() => {
    if (!call) return;
    setSofState(null);
    setError(null);
    getSof(call).then(setSof, e => setError(e.message));
  }, [placement?.vid]);
  const send = async body => {
    const isNew = body.supersedesId == null;
    if (isNew && sof?.claimReceivedAt && !lateReason.trim()) {
      setError('청구 후 기록 사유를 적어 주세요.');
      return false;
    }
    if (isNew && sof?.claimReceivedAt) body = { ...body, changeReason: lateReason };
    setBusy(true);
    setError(null);
    try {
      setSof(await addSofEntry(call, body));
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const addEvent = async (code, iso, source) => {
    if (await send({ type: 'EVENT', code, startedAt: iso, source })) setDrafts(d => ({ ...d, [code]: null }));
  };
  const saveEdit = async () => {
    const r = editing.row;
    if (!editing.reason.trim()) return setError(`${editing.remove ? '삭제' : '수정'} 사유를 적어 주세요.`);
    const body = editing.remove
      ? { supersedesId: r.id, removed: true, changeReason: editing.reason }
      : { type: r.type, code: r.code, startedAt: isoOf(editing.from), endedAt: isoOf(editing.to), reason: r.type === 'STOP' ? editing.stopReason : null, supersedesId: r.id, changeReason: editing.reason };
    if (await send(body)) setEditing(null);
  };
  const addStop = async () => {
    if (stop.from == null || !stop.reason.trim()) return setError('중단 시작 시각과 사유를 넣어 주세요.');
    if (await send({ type: 'STOP', code: stop.code, startedAt: isoOf(stop.from), endedAt: isoOf(stop.to), reason: stop.reason })) setStop(s => ({ ...NEW_STOP, code: s.code }));
  };
  const edit = (row, remove = false) => setEditing({ row, remove, from: toMin(row.startedAt), to: row.endedAt ? toMin(row.endedAt) : null, stopReason: row.reason ?? '', reason: '' });
  const rowActions = row => <span className="sof-actions">
      <Button small minimal text="수정" disabled={busy} onClick={() => edit(row)} />
      <Button small minimal intent="danger" text="삭제" disabled={busy} onClick={() => edit(row, true)} />
    </span>;
  // 수정 칸은 누른 줄 바로 아래에 펼친다
  const editPanel = row => {
    if (editing?.row.id !== row.id) return null;
    const isStop = row.type === 'STOP';
    return <div className="sof-edit small" role="group" aria-label={editing.remove ? '삭제' : '수정'}>
        <b>{editing.remove ? '삭제' : '수정'}: {label(row.code)}</b>
        {!editing.remove && <>
          <Field name={isStop ? '시작' : '시각'}><DateTimeField typed hint={NOW} value={editing.from} label={isStop ? '수정할 시작' : '수정할 시각'} onChange={s => setEditing(x => ({ ...x, from: fromInput(s) }))} /></Field>
          {isStop && <>
            <Field name="끝(진행 중이면 비움)"><span className="sof-new">
              <DateTimeField typed hint={NOW} value={editing.to} label="수정할 끝" onChange={s => setEditing(x => ({ ...x, to: fromInput(s) }))} />
              {editing.to != null && <Button small minimal text="비우기" onClick={() => setEditing(x => ({ ...x, to: null }))} />}
            </span></Field>
            <Field name="중단 사유"><input className="bp6-input" value={editing.stopReason} onChange={e => setEditing(x => ({ ...x, stopReason: e.target.value }))} /></Field>
          </>}
        </>}
        <Field name={editing.remove ? '삭제 사유' : '수정 사유'} grow><input className="bp6-input" placeholder="예: 일지 다시 확인" value={editing.reason} onChange={e => setEditing(x => ({ ...x, reason: e.target.value }))} /></Field>
        <Button small intent={editing.remove ? 'danger' : 'primary'} text={editing.remove ? '삭제' : '저장'} disabled={busy} onClick={saveEdit} />
        <Button small minimal text="취소" onClick={() => setEditing(null)} />
      </div>;
  };
  const changes = sof ? changesOf(sof) : [];
  return <SofDialogBox isOpen={Boolean(placement)} onClose={onClose} title={`SOF 기록: ${placement?.name ?? ''}`} style={{ width: 780 }}>
      <div className="bp6-dialog-body">
        {!call && <p className="small c-red">이 배는 입항 건 키(호출부호 · 입항연도 · 입항횟수)를 알 수 없어 기록할 수 없습니다.</p>}
        {error && <p className="small c-red" role="alert">{error}</p>}
        {call && !sof && !error && <p className="small muted">불러오는 중…</p>}
        {sof && <>
          <p className="small muted">{sof.berthLabel}. 작업이 끝난 뒤 일지를 보고 한 번에 입력해도 됩니다. 「확정 일정」 시각은 예정이고 기록이 아닙니다. 사건 시각은 순서(ATA → ATB → 하역 → ATD)에 맞아야 합니다.</p>
          {sof.claimReceivedAt && <div className="sof-late small" role="note">
              <span className="c-amber">이 입항 건은 선주 청구가 {at(sof.claimReceivedAt)}에 접수됐습니다. 지금 넣거나 고치는 기록은 「청구 후 기록」으로 표시되고(협상 근거로 약함) 사유가 필요합니다.</span>
              <Field name="입력 사유" grow><input className="bp6-input" placeholder="예: 하역 일지를 다시 보고 빠진 기록을 채움" value={lateReason} onChange={e => setLateReason(e.target.value)} /></Field>
            </div>}
          <DataTable className="dt">
            <thead><tr><th>사건</th><th>기록</th><th className="r">입력</th></tr></thead>
            <tbody>{sof.eventCodes.map(code => {
              const rows = sof.entries.filter(r => r.type === 'EVENT' && r.code === code);
              const proposal = sof.proposals.find(p => p.code === code);
              const editRow = rows.find(r => r.id === editing?.row.id);
              return <Fragment key={code}>
                <tr>
                  <td className="strong">{SOF_EVENTS[code] ?? code}</td>
                  <td>{rows.length ? rows.map(r => <div key={r.id} className="sof-rec"><span className="num strong">{at(r.startedAt)}</span>{sourceText(r)}{rowActions(r)}</div>)
                    : proposal ? <div className="sof-rec"><span className="num">{at(proposal.at)}</span><span className="small muted">제안 · 근거: 데이터셋 운항 기록({BASIS[code] ?? '기록'})</span><Button small intent="primary" text="이 시각으로 기록" disabled={busy} onClick={() => addEvent(code, proposal.at, 'DATASET')} /></div>
                    : <span className="small muted">{sof.expected[code] ? `확정 일정 ${PLAN_NAMES[code] ?? ''} ${at(sof.expected[code])}` : '기록 없음'}</span>}</td>
                  <td className="r">
                    {!rows.length && <span className="sof-new">
                      <DateTimeField typed hint={hintOf(sof, code)} value={drafts[code] ?? null} label={`${SOF_EVENTS[code]} 시각`} onChange={s => setDrafts(d => ({ ...d, [code]: fromInput(s) }))} />
                      <Button small minimal text="지금" onClick={() => setDrafts(d => ({ ...d, [code]: nowMin() }))} />
                      <Button small text="저장" disabled={busy || drafts[code] == null} onClick={() => addEvent(code, isoOf(drafts[code]), 'MANUAL')} />
                    </span>}
                  </td>
                </tr>
                {editRow && <tr><td colSpan={3}>{editPanel(editRow)}</td></tr>}
              </Fragment>;
            })}</tbody>
          </DataTable>

          <h4 className="sof-h">대기 · 중단</h4>
          {/* 사건 표와 같은 칸: 종류 | 기간 | 출처 · 입력자 | 수정 삭제. 중단 사유는 출처 아래 줄 */}
          <DataTable className="dt">
            <thead><tr><th>종류</th><th>기록</th></tr></thead>
            <tbody>{sof.entries.filter(r => r.type === 'STOP').map(r => <Fragment key={r.id}>
                <tr>
                  <td className="strong">{SOF_STOPS[r.code] ?? r.code}</td>
                  <td><div className="sof-rec sof-span"><span className="num strong">{at(r.startedAt)} ~ {r.endedAt ? at(r.endedAt) : '진행 중'}</span>{sourceText(r)}{rowActions(r)}{r.reason && <span className="sof-note small muted">사유: {r.reason}</span>}</div></td>
                </tr>
                {editing?.row.id === r.id && <tr><td colSpan={2}>{editPanel(r)}</td></tr>}
              </Fragment>)}
              {!sof.entries.some(r => r.type === 'STOP') && <tr><td colSpan={2} className="small muted">기록한 대기 · 중단이 없습니다.</td></tr>}
            </tbody>
          </DataTable>
          <div className="sof-stop-form">
            <Field name="종류"><HTMLSelect value={stop.code} onChange={e => setStop(s => ({ ...s, code: e.target.value }))} options={sof.stopKinds.map(k => ({ value: k, label: SOF_STOPS[k] ?? k }))} /></Field>
            <Field name="시작"><DateTimeField typed hint={NOW} value={stop.from} label="중단 시작" onChange={s => setStop(x => ({ ...x, from: fromInput(s) }))} /></Field>
            <Field name="끝(진행 중이면 비움)"><span className="sof-new">
              <DateTimeField typed hint={NOW} value={stop.to} label="중단 끝" onChange={s => setStop(x => ({ ...x, to: fromInput(s) }))} />
              {stop.to != null && <Button small minimal text="비우기" onClick={() => setStop(x => ({ ...x, to: null }))} />}
            </span></Field>
            <Field name="사유" grow><input className="bp6-input" placeholder="예: 강풍 15m/s" value={stop.reason} onChange={e => setStop(s => ({ ...s, reason: e.target.value }))} /></Field>
            <Button small text="중단 추가" disabled={busy} onClick={addStop} />
          </div>

          {changes.length > 0 && <details className="small sof-history">
              <summary>수정 이력 {changes.length}건</summary>
              {changes.map(({ change: c, old }) => <div key={c.id} className="muted">
                  {c.removed ? '삭제' : '수정'}: {label(old.code)} <span className="num">{span(old)}</span>{!c.removed && <> → <span className="num">{span(c)}</span></>}, 사유: {c.changeReason} ({who(c)}, 입력 시각 {at(c.capturedAt)})
                </div>)}
            </details>}
        </>}
      </div>
    </SofDialogBox>;
}
export default SofDialog;
const SofDialogBox = styled(Dialog)`
  & .sof-new { display: inline-flex; gap: 4px; align-items: center; }
  & .sof-actions { display: inline-flex; margin-left: auto; }
  /* 사건 한 줄: 시각 | 출처 · 입력자(아래 줄에 확인 문구) | 버튼. 줄마다 같은 자리에 오게 칸을 고정한다 */
  & .sof-rec { display: grid; grid-template-columns: 7.5em minmax(0, 1fr) auto; column-gap: 10px; row-gap: 2px; align-items: center; }
  & .sof-rec + .sof-rec { margin-top: 4px; }
  & .sof-rec .sof-actions, & .sof-rec > .bp6-button { justify-self: end; }
  & .sof-rec .sof-note { grid-column: 2 / 4; }
  & .sof-h { margin: 14px 0 6px; font-size: calc(13px * var(--fs)); }
  & .sof-rec.sof-span { grid-template-columns: 15em minmax(0, 1fr) auto; }
  /* 사건 표 · 대기 · 중단 표의 첫 칸 폭을 맞춘다 */
  & .dt th:first-child { width: 9em; }
  & .sof-field { display: inline-flex; flex-direction: column; gap: 2px; }
  & .sof-field.grow { flex: 1 1 160px; }
  & .sof-stop-form, & .sof-edit { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin-top: 8px; }
  & .sof-edit { padding: 8px; border: 1px solid var(--line-2); background: var(--bg-2); }
  & .sof-history { margin-top: 12px; }
  & .sof-late { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: flex-end; margin: 8px 0; padding: 8px; border: 1px solid var(--line-2); }
`;
