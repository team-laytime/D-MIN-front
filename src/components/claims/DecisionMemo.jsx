import styled from "@emotion/styled";
import { AI_WAIT } from "../../utils/aiWriting.js";
import AiWriting from "../common/AiWriting.jsx";
import { AiFreshTag, TypeIn } from "../common/AiFresh.jsx";
import { useAiArrival } from "../../hooks/useAiArrival.js";
import { AiFreshAnimation } from "../../styles/animations.js";
import { decisionMemoCaption, shortTimeline, usd, timeText } from "../../utils/demurrage.js";

// 지급 결정 메모(합의 · 지급 창, 금액 칸 위). 보여 주기만 하고 저장하지 않는다(근거는 처리 기록에 다 남음).
// timeline · checks는 화면이 바로 만들고(금액을 고치면 확인 줄이 바로 바뀜), memo는 서버 답(null · {loading} · {failed} · {paragraph, source, reason, risks})
function DecisionMemo({
  timeline,
  memo,
  checks,
  prepPending
}) {
  const caption = decisionMemoCaption(memo, prepPending);
  const arrived = useAiArrival(memo?.loading);
  return <Memo aria-label="지급 결정 메모" className={arrived && memo?.paragraph ? 'ai-fresh' : ''}>
      <h4>지급 결정 메모 <AiFreshTag on={memo?.paragraph ? arrived : 0} /></h4>
      <dl>
        <dt>경과</dt>
        <dd>
          {timeline.length === 0 && <span className={"faint"}>금액 기록 없음</span>}
          {shortTimeline(timeline).map((t, i) => t.skipped ? <div key={i} className={"faint"}>… 앞 기록 {t.skipped}건(처리 기록 표에 모두 있음)</div> : <div key={i}>{t.label} <b className={"num"}>{usd(t.cents)}</b>{t.at && <span className={"faint num"}> ({timeText(t.at).slice(5, 10)})</span>}</div>)}
          {memo?.loading && <AiWriting text="AI가 경과 문단을 쓰는 중입니다" note={AI_WAIT.memo} />}
          {memo?.failed && <div className={"faint"}>메모를 불러오지 못했습니다. 아래 금액 확인은 그대로 볼 수 있습니다</div>}
          {memo?.paragraph && <p><TypeIn text={memo.paragraph} token={arrived} /></p>}
          {caption && <div className={"faint tiny"}>{caption}</div>}
        </dd>
        {memo?.risks?.length > 0 && <>
            <dt>남은 위험</dt>
            <dd><ul>{memo.risks.map((r, i) => <li key={i}>{r.text}</li>)}</ul></dd>
          </>}
        {checks.length > 0 && <>
            <dt>금액 확인</dt>
            <dd>{checks.map(c => <span key={c.text} className={c.ok ? 'c-green' : 'c-amber'}>{c.ok ? '✓' : '!'} {c.text}</span>)}</dd>
          </>}
      </dl>
      <div className={"faint tiny"}>금액은 지금 계산 기준입니다</div>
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
