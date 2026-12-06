import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { useEffect, useState } from "react";
import { Button, NonIdealState } from "@blueprintjs/core";
import { compareSof } from "../../api/serverClaim.js";
import { timeText } from "../../utils/demurrage.js";
import { money } from "../../utils/time.js";
import { SOF_STOPS } from "../../utils/sof.js";
import { diffText, EVENT_LABELS } from "../../utils/sofDiff.js";

const NOT_OK = {
  NO_OWNER_SOF: ['선주 SOF가 없습니다', '청구에 SOF 서류를 붙이면 맞대어 볼 수 있습니다.'],
  NO_OUR_SOF: ['우리 SOF가 없습니다', '같은 영문 선박명 · 비슷한 때(선주 SOF 앞뒤 2일)에 부두 하역팀이 남긴 기록이 없습니다.'],
  AMBIGUOUS: ['우리 SOF가 여럿입니다', '같은 배 · 비슷한 때의 입항 건이 둘 이상이라 고르지 않았습니다.']
};
const stopText = s => `${SOF_STOPS[s.kind] ?? s.kind} ${timeText(s.start)} ~ ${s.end ? timeText(s.end) : '진행 중'}${s.reason ? `, ${s.reason}` : ''}`;

/**
 * 선주 SOF(대리점 작성)와 우리 SOF(부두 하역팀 기록)를 맞대어 본다(서버 CLAIM-21). 금액은 같은 청구서 판독 · 수정 · 계약 조건에 SOF만 바꿔 다시 계산한 것이다.
 * 차이는 보여 주기만 하고 청구를 깎지 않는다. 청구 접수 뒤에 넣거나 고친 우리 기록은 협상 근거로 약해 따로 표시한다.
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
  const again = <Button size="small" variant="minimal" icon="refresh" text="다시 맞대기" loading={busy} onClick={load} />;
  if (!res) return <Panel code="OUR-SOF" title="우리 SOF와 맞대기" pad><p className="small muted">우리 SOF로 다시 계산하는 중…</p></Panel>;
  if (res.error) return <Panel code="OUR-SOF" title="우리 SOF와 맞대기" actions={again} pad><p className="small c-red" role="alert">{res.error}</p></Panel>;
  const d = res.data;
  if (d.status !== 'OK') {
    const [title, desc] = NOT_OK[d.status] ?? [d.status, ''];
    return <Panel code="OUR-SOF" title="우리 SOF와 맞대기" actions={again} pad>
        <NonIdealState icon="search" title={title} description={<>{desc}{d.candidates?.length > 0 && <div className="num small">{d.candidates.map(c => `${c.callSign} · ${c.entryYear} · ${c.entryCount}`).join(', ')}</div>}</>} />
      </Panel>;
  }
  const late = new Set(d.afterClaimLineIds);
  const m = d.money;
  return <Panel code="OUR-SOF" title="우리 SOF와 맞대기" desc={`${d.call.vesselName}, 입항 건 ${d.call.callSign} · ${d.call.entryYear} · ${d.call.entryCount}. 차이는 보여 주기만 하고 청구를 깎지 않습니다`} actions={again}>
      <OurSofMoney className="small">
        <span>선주 SOF로 다시 계산 <b className="num">{m.ownerSofRecalculatedCents != null ? money(m.ownerSofRecalculatedCents) : '—'}</b></span>
        <span>우리 SOF로 다시 계산 <b className="num">{m.ourSofRecalculatedCents != null ? money(m.ourSofRecalculatedCents) : '—'}</b></span>
        {m.diffCents != null && <span>차이(우리 − 선주) <b className={`num ${m.diffCents < 0 ? 'c-green' : m.diffCents > 0 ? 'c-red' : ''}`}>{money(m.diffCents)}</b></span>}
        {m.ourSofRecalculatedCents == null && <span className="c-amber">우리 SOF로 계산하지 못함{m.ourReason ? `: ${m.ourReason}` : ''}</span>}
        {late.size > 0 && <St tone="warn">청구 접수 뒤 입력 {late.size}줄</St>}
      </OurSofMoney>
      <DataTable className="dt">
        <thead><tr><th>사건</th><th>선주 SOF</th><th>우리 SOF</th><th className="r">차이(우리 − 선주)</th></tr></thead>
        <tbody>{d.events.map(e => <tr key={e.code} className={e.diffMinutes ? 'sof-diff' : ''}>
            <td className="strong">{EVENT_LABELS[e.code] ?? e.code}</td>
            <td className="num">{e.owner.map(t => timeText(t)).join(', ') || '—'}</td>
            <td className="num">{e.ours.map(t => timeText(t)).join(', ') || '—'}{e.lineIds.some(id => late.has(id)) && <span className="tiny c-amber"> 청구 접수 뒤 입력</span>}</td>
            <td className="r num">{diffText(e.diffMinutes)}</td>
          </tr>)}</tbody>
      </DataTable>
      <OurSofStops className="small">
        <div><b>선주 SOF 대기 · 중단</b>{d.ownerStops.length ? d.ownerStops.map((s, i) => <div key={i}>{stopText(s)}</div>) : <div className="muted">없음</div>}</div>
        <div><b>우리 SOF 대기 · 중단</b>{d.ourStops.length ? d.ourStops.map(s => <div key={s.lineId}>{stopText(s)}{late.has(s.lineId) && <span className="tiny c-amber"> 청구 접수 뒤 입력</span>}</div>) : <div className="muted">없음</div>}</div>
      </OurSofStops>
    </Panel>;
}
export default OurSofPanel;
const OurSofMoney = styled.div`
  display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center; padding: 10px 14px;
  border-bottom: 1px solid var(--line-2);
`;
const OurSofStops = styled.div`
  display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 10px 14px;
  & b { display: block; margin-bottom: 4px; }
`;
