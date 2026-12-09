import DataTable from "../common/DataTable.jsx";
import Chip from "../common/Chip.jsx";
import ClaimNowrap from "./primitives/ClaimNowrap.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import ClaimFile from "./primitives/ClaimFile.jsx";
import ClaimState from "./primitives/ClaimState.jsx";
import ClaimTwo from "./primitives/ClaimTwo.jsx";
import ClaimPage from "./primitives/ClaimPage.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import { Button, Callout, Icon, TextArea, InputGroup, HTMLSelect, Spinner, NonIdealState } from "@blueprintjs/core";
import Panel from "../common/Panel.jsx";
import { FORM, SORTS } from "../../utils/views/ClaimList.js";
import { timeText, STAGE, STATUS, usd, DOC_KIND, portText } from "../../utils/demurrage.js";
import ReceiptState from "./ReceiptState.jsx";
import { removeReceipt } from "../../api/demurrage.js";
import St from "../common/St.jsx";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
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
  return <Screen tab="claims" title="청구 목록" desc="선주가 보낸 체선료 청구를 접수하고, 처리할 청구를 골라 검토합니다." actions={<>{!CLAIM_CONTRACT_SERVER && <Chip className={"chip"}>SYNTHETIC</Chip>}
        <Button intent="primary" icon={adding ? 'cross' : 'add'} text={adding ? '등록 닫기' : '청구 등록'} onClick={() => setAdding(v => !v)} aria-expanded={adding} /></>}>
      <ClaimPage className={"dm-page"}>
        {!adding && busy > 0 && <ClaimCallout className={"dm-callout"} icon="time" intent="primary">접수 문서 {busy}건을 판독하고 있습니다. 「청구 등록」에서 진행 상황을 볼 수 있습니다.</ClaimCallout>}
        {adding && <>
            <ClaimTwo className={"dm-two"}>
              <Panel code="UPLOAD" title="파일 올리기" desc="선주 메일(eml) 또는 청구서 · 정박시간 계산서 · SOF · NOR PDF" pad>
                <ClaimDrop className={`dm-drop ${drag ? 'on' : ''}`} onDragOver={e => {
              e.preventDefault();
              setDrag(true);
            }} onDragLeave={() => setDrag(false)} onDrop={e => {
              e.preventDefault();
              files(e.dataTransfer.files);
            }}>
                  <ClaimFile ref={fileRef} type="file" multiple accept=".pdf,.eml,.txt" className={"dm-file"} aria-label="청구 파일 선택" onChange={e => {
                files(e.target.files);
                e.target.value = '';
              }} />
                  <Icon icon="cloud-upload" size={20} />
                  <span>파일을 끌어다 놓거나 눌러서 선택</span>
                  <span className={"faint tiny"}>메일(eml)은 첨부 파일이 한 청구로 묶입니다. SOF · NOR는 파일 이름의 선박명 · 청구 번호로 해당 청구에 첨부됩니다</span>
                </ClaimDrop>
              </Panel>
              <Panel code="PASTE" title="메일 본문 붙여 넣기" desc="선주 · 브로커가 본문에 청구 내용을 적어 보낸 경우" pad>
                <ClaimPaste className={"dm-paste"} fill rows={4} value={text} onChange={e => setText(e.target.value)} aria-label="메일 본문" placeholder={'메일 제목과 본문을 그대로 붙여 넣습니다.\n예) Demurrage claim - SYN TRITON / Ulsan / USD 70,312.50 ...'} />
                <ClaimPasteFoot className={"dm-paste-foot"}>
                  <span className={"faint tiny"}>첫 줄을 문서명으로 사용합니다</span>
                  <Button intent="primary" icon="add" text="붙여 넣은 메일 등록" disabled={!text.trim()} onClick={paste} />
                </ClaimPasteFoot>
              </Panel>
            </ClaimTwo>
            {receipts.length > 0 && <Panel code="RECEIVED" title="접수 문서" desc={`${receipts.length}건, 최근 접수 순`}>
                <ClaimReceipts className={"dt dm-receipts"}>
                  <thead><tr><th>문서</th><th>파일 형식</th><th>접수일</th><th>결과</th><th aria-label="삭제" /></tr></thead>
                  <tbody>{receipts.map(r => <tr key={r.no}>
                      <ClaimName className={"dm-name"}>{r.name}</ClaimName>
                      <td>{FORM[r.form]}</td>
                      <td><div className={"num"}>{timeText(r.at).slice(5)}</div><div className={"faint tiny"}>{r.by}</div></td>
                      <td><ReceiptState r={r} onOpen={open} /></td>
                      <ClaimActs className={"dm-acts"}>{r.status === 'error' && <Button size="small" variant="minimal" icon="trash" aria-label={`${r.name} 삭제`} title="삭제" onClick={() => removeReceipt(r.no)} />}</ClaimActs>
                    </tr>)}</tbody>
                </ClaimReceipts>
              </Panel>}
          </>}
        <Panel code="CLAIMS" title="청구" desc={res.data ? `${rows.length}건 / 전체 ${all.length}건 · ${sort ? `${SORTS[sort.key]} ${sort.dir === 1 ? '오름차순' : '내림차순'}` : '진행 중 → 보류 → 완료, 같은 상태는 최근 접수 순'}` : ''} actions={<>
            <ClaimSearch size="small" leftIcon="search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="청구 번호 · 선박 · 선주" aria-label="청구 검색" className={"dm-search"} />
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
          label: portText(p)
        }))]} />
          </>}>
          {res.loading && !res.data ? <ClaimState className={"dm-state"}><Spinner size={20} /></ClaimState> : res.error ? <ClaimCallout className={"dm-callout"} intent="danger" icon="error" title="청구 목록을 불러오지 못했습니다">{res.error} <Button size="small" text="다시 불러오기" onClick={() => setRetry(n => n + 1)} /></ClaimCallout> : !all.length ? <NonIdealState icon="inbox" title={busy > 0 ? "판독이 끝나면 여기에 청구가 나옵니다" : "접수한 청구가 없습니다"} description={busy > 0 ? "위에서 판독 진행 상황을 볼 수 있습니다." : "「청구 등록」에서 선주 메일이나 청구서 파일을 올려 주세요."} action={<Button intent="primary" icon="add" text="청구 등록" onClick={() => setAdding(true)} />} /> : <ClaimScroll className={"dm-scroll"}>
                <ClaimClaims className={"dt dm-claims"}>
                  <thead><tr>
                    {th('received_at', '청구 번호 · 접수일')}<th>선박 · 선주</th><th>항구</th>
                    {th('claimed_cents', '청구액', true)}{th('recalculated_cents', '재계산액', true)}{th('diff_cents', '차액', true)}
                    <th>처리 상태</th><th>대조 결과</th><th>서류</th><th className={"r"}>검토 항목</th>
                  </tr></thead>
                  <tbody>
                    {!rows.length && <tr><td colSpan={10} className={"faint"}>조건에 맞는 청구가 없습니다. {(q || stage || status || port) && <Button size="small" variant="minimal" text="조건 지우기" onClick={() => {
                    setQ('');
                    setStage('');
                    setStatus('');
                    setPort('');
                  }} />}</td></tr>}
                    {rows.map(c => <tr key={c.claim_id} className={`click ${c.archived ? 'dm-archived' : ''}`} tabIndex={0} onClick={() => open(c.claim_id)} onKeyDown={e => e.key === 'Enter' && open(c.claim_id)}>
                        <ClaimNowrap className={"dm-nowrap"}><div className={"num"}>{c.claim_id}</div><div className={"faint tiny"}>접수 <span className={"num"}>{c.received_at ? timeText(c.received_at).slice(0, 10) : '—'}</span></div></ClaimNowrap>
                        <td><div>{c.vessel}</div><div className={"faint tiny"}>{c.owner ?? '선주 미상'}</div></td>
                        <td>{portText(c.port)}</td>
                        <td className={"r num"}>{usd(c.claimed_cents)}</td>
                        <td className={"r num"}>{usd(c.recalculated_cents)}</td>
                        <td className={`r num ${c.diff_cents ? 'c-accent' : ''}`}>{usd(c.diff_cents)}</td>
                        <ClaimNowrap className={"dm-nowrap"}><St tone={STAGE[c.stage].tone}>{STAGE[c.stage].label}</St></ClaimNowrap>
                        <ClaimNowrap className={"dm-nowrap"}>{c.status ? <span title={c.status}><St tone={STATUS[c.status].tone}>{STATUS[c.status].label}</St></span> : <span className="faint tiny">대조 전</span>}</ClaimNowrap>
                        <ClaimNowrap className={"dm-nowrap"}>{c.archived ? <span className={"faint tiny"}>—</span> : c.docs_missing.length ? <span className={"c-red tiny"}>{c.docs_missing.map(k => DOC_KIND[k]).join(' · ')} 미접수</span> : <span className={"c-green tiny"}>완비</span>}</ClaimNowrap>
                        <td className={`r num ${c.items ? 'c-amber' : 'faint'}`}>{c.items ?? '—'}</td>
                      </tr>)}
                  </tbody>
                </ClaimClaims>
              </ClaimScroll>}
        </Panel>
      </ClaimPage>
    </Screen>;
}
export default ClaimListView;
const ClaimCallout = styled(Callout)`
  width: auto;
  margin: 10px 12px;
`;
const ClaimDrop = styled.label`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 112px;
  padding: 0 12px;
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
const ClaimPaste = styled(TextArea)`
  min-height: 88px;
  resize: vertical;
`;
const ClaimPasteFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 8px;
`;
const ClaimReceipts = styled(DataTable)`
  & td {
    vertical-align: top;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  & .dm-rej {
    flex-direction: row;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
`;
const ClaimName = styled.td`
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
const ClaimSearch = styled(InputGroup)`
  width: 200px;

  @media (max-width: 1100px) {
    & {
      width: 150px;
    }
  }
`;
const ClaimScroll = styled.div`
  overflow-x: auto;
`;
const ClaimClaims = styled(DataTable)`
  & td {
    vertical-align: top;
    padding-top: 7px;
    padding-bottom: 7px;
  }
  & tr.dm-archived td {
    color: var(--fg-2);
  }
`;
