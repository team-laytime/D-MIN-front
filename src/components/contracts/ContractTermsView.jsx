import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import Panel from "../common/Panel.jsx";
import { KIND, GROUPS, fmtValue } from "../../utils/contract.js";
import St from "../common/St.jsx";
import { Checkbox, Button, Callout, Icon } from "@blueprintjs/core";
import { docFile, formIds } from "../../hooks/useContract.js";
import { DATE_HINT, checkTitle } from "../../utils/views/ContractTerms.js";
import FormLine from "./FormLine.jsx";
import FailedAlert from "./FailedAlert.jsx";
import { Fragment } from "react";
import Val from "./Val.jsx";
import SrcLabel from "./SrcLabel.jsx";
import CheckLabel from "./CheckLabel.jsx";
import StatusCell from "./StatusCell.jsx";
import Detail from "./Detail.jsx";
import DocViewer from "./DocViewer.jsx";
import ReopenDialog from "./ReopenDialog.jsx";
import { kstText } from "../../api/planning.js";
function ContractTermsView({
  locked,
  reopen,
  setReopen,
  relock,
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
  return <Screen tab="terms" title="추출값 검토" desc="선박별로 계약 값을 원본과 대조해 확정합니다. 검토 필수인 이유는 각 행의 표시를 보세요.">
      <CtGrid className={"ct-grid"}>
        <Panel code="VESSELS" title="선박" desc={`${views.length}척`}>
          <CtVessels className={"ct-vessels"}>
            {views.map(v => <li key={v.key}>
                <CtVessel type="button" className={`ct-vessel ${v.key === view.key ? 'on' : ''}`} aria-current={v.key === view.key ? 'true' : undefined} onClick={() => choose(v.key)}>
                  <CtVesselMain className={"ct-vessel-main"}>
                    <CtVesselName className={"ct-vessel-name"}>{v.vessel}</CtVesselName>
                    <span className={"faint tiny"}>{v.docs.map(d => KIND[d.kind]).join(' · ')}{v.recapOnly && v.left.length > 0 && <span className={"c-amber"}> · C/P 없음</span>}</span>
                  </CtVesselMain>
                  {v.left.length > 0 ? <CtLeft className={"ct-left num"} aria-label={`검토 필수 ${v.left.length}건`}>{v.left.length}</CtLeft> : v.recapOnly ? <St tone="warn" className={"tiny"}>C/P 없음</St> : <St tone="ok" className={"tiny"}>검토 끝</St>}
                </CtVessel>
              </li>)}
          </CtVessels>
        </Panel>

        <Panel code="TERMS" title={view.vessel} actions={<>
            <CtNoWrap role="status" aria-live="polite" className={view.left.length || view.recapOnly ? 'c-amber small' : 'c-green small'}>
              {view.left.length ? `검토 필수 ${view.left.length}건 남음` : view.recapOnly ? '서명된 C/P 없음' : '검토 끝'}
            </CtNoWrap>
            <CtCheck className={"ct-check"} checked={showEmpty} onChange={e => setShowEmpty(e.currentTarget.checked)} label={`값 없는 항목 보기 (${emptyCount})`} />
          </>}>
          {/* 잠금 상태는 머리줄이 아니라 본문 첫 줄에 둔다: 다시 연 사유가 길어도 머리줄이 줄바꿈되지 않게 */}
          {view.lock?.locked && <CtLock className={"ct-lock"}>
              <St tone="ok" className={"tiny"}><Icon icon="lock" size={11} /> 계산 값 잠김</St>
              <span className={"faint tiny"}>검토가 끝나 청구 계산에 쓰는 값입니다</span>
              <Button size="small" variant="outlined" icon="unlock" text="다시 열기" title="검토가 끝난 청구 계산 값을 고치려면 사유를 적고 다시 엽니다" onClick={() => setReopen(true)} />
            </CtLock>}
          {view.lock && !view.lock.locked && view.lock.complete && <CtLock className={"ct-lock open"}>
              <St tone="warn" className={"tiny"}>다시 열림</St>
              <CtLockNote className={"tiny"} title={view.lock.note ?? undefined}>
                <span className={"faint"}>{view.lock.by} · {kstText(view.lock.at)}</span>
                {view.lock.note && <> · 사유: {view.lock.note}</>}
              </CtLockNote>
              <Button size="small" intent="primary" icon="lock" text="다시 잠그기" onClick={relock} />
            </CtLock>}
          {s.error && <p className={"c-red tiny"} role="alert">{s.error}</p>}
          <CtDocbar className={"ct-docbar"}>
            <span className={"faint small"}>원본</span>
            {view.docs.map(d => <Button key={d.doc_id} size="small" variant="outlined" icon="document-open" onClick={() => openDoc(d.doc_id, null, null)} text={<>{KIND[d.kind]} <span className={"num"}>{d.doc_id}</span></>} disabled={!docFile(d.doc_id)} />)}
            {DATE_HINT && <CtDocbarNote className={"faint tiny ct-docbar-note"}>{DATE_HINT}</CtDocbarNote>}
          </CtDocbar>
          <CtForms className={"ct-forms"} aria-label="맞춘 양식">
            {view.docs.map(d => <FormLine key={d.doc_id} doc={d} chosen={s.forms[d.doc_id]} ids={formIds()} by={role.name} />)}
          </CtForms>
          {view.recapOnly && <CtCallout intent="warning" icon="warning-sign" className={"ct-callout"} title="서명된 C/P 없이 recap만 있습니다">
              값은 recap 기준입니다. 서명된 C/P를 넣으면 문서끼리 다시 맞춰 봅니다.
            </CtCallout>}
          <CtScroll className={"ct-scroll"}>
          <CtTerms className={"dt ct-terms"}>
            <thead><tr><th>항목</th><th>적용값</th><th>출처</th><th>추출 · 검토 상태</th></tr></thead>
            {GROUPS.map((g, gi) => {
              const rows = visible.filter(r => r.group === gi);
              if (!rows.length) return null;
              return <tbody key={g}>
                  <CtGroup className={"ct-group"}><td colSpan={4}>{g}</td></CtGroup>
                  {rows.map(r => {
                  const rv = rvOf(r.key);
                  const on = open === r.key;
                  const toggle = () => setOpen(on ? null : r.key);
                  const shown = fmtValue(r, rv && 'value' in rv ? rv.value : r.value, cur);
                  return <Fragment key={r.key}>
                        <CtEmpty className={`click ${on ? 'on' : ''} ${r.status === 'empty' ? 'ct-empty' : ''}`} tabIndex={0} aria-expanded={on} onClick={toggle} onKeyDown={e => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggle();
                      }
                    }}>
                          <td>{r.label}{r.edit && <CtCalc className={"chip ct-calc"}>계산</CtCalc>}{locked(r) && <Icon icon="lock" size={11} className={"faint"} title="검토가 끝나 잠김" style={{ marginLeft: 6 }} />}</td>
                          <td className={rv && 'value' in rv ? 'c-blue' : r.status === 'default' ? 'muted' : ''}><Val text={shown} /></td>
                          <td className={"faint small"}>
                            {r.src ? <SrcLabel s={r.src} /> : '—'}{r.srcTag && ` (${r.srcTag})`}
                            {r.check && r.status === 'review' && !rv && <CtCheckAt className={"ct-check-at"} title={checkTitle(r.check)}>확인: <CheckLabel c={r.check} /></CtCheckAt>}
                          </td>
                          <td><StatusCell row={r} rv={rv} /></td>
                        </CtEmpty>
                        {on && <CtDetail className={"ct-detail"}><td colSpan={4}>
                            <Detail key={r.key} row={r} rv={rv} locked={locked(r)} cur={cur} peers={peersOf(r)} autoFocus={focusNext.current} onConfirm={() => confirm(r)} onConfirmAll={() => confirmAll(r)} onPick={src => pickValue(r, src)} onSave={v => save(r, v)} onOpen={(docId, page, hint) => openDoc(docId, page, r.key, hint)} />
                          </td></CtDetail>}
                      </Fragment>;
                })}
                </tbody>;
            })}
          </CtTerms>
          </CtScroll>
        </Panel>
      </CtGrid>
      {reopen && <ReopenDialog view={view} onClose={() => setReopen(false)} />}
      {viewerDoc && <DocViewer key={`${viewer.docId}-${viewer.page}-${viewer.field}`} doc={viewerDoc} page={viewer.page} field={viewer.field} hint={viewer.hint} rows={view.rows} left={view.left} rvOf={rvOf} cur={cur} onGoto={k => {
      setViewer(null);
      focusNext.current = true;
      setOpen(k);
    }} onClose={() => setViewer(null)} />}
      <FailedAlert message={s.failed} />
    </Screen>;
}
export default ContractTermsView;
const CtCheck = styled(Checkbox)`
  margin: 0;
  white-space: nowrap;
`;
const CtGrid = styled.div`
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 10px;
  align-items: start;

  & .chip {
    font-family: var(--sans);
    letter-spacing: 0;
  }
  @media (max-width: 1180px) {
    & {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
const CtVessels = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;
const CtVessel = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--fg-2);
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-4);
    color: var(--fg);
  }
  &.on {
    background: var(--accent-wash);
    color: var(--fg);
    box-shadow: inset 2px 0 0 var(--accent);
  }
`;
const CtVesselMain = styled.span`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  margin-right: auto;
`;
const CtVesselName = styled.span`
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;
const CtLeft = styled.span`
  min-width: 22px;
  color: var(--amber);
  font-weight: 600;
  text-align: right;
`;
const CtDocbar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
`;
const CtDocbarNote = styled.span`
  margin-left: auto;
`;
const CtForms = styled.ul`
  list-style: none;
  margin: 0;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 4px;

  & li {
    display: grid;
    grid-template-columns: 170px minmax(0, 1fr) 240px;
    align-items: center;
    gap: 10px;
    min-height: 30px;
  }
  & li > .bp6-button {
    justify-self: start;
  }
`;
const CtCallout = styled(Callout)`
  margin: 10px 12px 0;
`;
const CtScroll = styled.div`
  overflow-x: auto;
  container-type: inline-size;

  & > .ct-terms {
    min-width: 760px;
  }
  /* 좁은 창(537px 등): 옆으로 밀려 안 보이던 출처 · 상태를 줄마다 둘째 줄로 내린다(항목 · 적용값 / 출처 · 상태) */
  @container (max-width: 759px) {
    & > .ct-terms {
      min-width: 0;
    }
    & > .ct-terms thead {
      display: none;
    }
    & > .ct-terms tr {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    }
    & > .ct-terms td {
      width: auto;
    }
    & > .ct-terms td[colspan] {
      grid-column: 1 / -1;
    }
  }
`;
const CtTerms = styled(DataTable)`
  & td:nth-child(1) {
    width: 25%;
  }
  & td:nth-child(2) {
    width: 19%;
  }
  & td:nth-child(3) {
    width: 33%;
  }
  & td:nth-child(4) {
    width: 23%;
  }
`;
const CtGroup = styled.tr`
  & td {
    height: 26px;
    background: var(--bg-3);
    color: var(--fg-2);
    font-size: calc(11px * var(--fs));
    font-weight: 600;
    letter-spacing: 0.02em;
  }
`;
const CtEmpty = styled.tr`
  &:where(.ct-empty) td {
    color: var(--fg-3);
  }
`;
const CtCalc = styled(Chip)`
  margin-left: 6px;
  height: 16px;
`;
const CtCheckAt = styled.div`
  margin-top: 2px;
  color: var(--amber);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;
const CtDetail = styled.tr`
  & > td {
    padding: 10px 14px 12px;
    background: var(--bg-1);
  }
`;
const CtLock = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;

  &.open {
    background: color-mix(in srgb, var(--amber) 8%, transparent);
  }
  & .bp6-button {
    flex: none;
    margin-left: auto;
  }
`;
const CtLockNote = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;
const CtNoWrap = styled.span`
  white-space: nowrap;
`;
