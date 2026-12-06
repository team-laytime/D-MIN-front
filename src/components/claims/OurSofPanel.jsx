import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { useEffect, useState } from "react";
import { Button, NonIdealState } from "@blueprintjs/core";
import { compareSof } from "../../api/serverClaim.js";
import { timeText, usd } from "../../utils/demurrage.js";
import { SOF_STOPS } from "../../utils/sof.js";
import { diffText, orderEvents, pairStops, EVENT_LABELS } from "../../utils/sofDiff.js";

const TITLE = '우리 SOF 대조';
const NOT_OK = {
  NO_OWNER_SOF: ['선주 SOF가 없습니다', '청구에 SOF 서류를 붙이면 대조할 수 있습니다.'],
  NO_OUR_SOF: ['우리 SOF가 없습니다', '선주 SOF 기간 앞뒤 2일 안에 같은 영문 선박명으로 부두 하역팀이 남긴 기록이 없습니다. 부두 하역팀에 이 입항의 SOF 기록을 요청하세요.'],
  AMBIGUOUS: ['우리 SOF가 여럿입니다', '같은 배가 선주 SOF 기간 앞뒤 2일 안에 두 번 이상 입항해, 어느 기록인지 고르지 않았습니다.']
};
const callText = c => `호출부호 ${c.callSign} · ${c.entryYear}년 ${Number(c.entryCount)}번째 입항`;
const stopText = s => `${SOF_STOPS[s.kind] ?? s.kind} ${timeText(s.start)} ~ ${s.end ? timeText(s.end) : '진행 중'}${s.reason ? `, ${s.reason}` : ''}`;
const Late = () => <St tone="warn" className="tiny">청구 접수 뒤 입력</St>;
function moneyDiff(cents) {
  if (cents === 0) return '두 계산이 같음';
  return `우리 SOF로 계산하면 ${usd(Math.abs(cents))} ${cents > 0 ? '더 많음' : '더 적음'}`;
}

/**
 * 선주 SOF(대리점 작성)와 우리 SOF(부두 하역팀 기록)를 대조한다(서버 CLAIM-21). 금액은 같은 청구서 판독 · 수정 · 계약 조건에 SOF만 바꿔 다시 계산한 것이다.
 * 차이는 참고로 보여 주기만 하고 청구를 감액하지 않는다. 청구 접수 뒤에 넣거나 고친 우리 기록은 협상 근거로 약해 따로 표시한다.
 */
function OurSofPanel({ claimId }) {
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      setRes({ data: await compareSof(claimId) });
    } catch (e) {
      setRes({ error: e.message });
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    setRes(null);
    load();
  }, [claimId]);
  const again = <Button size="small" variant="minimal" icon="refresh" text="다시 대조" loading={busy} onClick={load} />;
  if (!res) return <Panel code="OUR-SOF" title={TITLE} pad><p className="small muted">우리 SOF로 다시 계산하는 중…</p></Panel>;
  if (res.error) return <Panel code="OUR-SOF" title={TITLE} actions={again} pad><p className="small c-red" role="alert">{res.error}</p></Panel>;
  const d = res.data;
  if (d.status !== 'OK') {
    const [title, desc] = NOT_OK[d.status] ?? [d.status, ''];
    return <Panel code="OUR-SOF" title={TITLE} actions={again} pad>
        <NonIdealState icon="search" title={title} description={<>{desc}{d.candidates?.length > 0 && <div className="small">{d.candidates.map(c => `${c.vesselName ?? ''} ${callText(c)}`.trim()).join(', ')}</div>}</>} />
      </Panel>;
  }
  const late = new Set(d.afterClaimLineIds);
  const m = d.money;
  return <Panel code="OUR-SOF" title={TITLE} desc={`${d.call.vesselName}, ${callText(d.call)}. 차이는 참고용이며 청구 금액에 자동으로 반영되지 않습니다`} actions={again}>
      <OurSofMoney className="small">
        <span>선주 SOF 기준 재계산 <b className="num">{m.ownerSofRecalculatedCents != null ? usd(m.ownerSofRecalculatedCents) : '—'}</b></span>
        <span>우리 SOF 기준 재계산 <b className="num">{m.ourSofRecalculatedCents != null ? usd(m.ourSofRecalculatedCents) : '—'}</b></span>
        {m.diffCents != null && <b>{moneyDiff(m.diffCents)}</b>}
        {m.ourSofRecalculatedCents == null && <span className="c-amber">우리 SOF로 계산하지 못함{m.ourReason ? `: ${m.ourReason}` : ''}</span>}
        {late.size > 0 && <St tone="warn">청구 접수 뒤 입력 {late.size}줄</St>}
      </OurSofMoney>
      <DataTable className="dt">
        <thead><tr><th>사건</th><th>선주 SOF</th><th>우리 SOF</th><th className="r">우리 기록 차이</th></tr></thead>
        <tbody>{orderEvents(d.events).map(e => {
          const oneSided = !e.owner.length || !e.ours.length;
          return <tr key={e.code} className={oneSided ? 'muted' : ''}>
              <td className={oneSided ? '' : 'strong'}>{EVENT_LABELS[e.code] ?? e.code}</td>
              <td><span className="num">{e.owner.map(t => timeText(t)).join(', ') || '—'}</span></td>
              <td><span className="num">{e.ours.map(t => timeText(t)).join(', ') || '—'}</span> {e.lineIds.some(id => late.has(id)) && <Late />}</td>
              <td className="r num"><span className={e.diffMinutes ? 'c-amber strong' : ''}>{diffText(e.diffMinutes)}</span></td>
            </tr>;
        })}</tbody>
      </DataTable>
      <OurSofStops>
        <DataTable className="dt">
          <thead><tr><th>선주 SOF 대기 · 중단</th><th>우리 SOF 대기 · 중단</th></tr></thead>
          <tbody>{pairStops(d.ownerStops, d.ourStops).map((p, i) => <tr key={i}>
              <td className="small">{p.owner ? stopText(p.owner) : <span className="c-amber">선주 SOF에 없음</span>}</td>
              <td className="small">{p.ours.length ? p.ours.map(s => <div key={s.lineId}>{stopText(s)} {late.has(s.lineId) && <Late />}</div>) : <span className="c-amber">우리 기록 없음</span>}</td>
            </tr>)}
            {!d.ownerStops.length && !d.ourStops.length && <tr><td colSpan={2} className="small muted">양쪽 다 대기 · 중단이 없습니다.</td></tr>}
          </tbody>
        </DataTable>
      </OurSofStops>
    </Panel>;
}
export default OurSofPanel;
const OurSofMoney = styled.div`
  display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center; padding: 10px 14px;
  border-bottom: 1px solid var(--line-2);
`;
const OurSofStops = styled.div`
  border-top: 1px solid var(--line-2);
  & table { table-layout: fixed; }
`;
