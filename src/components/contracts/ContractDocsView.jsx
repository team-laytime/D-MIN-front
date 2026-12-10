import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import Stats from "../common/Stats.jsx";
import Panel from "../common/Panel.jsx";
import { Icon, TextArea, Button, Checkbox, Alert } from "@blueprintjs/core";
import { CONTRACT_SERVER, docOf, FORM, removeReg } from "../../hooks/useContract.js";
import { KIND, vesselOf } from "../../utils/contract.js";
import Status from "./Status.jsx";
import St from "../common/St.jsx";
import FailedAlert from "./FailedAlert.jsx";
function ContractDocsView({
  del,
  drag,
  errCount,
  fileRef,
  files,
  onlyErr,
  open,
  paste,
  pasteRef,
  regs,
  retry,
  s,
  setDel,
  setDrag,
  setOnlyErr,
  setText,
  text,
  viewOf,
  views
}) {
  return <Screen tab="docs" title="문서 등록" desc={CONTRACT_SERVER ? '넣은 문서에서 계약 조건을 자동으로 뽑습니다.' : '넣은 문서에서 계약 조건을 자동으로 뽑습니다. 시연판은 미리 만든 추출 결과를 붙입니다.'}>
      <CtPage className={"ct-page"}>
        <Stats items={[{
        label: '등록 문서',
        value: s.regs.length
      }, {
        label: '추출 중',
        value: s.regs.filter(r => r.status === 'extracting').length,
        tone: 'accent'
      }, {
        label: '검토 필수 남은 항목',
        value: views.reduce((n, v) => n + v.left.length, 0),
        // 값은 남은 항목 수, 아래는 그 항목이 있는 계약(선박별 거래) 수
        sub: `계약 ${views.filter(v => v.left.length).length}건`,
        tone: 'amber'
      }, {
        label: '예외',
        value: errCount,
        sub: '다시 올리거나 삭제',
        tone: 'red'
      }]} />
        {s.error && <p className={"c-red tiny"} role="alert">{s.error}</p>}
        <CtReg className={"ct-reg"}>
          <Panel code="UPLOAD" title="파일 올리기" desc="C/P · 매매계약서 · recap 파일 (PDF, 스캔 PDF, docx, eml, txt)" pad>
            <CtDrop className={`ct-drop ${drag ? 'on' : ''}`} onDragOver={e => {
            e.preventDefault();
            setDrag(true);
          }} onDragLeave={() => setDrag(false)} onDrop={e => {
            e.preventDefault();
            files(e.dataTransfer.files);
          }}>
              <CtFile ref={fileRef} type="file" multiple accept=".pdf,.docx,.eml,.txt" className={"ct-file"} onChange={e => {
              files(e.target.files);
              e.target.value = '';
            }} />
              <Icon icon="cloud-upload" size={20} />
              <span>파일을 끌어다 놓거나 눌러서 선택</span>
              <span className={"faint tiny"}>여러 개를 한 번에 올릴 수 있습니다</span>
            </CtDrop>
          </Panel>
          <Panel code="PASTE" title="메일 본문 붙여 넣기" desc="브로커가 메일로 보낸 recap" pad>
            <CtPaste inputRef={pasteRef} className={"ct-paste"} fill rows={5} value={text} onChange={e => setText(e.target.value)} aria-label="메일 본문" placeholder={'메일 제목과 본문을 그대로 붙여 넣습니다.\n예) Fixture recap - SYN BELLATRIX / Demurrage USD 42,100 PDPR ...'} />
            <CtPasteFoot className={"ct-paste-foot"}>
              <span className={"faint tiny"}>첫 줄을 문서명으로 사용합니다</span>
              <Button intent="primary" icon="add" text="붙여 넣은 메일 등록" disabled={!text.trim()} onClick={paste} />
            </CtPasteFoot>
          </Panel>
        </CtReg>
        <Panel code="DOCS" title="등록 문서" desc={`${s.regs.length}건, 최근 등록 순. 추출이 끝난 문서를 누르면 추출값 검토로 갑니다`} actions={<CtCheck className={"ct-check"} checked={onlyErr} disabled={!errCount && !onlyErr} onChange={e => setOnlyErr(e.currentTarget.checked)} label={`예외만 보기 (${errCount})`} />}>
          <CtDocs className={"dt ct-docs"}>
            <thead><tr><th>문서 번호</th><th>종류</th><th>연결된 선박</th><th>파일 형식</th><th>등록</th><th>추출 상태</th><th aria-label="동작" /></tr></thead>
            <tbody>
              {!regs.length && <tr><td colSpan={7} className={"faint"}>{onlyErr ? '예외 문서가 없습니다.' : '등록된 문서가 없습니다.'}</td></tr>}
              {regs.map(r => {
              const doc = r.docId ? docOf(r.docId) : null;
              const view = r.status === 'done' && !r.error ? viewOf(r.docId) : null;
              return <tr key={r.no} className={view ? 'click' : ''} tabIndex={view ? 0 : undefined} onClick={view ? () => open(view) : undefined} onKeyDown={view ? e => e.key === 'Enter' && open(view) : undefined}>
                    <td><div className={"num"}>{r.docId ?? '—'}</div><CtName className={"faint tiny ct-name"}>{r.name}</CtName></td>
                    <td>{r.status === 'extracting' ? <span className={"faint"}>판정 중</span> : r.kind ? KIND[r.kind] : '—'}</td>
                    <td>{doc && vesselOf(doc) ? vesselOf(doc) : <span className={"faint"}>—</span>}</td>
                    <td>{FORM[r.form]}</td>
                    <td><div className={"num"}>{r.at?.slice(5, 16)}</div><div className={"faint tiny"}>{r.by}</div></td>
                    <td><Status r={r} view={view} /></td>
                    <CtDel className={"ct-del"}>
                      {(r.status === 'error' || r.error) && r.error !== 'duplicate' && <Button size="small" variant="minimal" icon="refresh" text="다시 올리기" onClick={e => {
                    e.stopPropagation();
                    retry(r);
                  }} />}
                      {(r.status === 'error' || r.error) && <Button size="small" variant="minimal" icon="trash" text="삭제" aria-label={`${r.docId ?? r.name} 삭제`} onClick={e => {
                    e.stopPropagation();
                    removeReg(r.no);
                  }} />}
                      {/* 검토가 끝나 잠긴 계약의 문서는 지우지 않는다(대표 C/P는 서버도 막음). 지우려면 추출값 검토에서 다시 연다 */}
                      {view?.lock?.locked && <span title="검토가 끝나 잠긴 계약입니다. 지우려면 추출값 검토에서 다시 여세요."><St tone="ok" className={"tiny"}><Icon icon="lock" size={11} /> 잠금</St></span>}
                      {r.status === 'done' && !r.error && !view?.lock?.locked && <Button size="small" variant="minimal" icon="trash" text="삭제" aria-label={`${r.docId ?? r.name} 삭제`} title="등록 삭제" onClick={e => {
                    e.stopPropagation();
                    setDel(r);
                  }} />}
                    </CtDel>
                  </tr>;
            })}
            </tbody>
          </CtDocs>
        </Panel>
      </CtPage>
      <Alert isOpen={!!del} intent="danger" icon="trash" confirmButtonText="삭제" cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel onConfirm={() => {
      removeReg(del.no);
      setDel(null);
    }} onCancel={() => setDel(null)}>
        {del && <p><span className={"num"}>{del.docId}</span>({del.name})의 등록을 삭제합니다. 이 문서에서 나온 값이 추출값 검토에서 빠지고, 이 선박의 검토 기록도 처음으로 돌아갑니다.</p>}
      </Alert>
      <FailedAlert message={s.failed} />
    </Screen>;
}
export default ContractDocsView;
const CtPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  & .chip {
    font-family: var(--sans);
    letter-spacing: 0;
  }
`;
const CtReg = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;

  @media (max-width: 1180px) {
    & {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
const CtDrop = styled.label`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 128px;
  border: 1px dashed var(--line-3);
  color: var(--fg-2);
  text-align: center;
  cursor: pointer;

  &:hover {
    border-color: var(--accent);
    color: var(--fg);
    background: var(--accent-wash);
  }
  &.on {
    border-color: var(--accent);
    color: var(--fg);
    background: var(--accent-wash);
  }
  &:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
`;
const CtFile = styled.input`
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
`;
const CtPaste = styled(TextArea)`
  min-height: 96px;
  resize: vertical;
`;
const CtPasteFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 8px;
`;
const CtCheck = styled(Checkbox)`
  margin: 0;
`;
const CtDocs = styled(DataTable)`
  & td {
    vertical-align: top;
    padding-top: 7px;
    padding-bottom: 7px;
  }
`;
const CtName = styled.div`
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
const CtDel = styled.td`
  width: 36px;
  padding-left: 0;
  padding-right: 4px;

  & {
    white-space: nowrap;
    text-align: right;
  }
`;
