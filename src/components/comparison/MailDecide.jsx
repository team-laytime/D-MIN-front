import Sev from "../precedents/primitives/Sev.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { Button, Checkbox } from "@blueprintjs/core";
import { changeText } from "../../utils/incidents.js";
import { fmt } from "../../utils/time.js";
/**
 * 11-25 조건 변경 요청: 받은 메일 중 반영할 것을 골라 한꺼번에 결정한다. 고른 것은 반영, 나머지는 반영하지 않음으로 모두 해소.
 * 체크한 조합마다 A · B · C를 계산해 저장해 두고, 체크를 바꾸면 그 조합의 후보로 바뀐다. 계획 조건 반영은 확정할 때 한 번.
 */
function MailDecide({
  scen,
  mails,
  decided,
  decision,
  onDecide,
  onUndo,
  onTry,
  sel,
  onToggle,
  isCached,
  shownIds,
  canEdit,
  running
}) {
  // 12-03 체크박스는 계속 켜고 끈다. 체크한 조합을 계산해 둔 적이 있으면 바로 그 후보로 바뀌고, 처음이면 「조건 반영」으로 계산한다.
  //   계획 조건은 확정할 때 체크한 것만 반영한다 — 그 전에는 체크를 풀면 그대로 되돌아간다.
  const ids = mails.map(({
    inc
  }) => inc.id);
  const picked = sel.filter(id => ids.includes(id));
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const showing = picked.length > 0 && same(picked, shownIds);
  const applied = decided.filter(d => d.status === 'applied');
  // 마지막 결정의 요청은 체크를 바꿀 수 있다: 그 결정을 되돌리고(서버) 바꾼 체크를 남긴다. 「되돌리기」는 반영했던 것만 체크한 채로 되돌린다
  const lastIds = decision ? [...decision.applied, ...decision.dismissed] : [];
  const toggleDecided = id => onUndo(decision.applied.includes(id) ? decision.applied.filter(x => x !== id) : [...decision.applied, id]);
  return <Panel code="CHANGE-REQ" title={`조건 변경 요청 ${mails.length + decided.length}건`} pad actions={decision && <Button size="small" icon="undo" disabled={!canEdit || running} onClick={() => onUndo()} title="마지막 결정을 되돌립니다. 반영했던 요청은 체크한 채로 남습니다">되돌리기</Button>}>
      <MdList className={"md-list"}>
        {decided.map(({
        inc,
        status
      }) => <li key={inc.id} className={`md-done ${status === 'applied' ? 'on' : 'off'}`}>
            <Checkbox checked={status === 'applied'} disabled={!canEdit || running || !lastIds.includes(inc.id)} onChange={() => toggleDecided(inc.id)} aria-label={`${inc.title} ${status === 'applied' ? '반영됨' : '반영하지 않음'}`} />
            <span><Sev className={`sev ${status === 'applied' ? 'ok' : 'low'}`}>{status === 'applied' ? '반영됨' : '반영하지 않음'}</Sev> {changeText(scen, inc)}
              <small>{inc.from} · {fmt(inc.at)}</small>
            </span>
          </li>)}
        {mails.map(({
        inc
      }) => <li key={inc.id} className={sel.includes(inc.id) ? 'pick' : ''}>
            <Checkbox checked={sel.includes(inc.id)} disabled={!canEdit || running} onChange={() => onToggle(inc.id)} aria-label={`${inc.title} 반영`} />
            <span><Sev className={"sev mail"}>{inc.kind}</Sev> {changeText(scen, inc)}
              <small>{inc.from} · {fmt(inc.at)}</small>
            </span>
          </li>)}
      </MdList>
      <MdFoot className={"md-foot"}>
        <span className={"small"}>{decided.length ? <>반영됨 <b>{applied.length}</b>건 · </> : null}체크 <b>{picked.length}</b>건</span>
        {!mails.length ? <span className={"small muted"}>모두 정했습니다</span> : !picked.length ? <span className={"small muted"}>체크하면 그 조건으로 계산해 봅니다</span> : showing ? <span className={"small c-green"}>이 조건의 후보를 보는 중</span> : <Button size="small" intent="primary" icon="arrow-right" disabled={!canEdit || running} title="체크한 조건을 넣고 A · B · C를 계산해 봅니다. 계획 조건은 확정할 때 반영합니다" onClick={() => onTry(picked)}>{isCached(picked) ? '저장한 결과 보기' : `조건 반영 (${picked.length}건)`}</Button>}
      </MdFoot>
    </Panel>;
}

/** 12-03 조건 반영 띠: 지금 보는 후보가 어떤 조건을 넣은 것인지 · 기준으로 돌아가기(체크 모두 풀기) */
export default MailDecide;
const MdList = styled.ul`
  & li.md-done {
    opacity: 0.75;
  }
  & {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }
  & li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 4px 6px;
    align-items: start;
    padding: 6px 4px;
    border-bottom: 1px solid var(--line);
    font-size: calc(11.5px * var(--fs));
    line-height: 1.4;
  }
  & li:last-child {
    border-bottom: 0;
  }
  & li .bp6-control {
    margin: 2px 0 0;
  }
  & li.pick {
    background: var(--accent-wash);
  }
  & li.off {
    opacity: 0.6;
  }
  & small {
    display: block;
    margin-top: 1px;
    color: var(--fg-3);
    font-size: calc(10.5px * var(--fs));
  }
`;
const MdFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line-2);
`;
