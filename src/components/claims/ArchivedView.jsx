import Panel from "../common/Panel.jsx";
import { timeText, STAGE, usd, STATUS, FINDING } from "../../utils/demurrage.js";
import St from "../common/St.jsx";
import { Callout } from "@blueprintjs/core";
import Stats from "../common/Stats.jsx";
import { PAST_ACTION } from "../../utils/views/ClaimReview.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function ArchivedView({
  run
}) {
  const cx = useCssClassNames([styles]);
  const saved = run.agreed_cents != null ? run.claimed_cents - run.agreed_cents : null;
  return <div className={cx("dm-page")}>
      <Panel code="CLAIM" title={`${run.claim_id} · ${run.vessel ?? '선박 미상'}`} desc={[run.owner, run.port, `접수 ${timeText(run.received_at)}`].filter(Boolean).join(' · ')} actions={<><span className={cx("chip")}>SYNTHETIC</span><St tone={STAGE[run.stage].tone}>{STAGE[run.stage].label}</St></>}>
        <Callout icon="archive" className={cx("dm-callout")}>지난 청구는 요약만 볼 수 있습니다. 시연용 목업에는 이 청구의 청구 내역 · 시나리오 · 의견서 원본이 없습니다(서버가 연결되면 보관된 검토 결과를 엽니다).</Callout>
        <Stats className={cx("dm-sum")} items={[{
        label: '선주 청구액',
        value: usd(run.claimed_cents),
        sub: STATUS[run.status]?.label ?? ''
      }, {
        label: '재계산 금액',
        value: usd(run.recalculated_cents),
        sub: `차액 ${usd(run.claimed_cents - run.recalculated_cents)}`
      }, {
        label: '합의액',
        value: usd(run.agreed_cents),
        sub: run.agreed_at ? `합의일 ${timeText(run.agreed_at).slice(0, 10)}` : '합의 전',
        tone: 'accent'
      }, {
        label: '협상 절감액',
        value: usd(saved),
        sub: saved != null && run.claimed_cents ? `청구액 대비 ${Math.round(saved / run.claimed_cents * 1000) / 10}%` : '합의 전',
        tone: 'green'
      }, {
        label: '지급액',
        value: usd(run.paid_cents),
        sub: run.paid_at ? `지급일 ${timeText(run.paid_at).slice(0, 10)}` : '지급 전'
      }]} />
      </Panel>
      <div className={cx("dm-two")}>
        <Panel code="FINDINGS" title="쟁점" desc="대조에서 찾은 선주 계산과 다른 곳">
          {!run.issues?.length ? <p className={cx("faint dm-pad")}>쟁점이 없습니다.</p> : <ul className={cx("dm-list dm-pad")}>{run.issues.map(k => <li key={k}>{FINDING[k] ?? k}</li>)}</ul>}
        </Panel>
        <Panel code="STAGE" title="처리 기록">
          <table className={cx("dt dm-stage-log")}>
            <colgroup><col className={cx("dm-c-at")} /><col className={cx("dm-c-act")} /><col /><col className={cx("dm-c-amt")} /></colgroup>
            <thead><tr><th>일시</th><th>처리</th><th>메모</th><th className={cx("r")}>금액</th></tr></thead>
            <tbody>{[...run.events].reverse().map((e, i) => <tr key={i}><td className={cx("num")}>{timeText(e.at).slice(0, 10)}</td><td>{PAST_ACTION[e.action] ?? e.action}</td><td className={cx("tiny")}>{e.note ?? ''}</td><td className={cx("r num")}>{e.amount_cents != null ? usd(e.amount_cents) : '—'}</td></tr>)}</tbody>
          </table>
        </Panel>
      </div>
    </div>;
}

// 처리 상태: 접수 → 검토 중 → 협상 중 → 합의 → 지급 완료(+ 보류). 대조 결과와 따로 사람이 진행하는 단계이고, 기록은 덧붙이기만 한다(서버 저장).
// 「선주에게 의견 보냄」은 검토를 끝낸 뒤(양식 줄의 「검토 끝내기」)에만. 금액 기본값: 제안 = 선택한 시나리오 예상 지급액, 역제안 = 청구액, 합의 = 마지막 역제안 · 제안, 지급 = 합의액.
export default withStyles(ArchivedView, [styles]);
