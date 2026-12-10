import styled from "@emotion/styled";
import { AI_WAIT } from "../../utils/aiWriting.js";
import AiWriting from "../common/AiWriting.jsx";
import { AiFreshTag, TypeIn } from "../common/AiFresh.jsx";
import { useAiArrival } from "../../hooks/useAiArrival.js";
import { AiFreshAnimation } from "../../styles/animations.js";
import { decisionMemoCaption, memoMadeLabel, shortTimeline, timelineAmountText, timeText } from "../../utils/demurrage.js";

// 지급 결정 메모(합의 · 지급 창, 금액 칸 위). 서버가 단계마다 한 번 만들어 남기고, 처리 기록의 합의 · 지급 줄에서 다시 연다(saved: 경과 줄 ·
// 금액 확인 없이 그때 메모만). timeline · checks는 화면이 바로 만들고, memo는 서버 답(null · {loading} · {failed} · {paragraph, source, reason, risks, createdAt})
function DecisionMemo({
  timeline,
  memo,
  checks,
  prepPending,
  saved = false
}) {
  const caption = decisionMemoCaption(memo, prepPending);
  const made = memoMadeLabel(memo);
  const arrived = useAiArrival(memo?.loading);
  return <Memo aria-label="지급 결정 메모" className={arrived && memo?.paragraph ? 'ai-fresh' : ''}>
      <h4>지급 결정 메모 {made && <span className={"faint"}>· {made}</span>} <AiFreshTag on={memo?.paragraph ? arrived : 0} /></h4>
      <dl>
        <dt>경과</dt>
        <dd>
          {!saved && timeline.length === 0 && <span className={"faint"}>금액 기록 없음</span>}
          {shortTimeline(timeline).map((t, i) => t.skipped ? <div key={i} className={"faint"}>… 앞 기록 {t.skipped}건(처리 기록 표에 모두 있음)</div> : <div key={i}>{t.label} <b className={"num"}>{timelineAmountText(t)}</b>{t.at && <span className={"faint num"}> ({timeText(t.at).slice(5, 10)})</span>}</div>)}
          {memo?.loading && <AiWriting text="AI가 경과 문단을 쓰는 중입니다" note={AI_WAIT.memo} />}
          {memo?.failed && <div className={"faint"}>{saved ? '이 기록 때 남긴 메모가 없습니다(메모를 남기기 전 기록일 수 있습니다)' : '메모를 불러오지 못했습니다. 아래 금액 확인은 그대로 볼 수 있습니다'}</div>}
          {memo?.paragraph && <p><TypeIn text={memo.paragraph} token={arrived} /></p>}
          {caption && <div className={"faint tiny"}>{caption}</div>}
        </dd>
        {Array.isArray(memo?.risks) && <>
            <dt>남은 위험</dt>
            <dd>{memo.risks.length > 0 ? <ul>{memo.risks.map((r, i) => <li key={i}>{r.text}</li>)}</ul> : <span className={"c-green"}>없음</span>}</dd>
          </>}
        {checks.length > 0 && <>
            <dt>금액 확인</dt>
            <dd>{checks.map(c => <span key={c.text} className={c.ok ? 'c-green' : 'c-amber'}>{c.ok ? '✓' : '!'} {c.text}</span>)}</dd>
          </>}
      </dl>
      {!saved && <div className={"faint tiny"}>금액은 지금 계산 기준입니다</div>}
    </Memo>;
}
export default DecisionMemo;
const Memo = styled.section`
  flex-basis: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line);
  background: var(--bg-2);
  font-size: 12px;

  & h4 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 6px;
    font-size: 12px;
  }
  &.ai-fresh {
    animation: ${AiFreshAnimation} 1.6s ease-out;
  }
  @media (prefers-reduced-motion: reduce) {
    &.ai-fresh {
      animation: none;
    }
  }
  & dl {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: 4px 10px;
    margin: 0 0 4px;
  }
  & dt {
    color: var(--fg-3);
  }
  & dd {
    margin: 0;
  }
  & dd p {
    margin: 4px 0 0;
  }
  & ul {
    margin: 0;
    padding-left: 16px;
  }
  & dd span + span {
    margin-left: 12px;
  }
`;
