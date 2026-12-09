import Chip from "../common/Chip.jsx";
import ClaimList from "./primitives/ClaimList.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { timeText, STATUS, reasonText, usd, usdWhole, hoursText, portText, sentOfferNote } from "../../utils/demurrage.js";
import St from "../common/St.jsx";
import { Callout } from "@blueprintjs/core";
import Stats from "../common/Stats.jsx";
function Summary({
  run,
  scen
}) {
  const rc = run.reconcile;
  // 대조 불가 결과에는 claimed · recalculated · findings 칸이 없다
  const c = rc.claimed ?? {};
  const r = rc.recalculated ?? {};
  const tz = run.extract?.port_tz ?? 'Asia/Seoul';
  const blocked = run.pipeline.blockers.length > 0 || rc.status === 'ERROR';
  const guesses = run.pipeline.blockers.filter(b => b.startsWith('not confirmed: ')).length;
  const blank = v => blocked ? '—' : v;
  const sent = scen ? sentOfferNote(scen.amount_cents, run.workflow?.offer_cents) : null;
  return <>
      <Panel code="CLAIM" title={`${run.claim_id} · ${run.vessel}`} desc={[run.owner, run.extract?.port ? portText(run.extract.port) + (tz !== 'Asia/Seoul' ? ` (${tz})` : '') : '항구 미상', `접수 ${timeText(run.received_at)}`, !blocked && r.laytime_expiry && `정박 허용시간 끝 ${timeText(r.laytime_expiry)} KST${tz !== 'Asia/Seoul' ? `(현지 ${timeText(r.laytime_expiry, tz)})` : ''}`].filter(Boolean).join(' · ')} actions={<>{run.synthetic && <Chip className={"chip"}>SYNTHETIC</Chip>}<span title={rc.status}><St tone={STATUS[rc.status].tone}>{STATUS[rc.status].label}</St></span></>}>
        {blocked && <ClaimCallout intent="danger" icon="error" title="대조할 수 없어 금액을 표시하지 않습니다" className={"dm-callout"}>
            {run.pipeline.blockers.length > 0 ? <ClaimList className={"dm-list"}>{run.pipeline.blockers.map(b => <li key={b}>{reasonText(b)}</li>)}</ClaimList> : <p className={"tiny"}>대조를 막는 이유는 해결됐습니다. 시연용 화면은 다시 대조하지 않아 금액이 비어 있습니다(서버가 연결되면 다시 계산할 때 대조합니다).</p>}
            {guesses > 0 && <p className={"tiny"}>모델이 근거 없이 채운 값이 {guesses}건 있습니다. 청구 내역에서 그 행의 「값 확인」이나 「값 수정」으로만 풀립니다. 설명만 수정하거나 문서 단위로 확인해서는 풀리지 않습니다.</p>}
          </ClaimCallout>}
        <ClaimSum className={"dm-sum"} items={[{
        label: '선주 청구액',
        value: blank(usd(c.amount_cents)),
        sub: blocked ? '대조 불가' : `사용 ${hoursText(c.used_h)} · 체선 ${hoursText(c.over_h)}`
      }, {
        label: '계약 기준 금액',
        value: blank(usd(r.amount_cents)),
        sub: blocked ? '대조 불가' : `선주 SOF를 계약 조건대로 다시 계산 · 체선 ${hoursText(r.over_h)}`,
        tone: 'accent'
      }, {
        label: '제시 금액(지금 계산)',
        value: blank(scen ? usd(scen.amount_cents) : '…'),
        // 「시나리오」 탭에서 고른 수용 · 감액 주장으로 낸 금액. 우리 계산이 청구서보다 많게 나온 몫(청구서 요율이 C/P보다 낮은 경우 등)은
        // 선주가 청구하지 않았으니 지급액에 넣지 않는다 — 재계산 금액보다 낮은 까닭(엔진 exposure)
        sub: blocked ? '대조 불가' : `${sent ? `${sent} · ` : ''}「제시 금액 정하기」에서 고른 것: 수용 ${scen?.choices.concede.length ?? 0} · 감액 주장 ${scen?.choices.claim_nego.length ?? 0}${scen?.choices.our_sof ? ' · 우리 SOF로 계산' : ''}${scen?.exposure_cents > 0 ? ` · 청구서보다 많게 계산된 ${usdWhole(scen.exposure_cents)} 제외` : ''}`,
        tone: 'green'
      }, {
        label: '차액(청구 − 계약 기준)',
        value: blank(usd(rc.total_diff_cents)),
        sub: blocked ? '대조 불가' : `쟁점 ${(rc.findings ?? []).length}건`
      }]} />
      </Panel>
    </>;
}

// 양식: 엔진이 문서 내용(발행 회사 줄 · 표 머리 · 합계 라벨)으로 맞춘 양식. 검토 시작 전에 확인하고, 틀리면 다른 양식 · 새 양식으로 다시 추출한다.
// 검토를 끝내면 서버가 그 고친 기록으로 양식 기억을 배운다(record_review). 화면에는 form_id · 점수 · 문서 수만 — 지문은 서버 안에만.
export default Summary;
const ClaimCallout = styled(Callout)`
  width: auto;
  margin: 10px 12px;
`;
const ClaimSum = styled(Stats)`
  border: 0;
`;
