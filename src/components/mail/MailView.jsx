import Screen from "../common/Screen.jsx";
import { Icon, Button, HTMLSelect, Alert } from "@blueprintjs/core";
import { DEPTS, TEMPLATES, TAGS, ONCE_TAGS } from "../../utils/mailGroups.js";
import TagEditor from "./TagEditor.jsx";
import AttachmentButtons from "./AttachmentButtons.jsx";
import MailBody from "./MailBody.jsx";
import AttachmentDialog from "./AttachmentDialog.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../reports/reports.module.css";
function MailView({
  asking,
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
  const cx = useCssClassNames([styles]);
  return <Screen tab="mail" title="확정 통보 메일" step={3} bodyClass="rpt-page ml-page">
      {locked && <div className={cx("ml-lockbar")} role="status">
          <Icon icon="lock" size={14} />
          <div>
            <b>아직 확정한 접안 계획이 없습니다</b>
          </div>
          <Button size="small" intent="primary" icon="comparison" onClick={() => go('compare')}>후보 비교·확정으로</Button>
        </div>}
      <div className={cx("ml-grid3")}>
        {/* 받는 곳: 왼쪽 목록, 부서 종류마다 접고 펴는 드롭다운 */}
        <aside className={cx("ml-card ml-side")}>
          <header className={cx("ml-card-head")}>
            <h3>받는 곳</h3>
          </header>
          <div className={cx("ml-side-body")}>
            {DEPTS.map(d => {
            const list = groups.filter(g => g.dept === d.id);
            if (!list.length) return null;
            const isOpen = Boolean(open[d.id]);
            return <section key={d.id} className={cx(`ml-dd ${isOpen ? 'open' : ''}`)}>
                  <button type="button" className={cx("ml-dd-head")} aria-expanded={isOpen} onClick={() => setOpen(o => ({
                ...o,
                [d.id]: !isOpen
              }))}>
                    <Icon icon={isOpen ? 'chevron-down' : 'chevron-right'} size={14} />
                    <b>{d.label}</b>
                  </button>
                  {isOpen && <ul className={cx("ml-dd-list")}>
                      {list.map(g => <li key={g.id}>
                          <button type="button" className={cx(g.id === group.id ? 'on' : '')} onClick={() => setGroupId(g.id)}>
                            <span className={cx("ml-dd-name")}>{g.side ?? g.name}</span>
                          </button>
                        </li>)}
                    </ul>}
                </section>;
          })}
          </div>
          <footer className={cx("ml-side-foot")}>
            <Button fill icon={locked ? 'lock' : 'send-to'} disabled={locked || !isScheduler || sentCount === groups.length} onClick={() => setAsking(groups.filter(g => !sentOf(g)))}>{justSent === 'all' ? '모두 보냈습니다' : '안 보낸 곳 모두 보내기'}</Button>
          </footer>
        </aside>

        {/* 템플릿 */}
        <section className={cx("ml-card")}>
          <header className={cx("ml-card-head")}>
            <h3>템플릿</h3>
            <HTMLSelect value={draft.tpl} disabled={!isScheduler} onChange={e => chooseTpl(e.target.value)} options={Object.entries(TEMPLATES).map(([value, t]) => ({
            value,
            label: t.label
          }))} aria-label="템플릿 불러오기" />
            {drafts[group.id] && <Button variant="minimal" icon="reset" onClick={resetDraft}>기본으로</Button>}
          </header>
          <div className={cx("ml-card-body")}>
            <div className={cx("ml-field")}>
              <span className={cx("ml-label")}>제목</span>
              <TagEditor single value={draft.subject} resetKey={editorKey} disabled={!isScheduler} onChange={v => setDraft({
              subject: v
            })} label="메일 제목" />
            </div>
            <div className={cx("ml-tags")}>
              <span className={cx("ml-label")}>넣을 내용</span>
              {TAGS.map(([t, hint]) => {
              const once = ONCE_TAGS.has(t) && bodyTags.has(t); // 그림 · 표 · 긴 글은 본문에 이미 있으면 다시 못 넣음
              return <button type="button" key={t} title={once ? `${hint} · 본문에 이미 있어 한 번만 넣을 수 있습니다` : hint} className={cx(usedTags.has(t) ? 'used' : '')} disabled={!isScheduler || once} onMouseDown={e => e.preventDefault()} onClick={() => bodyApi.current?.insert(t)}>{t}</button>;
            })}
            </div>
            <TagEditor value={draft.body} resetKey={editorKey} disabled={!isScheduler} onChange={v => setDraft({
            body: v
          })} apiRef={bodyApi} label="메일 본문" />
          </div>
        </section>

        {/* 미리보기: 실제 메일처럼 흰 종이 */}
        <section className={cx("ml-card")} data-tour="mail-compose">
          <header className={cx("ml-card-head")}>
            <h3>미리보기</h3>
            <div className={cx("ml-card-actions")}>
              <Button icon={copied ? 'tick' : 'duplicate'} disabled={locked} onClick={copy}>{copied ? '복사됨' : '복사'}</Button>
              <Button intent="primary" icon={locked ? 'lock' : justSent === group.id ? 'tick' : 'send-message'} disabled={locked || !isScheduler} title={locked ? '후보를 확정한 뒤에 보낼 수 있습니다' : undefined} onClick={() => setAsking([group])}>{justSent === group.id ? '보냈습니다' : sent ? '다시 보내기' : '보내기'}</Button>
            </div>
          </header>
          <div className={cx("ml-card-body ml-paper-wrap")}>
            {!out ? <div className={cx("ml-paper ml-paper-locked")}>
                <div className={cx("ml-locked")}><Icon icon="lock" size={20} /><b>후보를 확정하면 미리보기가 나옵니다</b></div>
              </div> : <article className={cx(`ml-paper ${locked ? 'is-sample' : ''}`)}>
              {locked && <div className={cx("ml-sample-note")}>미리보기용 예시 · 확정하면 확정한 일정으로 바뀝니다</div>}
              <dl className={cx("ml-head")}>
                <dt>받는 사람</dt><dd>{group.name} &lt;{group.to}&gt;</dd>
                <dt>제목</dt><dd className={cx("strong")}>{out.subject}</dd>
                {out.attachments.length > 0 && <>
                  <dt>첨부</dt>
                  <dd className={cx("ml-files")}>
                    <AttachmentButtons files={out.attachments} onOpen={setViewing} />
                  </dd>
                </>}
              </dl>
              <MailBody text={out.body} plan={shown} />
            </article>}
          </div>
        </section>
      </div>

      <AttachmentDialog file={viewing} plan={shown} onClose={() => setViewing(null)} />
      <Alert isOpen={!!asking} icon="send-message" intent="primary" className={cx("ml-confirm")} confirmButtonText="예" cancelButtonText="아니오" onConfirm={confirmSend} onCancel={() => setAsking(null)} canEscapeKeyCancel>
        {asking && (asking.length === 1 ? <p><b>{asking[0].name}</b>님께 진짜 보내시겠습니까?</p> : <><p>아래 {asking.length}곳 담당자님들께 진짜 보내시겠습니까?</p><ul className={cx("ml-confirm-list")}>{asking.map(g => <li key={g.id}>{g.name}</li>)}</ul></>)}
      </Alert>
      <Alert isOpen={!!done} icon="tick-circle" intent="success" className={cx("ml-confirm ml-done")} confirmButtonText="확인" onConfirm={() => setDone(null)} onClose={() => setDone(null)} canEscapeKeyCancel canOutsideClickCancel>
        {done && (done.length === 1 ? <p>전송을 완료했습니다.<br /><b>{done[0].name}</b></p> : <><p>전송을 완료했습니다. ({done.length}곳)</p><ul className={cx("ml-confirm-list")}>{done.map(g => <li key={g.id}>{g.name}</li>)}</ul></>)}
      </Alert>
    </Screen>;
}
export default withStyles(MailView, [styles]);
