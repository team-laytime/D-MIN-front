import Screen from "../common/Screen.jsx";
import { Button, Callout, Icon, TextArea, InputGroup, HTMLSelect, Spinner, NonIdealState } from "@blueprintjs/core";
import Panel from "../common/Panel.jsx";
import { FORM, SORTS } from "../../utils/views/ClaimList.js";
import { timeText, STAGE, STATUS, usd, DOC_KIND } from "../../utils/demurrage.js";
import ReceiptState from "./ReceiptState.jsx";
import { removeReceipt } from "../../api/demurrage.js";
import St from "../common/St.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function ClaimListView({
  adding,
  all,
  busy,
  drag,
  fileRef,
  files,
  open,
  paste,
  port,
  q,
  receipts,
  res,
  rows,
  setAdding,
  setDrag,
  setPort,
  setQ,
  setRetry,
  setStage,
  setStatus,
  setText,
  sort,
  stage,
  status,
  text,
  th
}) {
  const cx = useCssClassNames([styles]);
  return <Screen tab="claims" title="청구 목록" desc="선주가 보낸 체선료 청구를 접수하고, 처리할 청구를 골라 검토합니다." actions={<><span className={cx("chip")}>SYNTHETIC</span>
        <Button intent="primary" icon={adding ? 'cross' : 'add'} text={adding ? '등록 닫기' : '청구 등록'} onClick={() => setAdding(v => !v)} aria-expanded={adding} /></>}>
      <div className={cx("dm-page")}>
        {!adding && busy > 0 && <Callout className={cx("dm-callout")} icon="time" intent="primary">접수 문서 {busy}건을 판독하고 있습니다. 「청구 등록」에서 진행 상황을 볼 수 있습니다.</Callout>}
        {adding && <>
            <div className={cx("dm-two")}>
              <Panel code="UPLOAD" title="파일 올리기" desc="선주 메일(eml) 또는 청구서 · Laytime 계산서 · SOF · NOR PDF" pad>
                <label className={cx(`dm-drop ${drag ? 'on' : ''}`)} onDragOver={e => {
              e.preventDefault();
              setDrag(true);
            }} onDragLeave={() => setDrag(false)} onDrop={e => {
              e.preventDefault();
              files(e.dataTransfer.files);
            }}>
                  <input ref={fileRef} type="file" multiple accept=".pdf,.eml,.txt" className={cx("dm-file")} aria-label="청구 파일 선택" onChange={e => {
                files(e.target.files);
                e.target.value = '';
              }} />
                  <Icon icon="cloud-upload" size={20} />
                  <span>파일을 끌어다 놓거나 눌러서 선택</span>
                  <span className={cx("faint tiny")}>메일(eml)은 첨부 파일이 한 청구로 묶입니다. SOF · NOR는 파일 이름의 선박명 · 청구 번호로 해당 청구에 첨부됩니다</span>
                </label>
              </Panel>
              <Panel code="PASTE" title="메일 본문 붙여 넣기" desc="선주 · 브로커가 본문에 청구 내용을 적어 보낸 경우" pad>
                <TextArea className={cx("dm-paste")} fill rows={4} value={text} onChange={e => setText(e.target.value)} aria-label="메일 본문" placeholder={'메일 제목과 본문을 그대로 붙여 넣습니다.\n예) Demurrage claim - SYN TRITON / Ulsan / USD 70,312.50 ...'} />
                <div className={cx("dm-paste-foot")}>
                  <span className={cx("faint tiny")}>첫 줄을 문서명으로 사용합니다</span>
                  <Button intent="primary" icon="add" text="붙여 넣은 메일 등록" disabled={!text.trim()} onClick={paste} />
                </div>
              </Panel>
            </div>
            {receipts.length > 0 && <Panel code="RECEIVED" title="접수 문서" desc={`${receipts.length}건, 최근 접수 순`}>
                <table className={cx("dt dm-receipts")}>
                  <thead><tr><th>문서</th><th>파일 형식</th><th>접수일</th><th>결과</th><th aria-label="삭제" /></tr></thead>
                  <tbody>{receipts.map(r => <tr key={r.no}>
                      <td className={cx("dm-name")}>{r.name}</td>
                      <td>{FORM[r.form]}</td>
                      <td><div className={cx("num")}>{timeText(r.at).slice(5)}</div><div className={cx("faint tiny")}>{r.by}</div></td>
                      <td><ReceiptState r={r} onOpen={open} /></td>
                      <td className={cx("dm-acts")}>{r.status === 'error' && <Button size="small" variant="minimal" icon="trash" aria-label={`${r.name} 삭제`} title="삭제" onClick={() => removeReceipt(r.no)} />}</td>
                    </tr>)}</tbody>
                </table>
              </Panel>}
          </>}
        <Panel code="CLAIMS" title="청구" desc={res.data ? `${rows.length}건 / 전체 ${all.length}건 · ${sort ? `${SORTS[sort.key]} ${sort.dir === 1 ? '오름차순' : '내림차순'}` : '진행 중 → 보류 → 완료, 같은 상태는 최근 접수 순'}` : ''} actions={<>
            <InputGroup size="small" leftIcon="search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="청구 번호 · 선박 · 선주" aria-label="청구 검색" className={cx("dm-search")} />
            <HTMLSelect size="small" value={stage} onChange={e => setStage(e.target.value)} aria-label="처리 상태로 거르기" options={[{
          value: '',
          label: '처리 상태 전체'
        }, ...Object.entries(STAGE).map(([k, s]) => ({
          value: k,
          label: s.label
        }))]} />
            <HTMLSelect size="small" value={status} onChange={e => setStatus(e.target.value)} aria-label="대조 결과로 거르기" options={[{
          value: '',
          label: '대조 결과 전체'
        }, ...Object.entries(STATUS).map(([k, s]) => ({
          value: k,
          label: s.label
        }))]} />
            <HTMLSelect size="small" value={port} onChange={e => setPort(e.target.value)} aria-label="항구로 거르기" options={[{
          value: '',
          label: '항구 전체'
        }, ...[...new Set(all.map(c => c.port))].sort().map(p => ({
          value: p,
          label: p
        }))]} />
          </>}>
          {res.loading && !res.data ? <div className={cx("dm-state")}><Spinner size={20} /></div> : res.error ? <Callout className={cx("dm-callout")} intent="danger" icon="error" title="청구 목록을 불러오지 못했습니다">{res.error} <Button size="small" text="다시 불러오기" onClick={() => setRetry(n => n + 1)} /></Callout> : !all.length ? <NonIdealState icon="inbox" title="접수한 청구가 없습니다" description="「청구 등록」에서 선주 메일이나 청구서 파일을 올려 주세요." action={<Button intent="primary" icon="add" text="청구 등록" onClick={() => setAdding(true)} />} /> : <div className={cx("dm-scroll")}>
                <table className={cx("dt dm-claims")}>
                  <thead><tr>
                    {th('received_at', '청구 번호 · 접수일')}<th>선박 · 선주</th><th>항구</th>
                    {th('claimed_cents', '청구액', true)}{th('recalculated_cents', '재계산 금액', true)}{th('diff_cents', '차액', true)}
                    <th>처리 상태</th><th>대조 결과</th><th>서류</th><th className={cx("r")}>검토 항목</th>
                  </tr></thead>
                  <tbody>
                    {!rows.length && <tr><td colSpan={10} className={cx("faint")}>조건에 맞는 청구가 없습니다. {(q || stage || status || port) && <Button size="small" variant="minimal" text="조건 지우기" onClick={() => {
                    setQ('');
                    setStage('');
                    setStatus('');
                    setPort('');
                  }} />}</td></tr>}
                    {rows.map(c => <tr key={c.claim_id} className={cx(`click ${c.archived ? 'dm-archived' : ''}`)} tabIndex={0} onClick={() => open(c.claim_id)} onKeyDown={e => e.key === 'Enter' && open(c.claim_id)}>
                        <td className={cx("dm-nowrap")}><div className={cx("num")}>{c.claim_id}</div><div className={cx("faint tiny")}>접수 <span className={cx("num")}>{c.received_at ? timeText(c.received_at).slice(0, 10) : '—'}</span></div></td>
                        <td><div>{c.vessel}</div><div className={cx("faint tiny")}>{c.owner ?? '선주 미상'}</div></td>
                        <td>{c.port}</td>
                        <td className={cx("r num")}>{usd(c.claimed_cents)}</td>
                        <td className={cx("r num")}>{usd(c.recalculated_cents)}</td>
                        <td className={cx(`r num ${c.diff_cents ? 'c-accent' : ''}`)}>{usd(c.diff_cents)}</td>
                        <td className={cx("dm-nowrap")}><St tone={STAGE[c.stage].tone}>{STAGE[c.stage].label}</St></td>
                        <td className={cx("dm-nowrap")}><span title={c.status}><St tone={STATUS[c.status].tone}>{STATUS[c.status].label}</St></span></td>
                        <td className={cx("dm-nowrap")}>{c.archived ? <span className={cx("faint tiny")}>—</span> : c.docs_missing.length ? <span className={cx("c-red tiny")}>{c.docs_missing.map(k => DOC_KIND[k]).join(' · ')} 미접수</span> : <span className={cx("c-green tiny")}>완비</span>}</td>
                        <td className={cx(`r num ${c.items ? 'c-amber' : 'faint'}`)}>{c.items ?? '—'}</td>
                      </tr>)}
                  </tbody>
                </table>
              </div>}
        </Panel>
      </div>
    </Screen>;
}
export default withStyles(ClaimListView, [styles]);
