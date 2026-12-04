import Screen from "../common/Screen.jsx";
import Panel from "../common/Panel.jsx";
import { KIND, GROUPS, fmtValue } from "../../utils/contract.js";
import St from "../common/St.jsx";
import { Checkbox, Button, Callout } from "@blueprintjs/core";
import { docFile, formIds } from "../../hooks/useContract.js";
import { DATE_HINT, checkTitle } from "../../utils/views/ContractTerms.js";
import FormLine from "./FormLine.jsx";
import { Fragment } from "react";
import Val from "./Val.jsx";
import SrcLabel from "./SrcLabel.jsx";
import CheckLabel from "./CheckLabel.jsx";
import StatusCell from "./StatusCell.jsx";
import Detail from "./Detail.jsx";
import DocViewer from "./DocViewer.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function ContractTermsView({
  choose,
  confirm,
  confirmAll,
  cur,
  emptyCount,
  focusNext,
  open,
  openDoc,
  peersOf,
  pickValue,
  role,
  rvOf,
  s,
  save,
  setOpen,
  setShowEmpty,
  setViewer,
  showEmpty,
  view,
  viewer,
  viewerDoc,
  views,
  visible
}) {
  const cx = useCssClassNames([styles]);
  return <Screen tab="terms" title="추출값 검토" desc="선박별로 계약 값을 원본과 대조해 확정합니다. 검토 필수인 이유는 각 행의 표시를 보세요.">
      <div className={cx("ct-grid")}>
        <Panel code="VESSELS" title="선박" desc={`${views.length}척`}>
          <ul className={cx("ct-vessels")}>
            {views.map(v => <li key={v.key}>
                <button type="button" className={cx(`ct-vessel ${v.key === view.key ? 'on' : ''}`)} aria-current={v.key === view.key ? 'true' : undefined} onClick={() => choose(v.key)}>
                  <span className={cx("ct-vessel-main")}>
                    <span className={cx("ct-vessel-name")}>{v.vessel}</span>
                    <span className={cx("faint tiny")}>{v.docs.map(d => KIND[d.kind]).join(' · ')}{v.recapOnly && v.left.length > 0 && <span className={cx("c-amber")}> · C/P 없음</span>}</span>
                  </span>
                  {v.left.length > 0 ? <span className={cx("ct-left num")} aria-label={`검토 필수 ${v.left.length}건`}>{v.left.length}</span> : v.recapOnly ? <St tone="warn" className={cx("tiny")}>C/P 없음</St> : <St tone="ok" className={cx("tiny")}>검토 완료</St>}
                </button>
              </li>)}
          </ul>
        </Panel>

        <Panel code="TERMS" title={view.vessel} actions={<>
            <span role="status" aria-live="polite" className={cx(view.left.length || view.recapOnly ? 'c-amber small' : 'c-green small')}>
              {view.left.length ? `검토 필수 ${view.left.length}건 남음` : view.recapOnly ? '서명된 C/P 없음' : '검토 끝'}
            </span>
            <Checkbox className={cx("ct-check")} checked={showEmpty} onChange={e => setShowEmpty(e.currentTarget.checked)} label={`값 없는 항목 보기 (${emptyCount})`} />
          </>}>
          <div className={cx("ct-docbar")}>
            <span className={cx("faint small")}>원본</span>
            {view.docs.map(d => <Button key={d.doc_id} size="small" variant="outlined" icon="document-open" onClick={() => openDoc(d.doc_id, null, null)} text={<>{KIND[d.kind]} <span className={cx("num")}>{d.doc_id}</span></>} disabled={!docFile(d.doc_id)} />)}
            <span className={cx("faint tiny ct-docbar-note")}>{DATE_HINT}</span>
          </div>
          <ul className={cx("ct-forms")} aria-label="맞춘 양식">
            {view.docs.map(d => <FormLine key={d.doc_id} doc={d} chosen={s.forms[d.doc_id]} ids={formIds()} by={role.name} />)}
          </ul>
          {view.recapOnly && <Callout intent="warning" icon="warning-sign" className={cx("ct-callout")} title="서명된 C/P 없이 recap만 있습니다">
              값은 recap 기준입니다. 서명된 C/P를 넣으면 문서끼리 다시 맞춰 봅니다.
            </Callout>}
          <div className={cx("ct-scroll")}>
          <table className={cx("dt ct-terms")}>
            <thead><tr><th>항목</th><th>적용값</th><th>출처</th><th>추출 · 검토 상태</th></tr></thead>
            {GROUPS.map((g, gi) => {
              const rows = visible.filter(r => r.group === gi);
              if (!rows.length) return null;
              return <tbody key={g}>
                  <tr className={cx("ct-group")}><td colSpan={4}>{g}</td></tr>
                  {rows.map(r => {
                  const rv = rvOf(r.key);
                  const on = open === r.key;
                  const toggle = () => setOpen(on ? null : r.key);
                  const shown = fmtValue(r, rv && 'value' in rv ? rv.value : r.value, cur);
                  return <Fragment key={r.key}>
                        <tr className={cx(`click ${on ? 'on' : ''} ${r.status === 'empty' ? 'ct-empty' : ''}`)} tabIndex={0} aria-expanded={on} onClick={toggle} onKeyDown={e => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggle();
                      }
                    }}>
                          <td>{r.label}{r.edit && <span className={cx("chip ct-calc")}>계산</span>}</td>
                          <td className={cx(rv && 'value' in rv ? 'c-blue' : r.status === 'default' ? 'muted' : '')}><Val text={shown} /></td>
                          <td className={cx("faint small")}>
                            {r.src ? <SrcLabel s={r.src} /> : '—'}{r.srcTag && ` (${r.srcTag})`}
                            {r.check && r.status === 'review' && !rv && <div className={cx("ct-check-at")} title={checkTitle(r.check)}>확인: <CheckLabel c={r.check} /></div>}
                          </td>
                          <td><StatusCell row={r} rv={rv} /></td>
                        </tr>
                        {on && <tr className={cx("ct-detail")}><td colSpan={4}>
                            <Detail key={r.key} row={r} rv={rv} cur={cur} peers={peersOf(r)} autoFocus={focusNext.current} onConfirm={() => confirm(r)} onConfirmAll={() => confirmAll(r)} onPick={src => pickValue(r, src)} onSave={v => save(r, v)} onOpen={(docId, page, hint) => openDoc(docId, page, r.key, hint)} />
                          </td></tr>}
                      </Fragment>;
                })}
                </tbody>;
            })}
          </table>
          </div>
        </Panel>
      </div>
      {viewerDoc && <DocViewer key={`${viewer.docId}-${viewer.page}-${viewer.field}`} doc={viewerDoc} page={viewer.page} field={viewer.field} hint={viewer.hint} rows={view.rows} left={view.left} rvOf={rvOf} cur={cur} onGoto={k => {
      setViewer(null);
      focusNext.current = true;
      setOpen(k);
    }} onClose={() => setViewer(null)} />}
    </Screen>;
}
export default withStyles(ContractTermsView, [styles]);
