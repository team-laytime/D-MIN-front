import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { useEffect, useState } from "react";
import { Button, NonIdealState } from "@blueprintjs/core";
import { compareSof } from "../../api/serverClaim.js";
import { reasonText, timeText, usd } from "../../utils/demurrage.js";
import { SOF_STOPS } from "../../utils/sof.js";
import { Checkbox } from "@blueprintjs/core";
import { diffText, orderEvents, pairStops, diffCodes, stopDiff, EVENT_LABELS } from "../../utils/sofDiff.js";

const TITLE = '우리 SOF 대조';
const NOT_OK = {
  NO_OWNER_SOF: ['선주 SOF가 없습니다', '청구에 SOF 서류를 붙이면 대조할 수 있습니다.'],
  NO_OUR_SOF: ['우리 SOF가 없습니다', '선주 SOF 기간 앞뒤 2일 안에 같은 영문 선박명으로 부두 하역팀이 남긴 기록이 없습니다. 부두 하역팀에 이 입항의 SOF 기록을 요청하세요.'],
  AMBIGUOUS: ['우리 SOF가 여럿입니다', '같은 배가 선주 SOF 기간 앞뒤 2일 안에 두 번 이상 입항해, 어느 기록인지 고르지 않았습니다.']
};
const callText = c => `호출부호 ${c.callSign} · ${c.entryYear}년 ${Number(c.entryCount)}번째 입항`;
const STOP_NAME = { ...SOF_STOPS, SHIFTING: '이동' }; // 선주 SOF에만 있는 이동 구간
const stopName = kind => STOP_NAME[kind] ?? kind;
// 「MM-DD HH:mm ~ MM-DD HH:mm」(timeText는 연도부터라 앞 5자를 뺀다)
const period = s => `${timeText(s.start).slice(5)} ~ ${s.end ? timeText(s.end).slice(5) : '진행 중'}`;
const Reason = ({ s }) => s.reason ? <span className="faint tiny">, {s.reason}</span> : null;
const LATE_TIP = '선주 청구가 접수된 뒤에 넣거나 고친 기록입니다. 협상 근거로는 약합니다.';
const Late = () => <span title={LATE_TIP}><St tone="warn" className="tiny">청구 후 기록</St></span>;
// 우리 기록이 선주 SOF보다 늦으면 주황, 빠르면 파랑(어느 쪽이 유리한지는 사건마다 달라 색은 방향만 나타낸다)
const diffClass = min => (min > 0 ? 'c-amber strong' : min < 0 ? 'c-blue strong' : '');
function moneyDiff(cents) {
  if (cents === 0) return '두 계산이 같음';
  return `우리 SOF로 계산하면 ${usd(Math.abs(cents))} ${cents > 0 ? '더 많음' : '더 적음'}`;
}

/**
 * 선주 SOF(대리점 작성)와 우리 SOF(부두 하역팀 기록)를 대조한다(서버 CLAIM-21). 금액은 같은 청구서 판독 · 수정 · 계약 조건에 SOF만 바꿔 다시 계산한 것이다.
 * 차이는 참고로 보여 주기만 하고 청구를 감액하지 않는다. 청구 접수 뒤에 넣거나 고친 우리 기록은 협상 근거로 약해 따로 표시한다.
 * 탭을 열 때마다 새로 대조하므로 다시 대조 버튼은 불러오기에 실패했을 때만 둔다.
 */
function OurSofPanel({ claimId, picked, onPick, weatherRule }) {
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
  const again = <Button size="small" variant="minimal" icon="refresh" text="다시 불러오기" loading={busy} onClick={load} />;
  if (!res) return <Panel code="OUR-SOF" title={TITLE} pad><p className="small muted">우리 SOF로 다시 계산하는 중…</p></Panel>;
  if (res.error) return <Panel code="OUR-SOF" title={TITLE} actions={again} pad><p className="small c-red" role="alert">{res.error}</p></Panel>;
  const d = res.data;
  if (d.status !== 'OK') {
    const [title, desc] = NOT_OK[d.status] ?? [d.status, ''];
    return <Panel code="OUR-SOF" title={TITLE} pad>
        <NonIdealState icon="search" title={title} description={<>{desc}{d.candidates?.length > 0 && <div className="small">{d.candidates.map(c => `${c.vesselName ?? ''} ${callText(c)}`.trim()).join(', ')}</div>}</>} />
      </Panel>;
  }
  const late = new Set(d.afterClaimLineIds);
  const m = d.money;
  const all = diffCodes(d.events);
  const on = picked ?? all; // 처음엔 시각이 다른 사건 전부 켜짐
  const flip = (code, yes) => onPick(yes ? [...on, code] : on.filter(c => c !== code), all);
  return <Panel code="OUR-SOF" title={TITLE} desc={`${d.call.vesselName}, ${callText(d.call)}. 차이는 참고용이며 청구액에 자동으로 반영되지 않습니다`}>
      <OurSofMoney className="small">
        <span>선주 SOF로 계산한 재계산액 <b className="num">{m.ownerSofRecalculatedCents != null ? usd(m.ownerSofRecalculatedCents) : '—'}</b></span>
        <span>우리 SOF로 계산하면 <b className="num">{m.ourSofRecalculatedCents != null ? usd(m.ourSofRecalculatedCents) : '—'}</b></span>
        {m.diffCents != null && <b>{moneyDiff(m.diffCents)}</b>}
        {m.ourSofRecalculatedCents == null && <span className="c-amber">우리 SOF로 계산하지 못함{m.ourReason ? ` — ${reasonText(m.ourReason)}` : ''}</span>}
        {late.size > 0 && <span title={LATE_TIP}><St tone="warn">청구 후 기록 {late.size}줄</St></span>}
      </OurSofMoney>
      {on.length < all.length && <p className="small muted" style={{ margin: 0, padding: '6px 14px' }}>일부만 고르면 대기 · 중단 구간은 선주 SOF 것을 씁니다</p>}
      <OurSofTable className="dt">
        <thead><tr><th className="pick" aria-label="계산에 씀" /><th>사건 <span className="faint tiny">(체크한 차이로 계산 · 메일)</span></th><th>선주 SOF</th><th>우리 SOF</th><th className="r">우리 기록 (선주 SOF 대비)</th></tr></thead>
        <tbody>{orderEvents(d.events).map(e => {
          const oneSided = !e.owner.length || !e.ours.length;
          const name = EVENT_LABELS[e.code] ?? e.code;
          return <tr key={e.code} className={oneSided ? 'muted' : ''}>
              <td className="pick">{all.includes(e.code) && <Checkbox checked={on.includes(e.code)} onChange={ev => flip(e.code, ev.target.checked)} aria-label={`${name} 차이를 계산 · 메일에 씀`} />}</td>
              <td className={oneSided ? '' : 'strong'}>{name}</td>
              <td><span className="num">{e.owner.map(t => timeText(t)).join(', ') || '—'}</span></td>
              <td><span className="num">{e.ours.map(t => timeText(t)).join(', ') || '—'}</span> {e.lineIds.some(id => late.has(id)) && <Late />}</td>
              <td className="r num"><span className={diffClass(e.diffMinutes)}>{oneSided ? '한쪽만 있음' : diffText(e.diffMinutes)}</span></td>
            </tr>;
        })}
          {/* 대기 · 중단: 고르는 칸(choices.our_sof)은 사건 코드만 받아 체크 칸은 비워 둔다 */}
          {pairStops(d.ownerStops, d.ourStops).map((p, i) => {
            const kind = p.owner?.kind ?? p.ours[0].kind;
            const diff = stopDiff(p.owner, p.ours);
            return <tr key={`stop-${i}`} className={diff.text === '한쪽만 있음' ? 'muted' : ''}>
                <td className="pick" />
                <td className={diff.text === '한쪽만 있음' ? '' : 'strong'}>{stopName(kind)}{kind === 'STOP_WEATHER' && weatherRule && <span className="faint tiny"> 계약: {weatherRule}</span>}</td>
                <td>{p.owner ? <><span className="num">{period(p.owner)}</span><Reason s={p.owner} /></> : '—'}</td>
                <td>{p.ours.length ? p.ours.map(s => <div key={s.lineId}>{s.kind !== kind && `${stopName(s.kind)} `}<span className="num">{period(s)}</span><Reason s={s} /> {late.has(s.lineId) && <Late />}</div>) : '—'}</td>
                <td className="r num"><span className={diffClass(diff.min)}>{diff.text}</span></td>
              </tr>;
          })}
        </tbody>
      </OurSofTable>
    </Panel>;
}
export default OurSofPanel;
const OurSofMoney = styled.div`
  display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center; padding: 10px 14px;
  border-bottom: 1px solid var(--line-2);
`;
// 체크 칸은 모든 줄에 같은 폭으로 둔다(차이가 없는 줄은 빈 칸). 라벨은 옆 칸의 보통 글자라 줄 높이 · 글꼴이 같다
const OurSofTable = styled(DataTable)`
  & .pick { width: 36px; padding-right: 0; }
  & .pick .bp6-control { margin: 0; }
`;
