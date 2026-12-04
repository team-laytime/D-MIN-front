import Screen from "../common/Screen.jsx";
import Stats from "../common/Stats.jsx";
import Panel from "../common/Panel.jsx";
import { Icon, TextArea, Button, Checkbox, Alert } from "@blueprintjs/core";
import { docOf, FORM, removeReg } from "../../hooks/useContract.js";
import { KIND, vesselOf } from "../../utils/contract.js";
import Status from "./Status.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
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
  const cx = useCssClassNames([styles]);
  return <Screen tab="docs" title="문서 등록" desc="넣은 문서에서 파서가 계약 조건을 뽑습니다. 시연판은 미리 만든 파서 결과를 붙입니다.">
      <div className={cx("ct-page")}>
        <Stats items={[{
        label: '등록 문서',
        value: s.regs.length
      }, {
        label: '추출 중',
        value: s.regs.filter(r => r.status === 'extracting').length,
        tone: 'accent'
      }, {
        label: '검토 필수 남음',
        value: views.reduce((n, v) => n + v.left.length, 0),
        sub: `${views.filter(v => v.left.length).length}척`,
        tone: 'amber'
      }, {
        label: '예외',
        value: errCount,
        sub: '다시 올리거나 삭제',
        tone: 'red'
      }]} />
        <div className={cx("ct-reg")}>
          <Panel code="UPLOAD" title="파일 올리기" desc="C/P · 매매계약서 · recap 파일 (PDF, 스캔 PDF, docx, eml, txt)" pad>
            <label className={cx(`ct-drop ${drag ? 'on' : ''}`)} onDragOver={e => {
            e.preventDefault();
            setDrag(true);
          }} onDragLeave={() => setDrag(false)} onDrop={e => {
            e.preventDefault();
            files(e.dataTransfer.files);
          }}>
              <input ref={fileRef} type="file" multiple accept=".pdf,.docx,.eml,.txt" className={cx("ct-file")} onChange={e => {
              files(e.target.files);
              e.target.value = '';
            }} />
              <Icon icon="cloud-upload" size={20} />
              <span>파일을 끌어다 놓거나 눌러서 선택</span>
              <span className={cx("faint tiny")}>여러 개를 한 번에 올릴 수 있습니다</span>
            </label>
          </Panel>
          <Panel code="PASTE" title="메일 본문 붙여 넣기" desc="브로커가 메일로 보낸 recap" pad>
            <TextArea inputRef={pasteRef} className={cx("ct-paste")} fill rows={5} value={text} onChange={e => setText(e.target.value)} aria-label="메일 본문" placeholder={'메일 제목과 본문을 그대로 붙여 넣습니다.\n예) Fixture recap - SYN BELLATRIX / Demurrage USD 42,100 PDPR ...'} />
            <div className={cx("ct-paste-foot")}>
              <span className={cx("faint tiny")}>첫 줄을 문서명으로 사용합니다</span>
              <Button intent="primary" icon="add" text="붙여 넣은 메일 등록" disabled={!text.trim()} onClick={paste} />
            </div>
          </Panel>
        </div>
        <Panel code="DOCS" title="등록 문서" desc={`${s.regs.length}건, 최근 등록 순. 추출이 끝난 문서를 누르면 추출값 검토로 갑니다`} actions={<Checkbox className={cx("ct-check")} checked={onlyErr} disabled={!errCount && !onlyErr} onChange={e => setOnlyErr(e.currentTarget.checked)} label={`예외만 보기 (${errCount})`} />}>
          <table className={cx("dt ct-docs")}>
            <thead><tr><th>문서 번호</th><th>종류</th><th>연결된 선박</th><th>파일 형식</th><th>등록</th><th>추출 상태</th><th aria-label="동작" /></tr></thead>
            <tbody>
              {!regs.length && <tr><td colSpan={7} className={cx("faint")}>{onlyErr ? '예외 문서가 없습니다.' : '등록된 문서가 없습니다.'}</td></tr>}
              {regs.map(r => {
              const doc = r.docId ? docOf(r.docId) : null;
              const view = r.status === 'done' && !r.error ? viewOf(r.docId) : null;
              return <tr key={r.no} className={cx(view ? 'click' : '')} tabIndex={view ? 0 : undefined} onClick={view ? () => open(view) : undefined} onKeyDown={view ? e => e.key === 'Enter' && open(view) : undefined}>
                    <td><div className={cx("num")}>{r.docId ?? '—'}</div><div className={cx("faint tiny ct-name")}>{r.name}</div></td>
                    <td>{r.status === 'extracting' ? <span className={cx("faint")}>판정 중</span> : r.kind ? KIND[r.kind] : '—'}</td>
                    <td>{doc && vesselOf(doc) ? vesselOf(doc) : <span className={cx("faint")}>—</span>}</td>
                    <td>{FORM[r.form]}</td>
                    <td><div className={cx("num")}>{r.at.slice(5, 16)}</div><div className={cx("faint tiny")}>{r.by}</div></td>
                    <td><Status r={r} view={view} /></td>
                    <td className={cx("ct-del")}>
                      {(r.status === 'error' || r.error) && r.error !== 'duplicate' && <Button size="small" variant="minimal" icon="refresh" text="다시 올리기" onClick={e => {
                    e.stopPropagation();
                    retry(r);
                  }} />}
                      {(r.status === 'error' || r.error) && <Button size="small" variant="minimal" icon="trash" text="삭제" aria-label={`${r.docId ?? r.name} 삭제`} onClick={e => {
                    e.stopPropagation();
                    removeReg(r.no);
                  }} />}
                      {r.status === 'done' && !r.error && <Button size="small" variant="minimal" icon="trash" text="삭제" aria-label={`${r.docId ?? r.name} 삭제`} title="등록 삭제" onClick={e => {
                    e.stopPropagation();
                    setDel(r);
                  }} />}
                    </td>
                  </tr>;
            })}
            </tbody>
          </table>
        </Panel>
      </div>
      <Alert isOpen={!!del} intent="danger" icon="trash" confirmButtonText="삭제" cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel onConfirm={() => {
      removeReg(del.no);
      setDel(null);
    }} onCancel={() => setDel(null)}>
        {del && <p><span className={cx("num")}>{del.docId}</span>({del.name})의 등록을 삭제합니다. 이 문서에서 나온 값이 추출값 검토에서 빠지고, 이 선박의 검토 기록도 처음으로 돌아갑니다.</p>}
      </Alert>
    </Screen>;
}
export default withStyles(ContractDocsView, [styles]);
