import styled from "@emotion/styled";
import { useEffect, useState } from "react";
import { Dialog, Button } from "@blueprintjs/core";
import DataTable from "../common/DataTable.jsx";
import { getSof, addSofEntry } from "../../api/sof.js";
import { SOF_EVENTS, SOF_STOPS, callOf, isoToInput, inputToIso, nowInput, replacedRows } from "../../utils/sof.js";
import { fmt, toMin } from "../../utils/time.js";

const at = iso => iso ? fmt(toMin(iso)) : '-';
const who = r => r.recordedBy?.name ?? `#${r.recordedBy?.id}`;

/**
 * 우리 SOF 입력(부두 하역팀, 담당 부두 배만). 작업이 끝난 뒤 일지를 보고 한 번에 넣어도 된다.
 * 계획 시각은 흐린 예시일 뿐 값으로 넣지 않고, 자동 제안(시연 데이터의 실제 기록)은 「확인」을 눌러야 기록이 된다. 고치거나 지우면 사유와 함께 새 줄이 남는다.
 */
function SofDialog({ placement, onClose }) {
  const call = callOf(placement?.vid);
  const [sof, setSof] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState(null);
  const [stop, setStop] = useState({ code: 'STOP_WEATHER', from: '', to: '', reason: '' });
  useEffect(() => {
    if (!call) return;
    setSof(null);
    setError(null);
    getSof(call).then(setSof, e => setError(e.message));
  }, [placement?.vid]);
  const send = async body => {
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
    if (!iso) return setError('시각을 넣어 주세요.');
    if (await send({ type: 'EVENT', code, startedAt: iso, source })) setDrafts(d => ({ ...d, [code]: '' }));
  };
  const saveEdit = async () => {
    const r = editing.row;
    if (!editing.reason.trim()) return setError('고치거나 지우는 사유를 적어 주세요.');
    const body = editing.remove
      ? { supersedesId: r.id, removed: true, changeReason: editing.reason }
      : { type: r.type, code: r.code, startedAt: inputToIso(editing.from), endedAt: inputToIso(editing.to), reason: r.type === 'STOP' ? editing.stopReason : null, supersedesId: r.id, changeReason: editing.reason };
    if (await send(body)) setEditing(null);
  };
  const addStop = async () => {
    if (!stop.from || !stop.reason.trim()) return setError('중단 시작과 사유를 넣어 주세요.');
    if (await send({ type: 'STOP', code: stop.code, startedAt: inputToIso(stop.from), endedAt: inputToIso(stop.to), reason: stop.reason })) setStop(s => ({ ...s, from: '', to: '', reason: '' }));
  };
  const edit = (row, remove = false) => setEditing({ row, remove, from: isoToInput(row.startedAt), to: isoToInput(row.endedAt), stopReason: row.reason ?? '', reason: '' });
  const rowActions = row => <>
      <Button small minimal text="고치기" disabled={busy} onClick={() => edit(row)} />
      <Button small minimal intent="danger" text="지우기" disabled={busy} onClick={() => edit(row, true)} />
    </>;
  const old = sof ? replacedRows(sof) : [];
  return <SofDialogBox isOpen={Boolean(placement)} onClose={onClose} title={`SOF 기록: ${placement?.name ?? ''}`} style={{ width: 760 }}>
      <div className="bp6-dialog-body">
        {!call && <p className="small c-red">이 배는 입항 건 키(호출부호 · 입항연도 · 입항횟수)를 알 수 없어 기록할 수 없습니다.</p>}
        {error && <p className="small c-red" role="alert">{error}</p>}
        {call && !sof && !error && <p className="small muted">불러오는 중…</p>}
        {sof && <>
          <p className="small muted">{sof.berthLabel}, 작업이 끝난 뒤 일지를 보고 한 번에 넣어도 됩니다. 흐린 글자는 확정 계획 시각(예시)이고 기록이 아닙니다.</p>
          <DataTable className="dt">
            <thead><tr><th>사건</th><th>기록</th><th className="r">넣기 · 고치기</th></tr></thead>
            <tbody>{sof.eventCodes.map(code => {
              const rows = sof.entries.filter(r => r.type === 'EVENT' && r.code === code);
              const proposal = sof.proposals.find(p => p.code === code);
              return <tr key={code}>
                  <td className="strong">{SOF_EVENTS[code] ?? code}</td>
                  <td>{rows.length ? rows.map(r => <div key={r.id} className="num">{at(r.startedAt)} <span className="small muted">{r.source === 'DATASET' ? '자동 제안 확인' : '직접 입력'}, {who(r)}</span></div>)
                    : proposal ? <span className="small">제안 <b className="num">{at(proposal.at)}</b> <span className="muted">(실제 접안 기록)</span></span>
                    : <span className="small faint">{sof.expected[code] ? `계획 ${at(sof.expected[code])}` : '없음'}</span>}</td>
                  <td className="r">
                    {rows.map(r => <span key={r.id}>{rowActions(r)}</span>)}
                    {!rows.length && proposal && <Button small intent="primary" text="확인" disabled={busy} onClick={() => addEvent(code, proposal.at, 'DATASET')} />}
                    {!rows.length && <span className="sof-new">
                      <input className="bp6-input num" type="datetime-local" aria-label={`${SOF_EVENTS[code]} 시각`} value={drafts[code] ?? ''} onChange={e => setDrafts(d => ({ ...d, [code]: e.target.value }))} />
                      <Button small minimal text="지금" onClick={() => setDrafts(d => ({ ...d, [code]: nowInput() }))} />
                      <Button small text="넣기" disabled={busy || !drafts[code]} onClick={() => addEvent(code, inputToIso(drafts[code]), 'MANUAL')} />
                    </span>}
                  </td>
                </tr>;
            })}</tbody>
          </DataTable>

          <h4 className="sof-h">중단 · 대기</h4>
          {sof.entries.filter(r => r.type === 'STOP').map(r => <div key={r.id} className="sof-stop small">
              <b>{SOF_STOPS[r.code] ?? r.code}</b> <span className="num">{at(r.startedAt)} ~ {r.endedAt ? at(r.endedAt) : '진행 중'}</span> {r.reason} <span className="muted">{who(r)}</span> {rowActions(r)}
            </div>)}
          <div className="sof-new sof-stop-form">
            <select className="bp6-input" aria-label="중단 종류" value={stop.code} onChange={e => setStop(s => ({ ...s, code: e.target.value }))}>
              {sof.stopKinds.map(k => <option key={k} value={k}>{SOF_STOPS[k] ?? k}</option>)}
            </select>
            <input className="bp6-input num" type="datetime-local" aria-label="중단 시작" value={stop.from} onChange={e => setStop(s => ({ ...s, from: e.target.value }))} />
            <input className="bp6-input num" type="datetime-local" aria-label="중단 끝(진행 중이면 비움)" value={stop.to} onChange={e => setStop(s => ({ ...s, to: e.target.value }))} />
            <input className="bp6-input" placeholder="사유(예: 강풍 15m/s)" aria-label="중단 사유" value={stop.reason} onChange={e => setStop(s => ({ ...s, reason: e.target.value }))} />
            <Button small text="중단 넣기" disabled={busy} onClick={addStop} />
          </div>

          {editing && <div className="sof-edit small" role="group" aria-label="고치기">
              <b>{editing.remove ? '지우기' : '고치기'}: {SOF_EVENTS[editing.row.code] ?? SOF_STOPS[editing.row.code]}</b>
              {!editing.remove && <>
                <input className="bp6-input num" type="datetime-local" aria-label="고친 시각" value={editing.from} onChange={e => setEditing(x => ({ ...x, from: e.target.value }))} />
                {editing.row.type === 'STOP' && <>
                  <input className="bp6-input num" type="datetime-local" aria-label="고친 끝" value={editing.to} onChange={e => setEditing(x => ({ ...x, to: e.target.value }))} />
                  <input className="bp6-input" aria-label="중단 사유" value={editing.stopReason} onChange={e => setEditing(x => ({ ...x, stopReason: e.target.value }))} />
                </>}
              </>}
              <input className="bp6-input" placeholder="고치는 사유(예: 일지 다시 확인)" aria-label="고치는 사유" value={editing.reason} onChange={e => setEditing(x => ({ ...x, reason: e.target.value }))} />
              <Button small intent="primary" text="저장" disabled={busy} onClick={saveEdit} />
              <Button small minimal text="취소" onClick={() => setEditing(null)} />
            </div>}

          {old.length > 0 && <details className="small">
              <summary>고치거나 지운 기록 {old.length}건</summary>
              {old.map(r => <div key={r.id} className="muted">#{r.id} {SOF_EVENTS[r.code] ?? SOF_STOPS[r.code]} {at(r.startedAt)}{r.endedAt ? ` ~ ${at(r.endedAt)}` : ''} {r.removed ? `지움: ${r.changeReason}` : r.changeReason ? `고침: ${r.changeReason}` : ''} ({who(r)}, 넣은 시각 {at(r.capturedAt)})</div>)}
            </details>}
        </>}
      </div>
    </SofDialogBox>;
}
export default SofDialog;
const SofDialogBox = styled(Dialog)`
  & .sof-new { display: inline-flex; gap: 4px; align-items: center; }
  & .sof-new input[type='datetime-local'] { width: 190px; }
  & .sof-h { margin: 14px 0 6px; font-size: calc(13px * var(--fs)); }
  & .sof-stop { margin: 4px 0; }
  & .sof-stop-form, & .sof-edit { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 8px; }
  & .sof-edit { padding: 8px; border: 1px solid var(--line-2); background: var(--bg-2); }
`;
