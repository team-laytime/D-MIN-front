import MailFiles from "../reports/primitives/MailFiles.jsx";
import MailHead from "../reports/primitives/MailHead.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import { Icon, Button, HTMLSelect, Alert } from "@blueprintjs/core";
import { DEPTS, TEMPLATES, TAGS, ONCE_TAGS } from "../../utils/mailGroups.js";
import TagEditor from "./TagEditor.jsx";
import AttachmentButtons from "./AttachmentButtons.jsx";
import MailBody from "./MailBody.jsx";
import AttachmentDialog from "./AttachmentDialog.jsx";
function MailView({
  asking,
  resend,
  bodyApi,
  bodyTags,
  chooseTpl,
  confirmSend,
  copied,
  copy,
  done,
  draft,
  drafts,
  editorKey,
  go,
  group,
  groups,
  isScheduler,
  justSent,
  locked,
  open,
  out,
  resetDraft,
  sent,
  sentCount,
  sentOf,
  setAsking,
  setDone,
  setDraft,
  setGroupId,
  setOpen,
  setViewing,
  shown,
  usedTags,
  viewing
}) {
  return <Screen tab="mail" title="확정 통보 메일" step={3} bodyClass="rpt-page ml-page" bodyAs={ReportPageMailPage}>
      {locked && <MailLockbar className={"ml-lockbar"} role="status">
          <Icon icon="lock" size={14} />
          <div>
            <b>아직 확정한 접안 계획이 없습니다</b>
          </div>
          <Button size="small" intent="primary" icon="comparison" onClick={() => go('compare')}>후보 비교·확정으로</Button>
        </MailLockbar>}
      <MailGrid3 className={"ml-grid3"}>
        {/* 받는 곳: 왼쪽 목록, 부서 종류마다 접고 펴는 드롭다운 */}
        <MailCardMailSide className={"ml-card ml-side"}>
          <MailCardHead className={"ml-card-head"}>
            <h3>받는 곳</h3>
          </MailCardHead>
          <MailSideBody className={"ml-side-body"}>
            {DEPTS.map(d => {
            const list = groups.filter(g => g.dept === d.id);
            if (!list.length) return null;
            const isOpen = Boolean(open[d.id]);
            return <MailDd key={d.id} className={`ml-dd ${isOpen ? 'open' : ''}`}>
                  <MailDdHead type="button" className={"ml-dd-head"} aria-expanded={isOpen} onClick={() => setOpen(o => ({
                ...o,
                [d.id]: !isOpen
              }))}>
                    <Icon icon={isOpen ? 'chevron-down' : 'chevron-right'} size={14} />
                    <b>{d.label}</b>
                  </MailDdHead>
                  {isOpen && <MailDdList className={"ml-dd-list"}>
                      {list.map(g => <li key={g.id}>
                          <button type="button" className={g.id === group.id ? 'on' : ''} onClick={() => setGroupId(g.id)}>
                            <MailDdName className={"ml-dd-name"}>{g.side ?? g.name}</MailDdName>
                          </button>
                        </li>)}
                    </MailDdList>}
                </MailDd>;
          })}
          </MailSideBody>
          <MailSideFoot className={"ml-side-foot"}>
            <Button fill icon={locked ? 'lock' : 'send-to'} disabled={locked || !isScheduler} onClick={() => {
              // 12-05 이 기준 시각에 다 보냈으면 전체를 다시 보낸다(보내기 전 「이미 보낸 이력」 확인 창)
              const unsent = groups.filter(g => !sentOf(g));
              setAsking(unsent.length ? unsent : groups);
            }}>{justSent === 'all' ? '모두 보냈습니다' : sentCount === groups.length ? '다시 모두 보내기' : '안 보낸 곳 모두 보내기'}</Button>
          </MailSideFoot>
        </MailCardMailSide>

        {/* 템플릿 */}
        <MailCard className={"ml-card"}>
          <MailCardHead className={"ml-card-head"}>
            <h3>템플릿</h3>
            <HTMLSelect value={draft.tpl} disabled={!isScheduler} onChange={e => chooseTpl(e.target.value)} options={Object.entries(TEMPLATES).map(([value, t]) => ({
            value,
            label: t.label
          }))} aria-label="템플릿 불러오기" />
            {drafts[group.id] && <Button variant="minimal" icon="reset" onClick={resetDraft}>기본으로</Button>}
          </MailCardHead>
          <MailCardBody className={"ml-card-body"}>
            <MailField className={"ml-field"}>
              <MailLabelSpan className={"ml-label"}>제목</MailLabelSpan>
              <TagEditor single value={draft.subject} resetKey={editorKey} disabled={!isScheduler} onChange={v => setDraft({
              subject: v
            })} label="메일 제목" />
            </MailField>
            <MailTags className={"ml-tags"}>
              <MailLabelSpan className={"ml-label"}>넣을 내용</MailLabelSpan>
              {TAGS.map(([t, hint]) => {
              const once = ONCE_TAGS.has(t) && bodyTags.has(t); // 그림 · 표 · 긴 글은 본문에 이미 있으면 다시 못 넣음
              return <button type="button" key={t} title={once ? `${hint} · 본문에 이미 있어 한 번만 넣을 수 있습니다` : hint} className={usedTags.has(t) ? 'used' : ''} disabled={!isScheduler || once} onMouseDown={e => e.preventDefault()} onClick={() => bodyApi.current?.insert(t)}>{t}</button>;
            })}
            </MailTags>
            <TagEditor value={draft.body} resetKey={editorKey} disabled={!isScheduler} onChange={v => setDraft({
            body: v
          })} apiRef={bodyApi} label="메일 본문" />
          </MailCardBody>
        </MailCard>

        {/* 미리보기: 실제 메일처럼 흰 종이 */}
        <MailCard className={"ml-card"} data-tour="mail-compose">
          <MailCardHead className={"ml-card-head"}>
            <h3>미리보기</h3>
            <MailCardActions className={"ml-card-actions"}>
              <Button icon={copied ? 'tick' : 'duplicate'} disabled={locked} onClick={copy}>{copied ? '복사됨' : '복사'}</Button>
              <Button intent="primary" icon={locked ? 'lock' : justSent === group.id ? 'tick' : 'send-message'} disabled={locked || !isScheduler} title={locked ? '후보를 확정한 뒤에 보낼 수 있습니다' : undefined} onClick={() => setAsking([group])}>{justSent === group.id ? '보냈습니다' : sent ? '다시 보내기' : '보내기'}</Button>
            </MailCardActions>
          </MailCardHead>
          <MailCardBodyMailPaperWrap className={"ml-card-body ml-paper-wrap"}>
            {!out ? <MailPaperMailPaperLocked className={"ml-paper ml-paper-locked"}>
                <MailLocked className={"ml-locked"}><Icon icon="lock" size={20} /><b>후보를 확정하면 미리보기가 나옵니다</b></MailLocked>
              </MailPaperMailPaperLocked> : <MailPaperArticle className={`ml-paper ${locked ? 'is-sample' : ''}`}>
              {locked && <MailSampleNote className={"ml-sample-note"}>미리보기용 예시 · 확정하면 확정한 일정으로 바뀝니다</MailSampleNote>}
              {/* 12-05 날짜나 시간을 바꿔도 새로 확정하지 않았으면 마지막 확정안으로 보낸다. 무엇을 기준으로 보내는지 밝힌다 */}
              {!locked && shown && <MailBasisNote className={"ml-basis-note"}>이 메일은 {shown.at} 확정한 접안 계획 v{shown.no}({[shown.scenName, shown.label].filter(Boolean).join(', ')}) 기준입니다</MailBasisNote>}
              <MailHead className={"ml-head"}>
                <dt>받는 사람</dt><dd>{group.name} &lt;{group.to}&gt;</dd>
                <dt>제목</dt><dd className={"strong"}>{out.subject}</dd>
                {out.attachments.length > 0 && <>
                  <dt>첨부</dt>
                  <MailFiles className={"ml-files"}>
                    <AttachmentButtons files={out.attachments} onOpen={setViewing} />
                  </MailFiles>
                </>}
              </MailHead>
              <MailBody text={out.body} plan={shown} />
            </MailPaperArticle>}
          </MailCardBodyMailPaperWrap>
        </MailCard>
      </MailGrid3>

      <AttachmentDialog file={viewing} plan={shown} onClose={() => setViewing(null)} />
      <MailConfirm isOpen={!!asking} icon={resend ? 'warning-sign' : 'send-message'} intent={resend ? 'warning' : 'primary'} className={"ml-confirm"} confirmButtonText={resend ? '그래도 보내기' : '예'} cancelButtonText={resend ? '취소' : '아니오'} onConfirm={confirmSend} onCancel={() => setAsking(null)} canEscapeKeyCancel>
        {asking && resend && <p><b>{asking.length === 1 ? '이미 보낸 이력이 있습니다.' : '이미 전체 이메일을 보낸 이력이 있습니다.'}</b> 정말 다시 보내겠습니까?</p>}
        {asking && (asking.length === 1 ? <p><b>{asking[0].name}</b>님께 진짜 보내시겠습니까?</p> : <><p>아래 {asking.length}곳 담당자님들께 진짜 보내시겠습니까?</p><MailConfirmList className={"ml-confirm-list"}>{asking.map(g => <li key={g.id}>{g.name}</li>)}</MailConfirmList></>)}
      </MailConfirm>
      <MailConfirmMailDone isOpen={!!done} icon="tick-circle" intent="success" className={"ml-confirm ml-done"} confirmButtonText="확인" onConfirm={() => setDone(null)} onClose={() => setDone(null)} canEscapeKeyCancel canOutsideClickCancel>
        {done && (done.length === 1 ? <p>전송을 완료했습니다.<br /><b>{done[0].name}</b></p> : <><p>전송을 완료했습니다. ({done.length}곳)</p><MailConfirmList className={"ml-confirm-list"}>{done.map(g => <li key={g.id}>{g.name}</li>)}</MailConfirmList></>)}
      </MailConfirmMailDone>
    </Screen>;
}
export default MailView;
const MailConfirm = styled(Alert)`
  & .bp6-alert-body .bp6-icon {
    color: var(--accent);
  }
  & p {
    margin: 0;
    word-break: keep-all;
    font-size: calc(15px * var(--fs));
    line-height: 1.6;
  }
`;
const MailConfirmMailDone = styled(Alert)`
  & .bp6-alert-body .bp6-icon {
    color: var(--accent);
  }
  & p {
    margin: 0;
    word-break: keep-all;
    font-size: calc(15px * var(--fs));
    line-height: 1.6;
  }
  & .bp6-alert-body .bp6-icon {
    color: var(--green);
  }
`;
const ReportPageMailPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  & > * {
    flex-shrink: 0;
  }
  & {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .screen-body& {
    overflow: hidden;
  }
  & > .ml-grid3 {
    flex: 1 1 auto;
    min-height: 0;
    align-items: stretch;
  }
  @media (max-width: 1400px) {
    .screen-body& {
      overflow: auto;
    }
  }
  @media (max-width: 1400px) {
    & > .ml-grid3 {
      flex: none;
      align-items: start;
    }
  }
`;
const MailLockbar = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  padding: 10px 14px;
  border: 1px solid var(--line-2);
  border-left: 3px solid var(--accent);
  background: var(--bg-2);

  & > .bp6-icon {
    color: var(--accent);
  }
  & > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font-size: calc(12.5px * var(--fs));
  }
  & > div span {
    color: var(--fg-2);
    font-size: calc(12px * var(--fs));
  }
  & > .bp6-button {
    margin-left: auto;
    flex: none;
  }
`;
const MailGrid3 = styled.div`
  display: grid;
  grid-template-columns: 270px minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 12px;
  align-items: start;

  @media (max-width: 1400px) {
    & {
      grid-template-columns: 240px minmax(0, 1fr);
    }
  }
  @media (max-width: 1400px) {
    & > .ml-card:last-child {
      grid-column: 1 / -1;
    }
  }
  & > .ml-card {
    min-height: 0;
    max-height: 100%;
    overflow: hidden;
  }
  & .ml-card-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  & .tge:not(.single) {
    min-height: 360px;
  }
  @media (max-width: 1400px) {
    & > .ml-card {
      max-height: none;
    }
  }
  @media (max-width: 1400px) {
    & > .ml-card {
      overflow: visible;
    }
  }
  @media (max-width: 1400px) {
    & .ml-card-body {
      overflow: visible;
    }
  }
`;
const MailCardMailSide = styled.aside`
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--line-2);
  background: var(--bg-2);

  & .ml-label {
    margin: 0;
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    color: var(--fg-2);
  }
  & .ml-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  & .ml-tags .ml-label {
    margin-right: 4px;
  }
  & .ml-tags button {
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--line-2);
    border-radius: 14px;
    background: var(--bg-1);
    color: var(--fg);
    font: 500 calc(12.5px * var(--fs)) var(--sans);
    cursor: pointer;
  }
  & .ml-tags button:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  & .ml-tags button.used {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--accent-wash);
  }
  & .ml-tags button:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
  & .ml-tags button:disabled:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  & {
    position: sticky;
    top: 0;
  }
  & {
    position: static;
  }
`;
const MailCardHead = styled.header`
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--line-2);

  & h3 {
    margin: 0 4px 0 0;
    font-size: calc(15px * var(--fs));
    font-weight: 700;
    color: var(--fg);
  }
  & .bp6-html-select select {
    height: 32px;
    font-size: calc(13px * var(--fs));
  }
`;
const MailSideBody = styled.div`
  display: flex;
  flex-direction: column;

  & {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  @media (max-width: 1400px) {
    & {
      max-height: 60vh;
    }
  }
`;
const MailDd = styled.section`
  & + .ml-dd {
    border-top: 1px solid var(--line);
  }
`;
const MailDdHead = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 14px;
  border: 0;
  background: none;
  color: var(--fg);
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-3);
  }
  & .bp6-icon {
    color: var(--fg-3);
  }
  & b {
    font-size: calc(13.5px * var(--fs));
    font-weight: 700;
  }
  & > span:last-child {
    margin-left: auto;
    color: var(--fg-3);
    font-size: calc(12px * var(--fs));
    font-variant-numeric: tabular-nums;
  }
  & {
    justify-content: flex-start;
  }
`;
const MailDdList = styled.ul`
  margin: 0;
  padding: 0 0 6px;
  list-style: none;

  & button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 14px 0 36px;
    border: 0;
    background: none;
    color: var(--fg);
    text-align: left;
    cursor: pointer;
  }
  & button:hover {
    background: var(--bg-3);
  }
  & button.on {
    background: var(--accent-wash);
  }
  & button.on .ml-dd-name {
    color: var(--accent);
    font-weight: 700;
  }
  & button {
    justify-content: flex-start;
  }
`;
const MailDdName = styled.span`
  flex: 1;
  min-width: 0;
  font-size: calc(13px * var(--fs));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  & small {
    margin-left: 6px;
    color: var(--fg-3);
    font-size: calc(11.5px * var(--fs));
    font-weight: 500;
  }
`;
const MailSideFoot = styled.footer`
  padding: 12px 14px;
  border-top: 1px solid var(--line-2);

  & .bp6-button {
    height: 36px;
    font-size: calc(13px * var(--fs));
    font-weight: 600;
  }
`;
const MailCard = styled.section`
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--line-2);
  background: var(--bg-2);

  & .ml-label {
    margin: 0;
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    color: var(--fg-2);
  }
  & .ml-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  & .ml-tags .ml-label {
    margin-right: 4px;
  }
  & .ml-tags button {
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--line-2);
    border-radius: 14px;
    background: var(--bg-1);
    color: var(--fg);
    font: 500 calc(12.5px * var(--fs)) var(--sans);
    cursor: pointer;
  }
  & .ml-tags button:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  & .ml-tags button.used {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--accent-wash);
  }
  & .ml-tags button:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
  & .ml-tags button:disabled:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
`;
const MailCardBody = styled.div`
  padding: 14px 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
`;
const MailField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;
const MailLabelSpan = styled.span`
  display: block;
  margin-bottom: 4px;
  font-size: calc(11.5px * var(--fs));
  color: var(--fg-2);
`;
const MailTags = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 10px 0 6px;

  & button {
    height: 22px;
    padding: 0 6px;
    border: 1px solid var(--accent);
    background: var(--accent-wash);
    color: var(--accent);
    font: calc(11px * var(--fs)) var(--mono);
    cursor: pointer;
  }
  & button.used {
    background: var(--accent);
    color: #fff;
  }
`;
const MailCardActions = styled.div`
  margin-left: auto;
  display: flex;
  gap: 6px;

  & .bp6-button {
    height: 34px;
    font-size: calc(13px * var(--fs));
    font-weight: 600;
  }
`;
const MailCardBodyMailPaperWrap = styled.div`
  padding: 14px 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;

  & {
    padding: 16px;
    background: var(--bg-1);
  }
`;
const MailPaperMailPaperLocked = styled.div`
  --p-fg: #1b2129;
  --p-fg2: #4a5768;
  --p-fg3: #7b8796;
  --p-line: #e2e7ec;
  --p-line2: #cdd5dd;
  --p-head: #f5f7f9;
  --p-accent: #c2410c;
  padding: 22px 26px 28px;
  background: #fff;
  color: var(--p-fg);
  border: 1px solid #d9dee4;
  border-radius: 4px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);

  & .ml-head {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: 6px 10px;
    margin: 0 0 16px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--p-line);
    font-size: calc(13px * var(--fs));
  }
  & .ml-head dt {
    color: var(--p-fg3);
  }
  & .ml-head dd {
    margin: 0;
    color: var(--p-fg);
  }
  & .ml-head dd.strong {
    font-weight: 700;
    font-size: calc(14.5px * var(--fs));
  }
  & .ml-file {
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--p-line2);
    border-radius: 3px;
    background: var(--p-head);
    color: var(--p-fg);
  }
  & .ml-file:hover {
    border-color: var(--p-accent);
    color: var(--p-accent);
  }
  & .ml-preview {
    color: var(--p-fg);
    font: calc(13.5px * var(--fs))/1.75 var(--sans);
  }
  & .mlb {
    gap: 14px;
  }
  & .mlb-table {
    font-size: calc(12.5px * var(--fs));
  }
  & .mlb-table th {
    padding: 6px 9px;
    border: 1px solid var(--p-line2);
    color: var(--p-fg);
  }
  & .mlb-table td {
    padding: 6px 9px;
    border: 1px solid var(--p-line2);
    color: var(--p-fg);
  }
  & .mlb-table th {
    background: var(--p-head);
    color: var(--p-fg2);
    font-weight: 600;
  }
  & .mlb-table .r {
    text-align: right;
  }
  & .mlb-table .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  & .mlb-table.mini td {
    padding: 3px 7px;
    font-size: calc(12px * var(--fs));
  }
  & .mlb-tag {
    margin-left: 6px;
    padding: 0 5px;
    border: 1px solid #b45309;
    border-radius: 2px;
    color: #b45309;
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
  }
  & .mlb-empty {
    color: var(--p-fg3);
  }
  & .mlb-gantt {
    border: 1px solid var(--p-line2);
    background: #fff;
  }
  & .mlb-g-night {
    fill: #1b2129;
    opacity: 0.045;
  }
  & .mlb-g-grid {
    stroke: var(--p-line);
  }
  & .mlb-g-grid.day {
    stroke: var(--p-line2);
  }
  & .mlb-g-row {
    stroke: var(--p-line);
    stroke-width: 1;
  }
  & .mlb-g-tick {
    font: calc(10.5px * var(--fs)) var(--sans);
    fill: var(--p-fg3);
  }
  & .mlb-g-tick.day {
    fill: var(--p-fg);
    font-weight: 600;
  }
  & .mlb-g-label {
    font: 600 calc(11.5px * var(--fs)) var(--sans);
    fill: var(--p-fg);
  }
  & .mlb-g-bar {
    fill: #475569;
    opacity: 1;
  }
  & .mlb-g-bar.dem {
    fill: #b91c1c;
  }
  & .mlb-g-bar-t {
    font: 600 calc(10.5px * var(--fs)) var(--sans);
    fill: #fff;
  }
  & .mlb-table td {
    white-space: nowrap;
  }
  & .mlb-table th {
    white-space: nowrap;
  }
  & .mlb {
    overflow-x: auto;
  }
  & .mlb-more {
    color: var(--p-fg2);
    text-align: center;
  }
  & .mlb-why {
    color: #b45309;
    font-weight: 600;
    white-space: normal !important;
  }
  & .mlb-ship b {
    display: block;
  }
  & .mlb-ship span {
    color: var(--p-fg2);
    font-size: calc(11.5px * var(--fs));
  }
  & .mlb-why {
    min-width: 0;
    width: 40%;
  }
  & .mlb-table td.mlb-ship {
    white-space: normal;
    min-width: 96px;
  }
  & .mlb-table th {
    padding-left: 7px;
    padding-right: 7px;
  }
  & .mlb-table td {
    padding-left: 7px;
    padding-right: 7px;
  }
  & .mlb-table td.mlb-why {
    min-width: 96px;
    width: auto;
    word-break: keep-all;
  }
  & .mlb-table td.mlb-ship {
    min-width: 84px;
  }
  & .mlb-risk td.num {
    white-space: normal;
    min-width: 52px;
  }
  & .mlb-t-band {
    fill: rgba(15, 127, 80, 0.07);
  }
  & .mlb-t-limit {
    stroke: #c2410c;
    stroke-width: 1.6;
    stroke-dasharray: 6 4;
  }
  & .mlb-t-limit-t {
    font: 700 calc(11px * var(--fs)) var(--sans);
    fill: #c2410c;
  }
  & .mlb-t-limit-s {
    font: calc(10px * var(--fs)) var(--sans);
    fill: #7b8796;
  }
  & .mlb-t-line {
    stroke-width: 2;
  }
  & .mlb-t-pt {
    stroke: #fff;
    stroke-width: 1.5;
  }
  & .mlb-t-pt.max {
    fill: #1f5fc4;
  }
  & .mlb-t-pt.min {
    fill: #1f5fc4;
  }
  & .mlb-t-pt-t {
    font: 700 calc(10.5px * var(--fs)) var(--sans);
    fill: #1b2129;
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 3px;
  }
  & .mlb-t-pt-s {
    font-weight: 400;
    fill: #4a5768;
  }
  & {
    display: flex;
    flex-direction: column;
  }
`;
const MailLocked = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 320px;
  padding: 24px;
  text-align: center;
  color: #5f6b7c;

  & b {
    color: #1c2127;
    font-size: calc(14px * var(--fs));
  }
  & p {
    margin: 0;
    max-width: 300px;
    font-size: calc(12.5px * var(--fs));
    line-height: 1.6;
    word-break: keep-all;
  }
`;
const MailPaperArticle = styled.article`
  --p-fg: #1b2129;
  --p-fg2: #4a5768;
  --p-fg3: #7b8796;
  --p-line: #e2e7ec;
  --p-line2: #cdd5dd;
  --p-head: #f5f7f9;
  --p-accent: #c2410c;
  padding: 22px 26px 28px;
  background: #fff;
  color: var(--p-fg);
  border: 1px solid #d9dee4;
  border-radius: 4px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);

  & .ml-head {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: 6px 10px;
    margin: 0 0 16px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--p-line);
    font-size: calc(13px * var(--fs));
  }
  & .ml-head dt {
    color: var(--p-fg3);
  }
  & .ml-head dd {
    margin: 0;
    color: var(--p-fg);
  }
  & .ml-head dd.strong {
    font-weight: 700;
    font-size: calc(14.5px * var(--fs));
  }
  & .ml-file {
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--p-line2);
    border-radius: 3px;
    background: var(--p-head);
    color: var(--p-fg);
  }
  & .ml-file:hover {
    border-color: var(--p-accent);
    color: var(--p-accent);
  }
  & .ml-preview {
    color: var(--p-fg);
    font: calc(13.5px * var(--fs))/1.75 var(--sans);
  }
  & .mlb {
    gap: 14px;
  }
  & .mlb-table {
    font-size: calc(12.5px * var(--fs));
  }
  & .mlb-table th {
    padding: 6px 9px;
    border: 1px solid var(--p-line2);
    color: var(--p-fg);
  }
  & .mlb-table td {
    padding: 6px 9px;
    border: 1px solid var(--p-line2);
    color: var(--p-fg);
  }
  & .mlb-table th {
    background: var(--p-head);
    color: var(--p-fg2);
    font-weight: 600;
  }
  & .mlb-table .r {
    text-align: right;
  }
  & .mlb-table .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  & .mlb-table.mini td {
    padding: 3px 7px;
    font-size: calc(12px * var(--fs));
  }
  & .mlb-tag {
    margin-left: 6px;
    padding: 0 5px;
    border: 1px solid #b45309;
    border-radius: 2px;
    color: #b45309;
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
  }
  & .mlb-empty {
    color: var(--p-fg3);
  }
  & .mlb-gantt {
    border: 1px solid var(--p-line2);
    background: #fff;
  }
  & .mlb-g-night {
    fill: #1b2129;
    opacity: 0.045;
  }
  & .mlb-g-grid {
    stroke: var(--p-line);
  }
  & .mlb-g-grid.day {
    stroke: var(--p-line2);
  }
  & .mlb-g-row {
    stroke: var(--p-line);
    stroke-width: 1;
  }
  & .mlb-g-tick {
    font: calc(10.5px * var(--fs)) var(--sans);
    fill: var(--p-fg3);
  }
  & .mlb-g-tick.day {
    fill: var(--p-fg);
    font-weight: 600;
  }
  & .mlb-g-label {
    font: 600 calc(11.5px * var(--fs)) var(--sans);
    fill: var(--p-fg);
  }
  & .mlb-g-bar {
    fill: #475569;
    opacity: 1;
  }
  & .mlb-g-bar.dem {
    fill: #b91c1c;
  }
  & .mlb-g-bar-t {
    font: 600 calc(10.5px * var(--fs)) var(--sans);
    fill: #fff;
  }
  & .mlb-table td {
    white-space: nowrap;
  }
  & .mlb-table th {
    white-space: nowrap;
  }
  & .mlb {
    overflow-x: auto;
  }
  & .mlb-more {
    color: var(--p-fg2);
    text-align: center;
  }
  & .mlb-why {
    color: #b45309;
    font-weight: 600;
    white-space: normal !important;
  }
  & .mlb-ship b {
    display: block;
  }
  & .mlb-ship span {
    color: var(--p-fg2);
    font-size: calc(11.5px * var(--fs));
  }
  & .mlb-why {
    min-width: 0;
    width: 40%;
  }
  & .mlb-table td.mlb-ship {
    white-space: normal;
    min-width: 96px;
  }
  & .mlb-table th {
    padding-left: 7px;
    padding-right: 7px;
  }
  & .mlb-table td {
    padding-left: 7px;
    padding-right: 7px;
  }
  & .mlb-table td.mlb-why {
    min-width: 96px;
    width: auto;
    word-break: keep-all;
  }
  & .mlb-table td.mlb-ship {
    min-width: 84px;
  }
  & .mlb-risk td.num {
    white-space: normal;
    min-width: 52px;
  }
  & .mlb-t-band {
    fill: rgba(15, 127, 80, 0.07);
  }
  & .mlb-t-limit {
    stroke: #c2410c;
    stroke-width: 1.6;
    stroke-dasharray: 6 4;
  }
  & .mlb-t-limit-t {
    font: 700 calc(11px * var(--fs)) var(--sans);
    fill: #c2410c;
  }
  & .mlb-t-limit-s {
    font: calc(10px * var(--fs)) var(--sans);
    fill: #7b8796;
  }
  & .mlb-t-line {
    stroke-width: 2;
  }
  & .mlb-t-pt {
    stroke: #fff;
    stroke-width: 1.5;
  }
  & .mlb-t-pt.max {
    fill: #1f5fc4;
  }
  & .mlb-t-pt.min {
    fill: #1f5fc4;
  }
  & .mlb-t-pt-t {
    font: 700 calc(10.5px * var(--fs)) var(--sans);
    fill: #1b2129;
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 3px;
  }
  & .mlb-t-pt-s {
    font-weight: 400;
    fill: #4a5768;
  }
`;
const MailSampleNote = styled.div`
  margin: 0 0 12px;
  padding: 6px 10px;
  border: 1px solid #cd4246;
  background: #fff5f5;
  color: #cd4246;
  font-size: calc(11.5px * var(--fs));
  font-weight: 600;
`;
const MailBasisNote = styled.div`
  margin: 0 0 12px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line-2);
  color: var(--fg-2);
  font-size: calc(11.5px * var(--fs));
`;
const MailConfirmList = styled.ul`
  margin: 10px 0 0;
  padding-left: 18px;
  max-height: 240px;
  overflow-y: auto;
  font-size: calc(14px * var(--fs));
  line-height: 1.7;
`;
