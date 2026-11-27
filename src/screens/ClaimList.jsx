// 체선료 지불 담당: 선주 청구 받기(파일 올리기 · 메일 본문 붙여 넣기) + 받은 문서 + 청구 목록. 행을 누르면 청구 검토로 간다.
// 데이터는 가짜 API 층(lib/demurrageApi.js)만 부른다. 받기는 흉내다: 「추출 중」 뒤 파일 이름(본문)으로 종류를 판정해 미리 만든 결과를 붙인다.
import { useEffect, useRef, useState } from 'react'
import { Button, Callout, HTMLSelect, Icon, NonIdealState, Spinner, TextArea } from '@blueprintjs/core'
import { useApp } from '../state/app.jsx'
import { listClaims, listReceipts, receive, removeReceipt } from '../lib/demurrageApi.js'
import { DOC_KIND, RECEIPT_ERROR, STATUS, timeText, usd } from '../lib/demurrage.js'
import { pickClaim, useDemurrage } from '../state/useDemurrage.js'
import { Panel, Screen, Stats, St } from '../ui/kit.jsx'
import './demurrage.css'

const FORM = { pdf: 'PDF', eml: '메일 (eml)', txt: '텍스트', paste: '메일 붙여 넣기' }

function ReceiptState({ r, onOpen }) {
  if (r.status === 'extracting') return <St tone="live">추출 중</St>
  if (r.status === 'error') return <span className="dm-rej"><St tone="bad">{RECEIPT_ERROR[r.error] ?? r.error}</St>{r.kind && <span className="faint tiny">{DOC_KIND[r.kind]}로 읽음</span>}</span>
  return (
    <span className="dm-rej">
      <St tone="ok">{r.result === 'new' ? '새 청구' : `${DOC_KIND[r.kind]}로 붙음`}</St>
      <Button size="small" variant="minimal" className="dm-link" text={r.claimId} onClick={() => onOpen(r.claimId)} />
    </span>
  )
}

export default function ClaimList() {
  const { go, role } = useApp()
  const { rev, tick } = useDemurrage()
  const [res, setRes] = useState({ loading: true })
  const [receipts, setReceipts] = useState([])
  const [status, setStatus] = useState('')
  const [port, setPort] = useState('')
  const [retry, setRetry] = useState(0)
  const [text, setText] = useState('')
  const [drag, setDrag] = useState(false)
  const fileRef = useRef(null)
  useEffect(() => {
    let live = true
    setRes((r) => ({ ...r, loading: true, error: null }))
    listClaims().then((data) => live && setRes({ data }), (e) => live && setRes({ error: e.message }))
    listReceipts().then((r) => live && setReceipts(r))
    return () => { live = false }
  }, [rev, retry, tick])

  const all = res.data ?? []
  const rows = all.filter((c) => (!status || c.status === status) && (!port || c.port === port))
  const open = (id) => { pickClaim(id); go('claim') }
  const sum = (k) => all.reduce((n, c) => n + (c[k] ?? 0), 0)
  const files = (list) => { if (list.length) receive([...list].map((f) => ({ name: f.name, size: f.size })), role.name); setDrag(false) }
  const paste = () => { receive([{ text }], role.name); setText('') }

  return (
    <Screen tab="claims" title="청구 목록" desc="선주가 보낸 체선료 청구(청구서 · laytime 계산서와 근거 서류)를 받아 우리 계산과 대조합니다. 시연판은 SYNTHETIC 합성 청구입니다.">
      <div className="dm-page">
        <Stats items={[
          { label: '청구', value: all.length, sub: 'SYNTHETIC' },
          { label: '볼 것 남은 청구', value: all.filter((c) => c.items).length, tone: 'amber' },
          { label: '서류 빠진 청구', value: all.filter((c) => c.docs_missing?.length).length, sub: 'SOF · NOR 등', tone: 'red' },
          { label: '선주 청구액 합', value: usd(sum('claimed_cents')) },
          { label: '차이 합(청구 − 재계산)', value: usd(sum('diff_cents')), sub: '대조 불가 건 제외', tone: 'accent' },
        ]} />
        <div className="dm-two">
          <Panel code="UPLOAD" title="파일 올리기" desc="선주 메일(eml)이나 청구서 · laytime 계산서 · SOF · NOR PDF" pad>
            <label className={`dm-drop ${drag ? 'on' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); files(e.dataTransfer.files) }}>
              <input ref={fileRef} type="file" multiple accept=".pdf,.eml,.txt" className="dm-file" onChange={(e) => { files(e.target.files); e.target.value = '' }} />
              <Icon icon="cloud-upload" size={20} />
              <span>파일을 끌어다 놓거나 눌러서 고르기</span>
              <span className="faint tiny">메일(eml)은 첨부가 한 청구로 묶입니다. SOF · NOR는 파일 이름의 선박명 · 청구 번호로 그 청구에 붙습니다</span>
            </label>
          </Panel>
          <Panel code="PASTE" title="메일 본문 붙여 넣기" desc="선주 · 브로커가 본문에 청구 내용을 적어 보낸 경우" pad>
            <TextArea className="dm-paste" fill rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label="메일 본문"
              placeholder={'메일 제목과 본문을 그대로 붙여 넣습니다.\n예) Demurrage claim - SYN BELLATRIX / Ulsan / USD 20,350.00 ...'} />
            <div className="dm-paste-foot">
              <span className="faint tiny">첫 줄을 문서 이름으로 씁니다</span>
              <Button intent="primary" icon="add" text="붙여 넣은 메일 등록" disabled={!text.trim()} onClick={paste} />
            </div>
          </Panel>
        </div>
        {receipts.length > 0 && (
          <Panel code="RECEIVED" title="받은 문서" desc={`${receipts.length}건, 최근 받은 순`}>
            <table className="dt dm-receipts">
              <thead><tr><th>문서</th><th>형태</th><th>받음</th><th>결과</th><th aria-label="지우기" /></tr></thead>
              <tbody>{receipts.map((r) => (
                <tr key={r.no}>
                  <td className="dm-name">{r.name}</td>
                  <td>{FORM[r.form]}</td>
                  <td><div className="num">{timeText(r.at).slice(5)}</div><div className="faint tiny">{r.by}</div></td>
                  <td><ReceiptState r={r} onOpen={open} /></td>
                  <td className="dm-acts">{r.status === 'error' && <Button size="small" variant="minimal" icon="trash" aria-label={`${r.name} 지우기`} title="지우기" onClick={() => removeReceipt(r.no)} />}</td>
                </tr>
              ))}</tbody>
            </table>
          </Panel>
        )}
        <Panel code="CLAIMS" title="청구" desc={res.data ? `${rows.length}건 / 전체 ${all.length}건, 최근 받은 순` : ''}
          actions={<>
            <HTMLSelect size="small" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="상태로 거르기"
              options={[{ value: '', label: '상태 전체' }, ...Object.entries(STATUS).map(([k, s]) => ({ value: k, label: `${k} · ${s.label}` }))]} />
            <HTMLSelect size="small" value={port} onChange={(e) => setPort(e.target.value)} aria-label="항구로 거르기"
              options={[{ value: '', label: '항구 전체' }, ...[...new Set(all.map((c) => c.port))].map((p) => ({ value: p, label: p }))]} />
          </>}>
          {res.loading && !res.data ? <div className="dm-state"><Spinner size={20} /></div>
            : res.error ? <Callout className="dm-callout" intent="danger" icon="error" title="청구 목록을 불러오지 못함">{res.error} <Button size="small" text="다시 불러오기" onClick={() => setRetry((n) => n + 1)} /></Callout>
            : !all.length ? <NonIdealState icon="inbox" title="받은 청구가 없습니다" description="위에서 선주 메일이나 청구서 파일을 올리세요." />
            : (
              <table className="dt dm-claims">
                <thead><tr><th>청구 번호</th><th>선박 · 선주</th><th>항구</th><th className="r">청구액</th><th className="r">다시 센 금액</th><th className="r">차이</th><th>상태</th><th>서류</th><th className="r">볼 것</th></tr></thead>
                <tbody>
                  {!rows.length && <tr><td colSpan={9} className="faint">거른 조건에 맞는 청구가 없습니다.</td></tr>}
                  {rows.map((c) => (
                    <tr key={c.claim_id} className="click" tabIndex={0} onClick={() => open(c.claim_id)} onKeyDown={(e) => e.key === 'Enter' && open(c.claim_id)}>
                      <td><div className="num">{c.claim_id}</div><div className="faint tiny">받음 <span className="num">{timeText(c.received_at).slice(5)}</span></div></td>
                      <td><div>{c.vessel} <span className="chip">SYNTHETIC</span></div><div className="faint tiny">{c.owner}</div></td>
                      <td>{c.port}</td>
                      <td className="r num">{usd(c.claimed_cents)}</td>
                      <td className="r num">{usd(c.recalculated_cents)}</td>
                      <td className={`r num ${c.diff_cents ? 'c-accent' : ''}`}>{usd(c.diff_cents)}</td>
                      <td><St tone={STATUS[c.status].tone}>{c.status}</St> <span className="faint tiny">{STATUS[c.status].label}</span></td>
                      <td>{c.docs_missing.length ? <span className="c-red tiny">{c.docs_missing.map((k) => DOC_KIND[k]).join(' · ')} 없음</span> : <span className="c-green tiny">갖춤</span>}</td>
                      <td className={`r num ${c.items ? 'c-amber' : 'faint'}`}>{c.items}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </Panel>
      </div>
    </Screen>
  )
}
