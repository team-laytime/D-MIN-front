import { useState } from "react";
import styled from "@emotion/styled";
import Chip from "../common/Chip.jsx";
import Panel from "../common/Panel.jsx";
import AiWriting from "../common/AiWriting.jsx";
import { AiFreshTag, AiPanel, TypeIn } from "../common/AiFresh.jsx";
import { Button } from "@blueprintjs/core";
import { useAiArrival } from "../../hooks/useAiArrival.js";
import { AI_WAIT } from "../../utils/aiWriting.js";
import { canPickOption, canRetryPrep, issueStatusLabel, negotiationReasonLabel, toolsText, usd, vsCounterLabel } from "../../utils/demurrage.js";

const STANCE = { ACCEPTED: ['받아들임', 'green'], REJECTED: ['거부', 'red'], NOT_MENTIONED: ['언급 없음', ''] };
const FACT = { CONFIRMED: '선주 말이 맞음(확인)', REFUTED: '선주 말이 틀림(확인)', UNCHECKED: '확인 못 함', NONE: null };

// 선주 회신 뒤 협상 준비(서버 negotiationPrep). 금액은 엔진 시나리오 값, 글만 AI. 제시안은 제안일 뿐이고 고르면 시나리오 · 의견 메일 창으로 이어진다.
// 읽는 순서 = 판단 순서: 선주가 뭐라 했나(요약) → 확인 필요 → 다음에 무엇을 제시할까(AI 추천 순) → 쟁점별 근거.
// 「이 안으로 의견 메일 쓰기」는 처리 상태의 「선주에게 의견 보냄」과 같은 창을 열어 같은 모양(작은 주황 테두리)
// 역제안 수락 안(acceptCounter, 금액 = 선주 역제안액)은 「이 금액으로 합의」로 「합의」 창을 연다
function NegotiationPrepPanel({
  prep,
  pollExpired,
  onPick,
  onAccept,
  onRetry,
  onRecheck,
  stage,
  sentOfferCents
}) {
  const arrived = useAiArrival(prep?.status === 'PENDING' && !prep?.superseded);
  const [retrying, setRetrying] = useState(false);
  const [retryErr, setRetryErr] = useState(null);
  if (!prep) return null;
  const title = "협상 준비";
  // 이미 다시 제시한 회신: 그때 AI가 낸 내용은 그대로 보여 주되(무엇을 보고 제시했는지 남김) 고르는 버튼은 숨긴다
  const answered = Boolean(prep.superseded);
  if (answered && prep.status !== 'READY') return <Panel code="NEGO" title={title} pad><span className={"faint"}>이 회신에는 이미 다시 제시했습니다</span></Panel>;
  if (prep.status === 'PENDING') return <Panel code="NEGO" title={title} pad>
      <AiWriting text="AI가 선주 회신을 읽고 제시안을 준비하는 중입니다" note={AI_WAIT.negotiation} slow={pollExpired} action={onRecheck && <Button size="small" variant="outlined" intent="primary" text="다시 확인" onClick={onRecheck} />} />
    </Panel>;
  // AI 실패면 「다시 시도」(브리핑 「다시 시도」와 같은 작은 주황 테두리 버튼)
  const retry = async () => {
    setRetrying(true);
    setRetryErr(null);
    try {
      await onRetry();
    } catch (x) {
      setRetryErr(x.message);
    } finally {
      setRetrying(false);
    }
  };
  if (prep.status !== 'READY') return <Panel code="NEGO" title={title} actions={onRetry && canRetryPrep(prep) ? <Button size="small" variant="outlined" intent="primary" text="다시 시도" loading={retrying} onClick={retry} /> : null} pad>
      <span className={"faint"}>{negotiationReasonLabel(prep.reason)}. {canRetryPrep(prep) ? '다시 시도하거나 직접' : '직접'} 시나리오를 골라 진행하면 됩니다</span>
      {retryErr && <div className={"tiny c-red"}>{retryErr}</div>}
    </Panel>;
  const pickable = canPickOption(stage) && !answered;
  const tools = toolsText(prep.toolsUsed);
  return <AiPanel code="NEGO" title={title} desc="AI가 선주 회신을 읽고 쟁점별 입장과 다음 제시안을 냈습니다. 금액은 엔진 계산입니다" actions={<AiFreshTag on={arrived} />} className={arrived ? 'ai-fresh' : ''} pad>
      {answered && <Answered role="note">이 회신에는 이미 다시 제시했습니다{sentOfferCents != null && <> — 보낸 제시 <b className={"num"}>{usd(sentOfferCents)}</b></>}. 아래는 그 회신을 읽고 AI가 냈던 내용입니다</Answered>}
      {prep.replySummary && <Lead>
          <h4>선주 회신 요약</h4>
          <p><TypeIn text={prep.replySummary} token={arrived} /></p>
        </Lead>}
      {prep.handoff && <Caution role="note"><Chip className={"chip amber"}>확인 필요</Chip><span>{prep.handoff}</span></Caution>}
      {prep.options?.length > 0 && !canPickOption(stage) && <Section><span className={"faint tiny"}>협상이 끝난 단계라 제시안은 숨겼습니다. 아래는 마지막 회신 때의 기록입니다</span></Section>}
      {prep.options?.length > 0 && canPickOption(stage) && <Section>
          <h4>다음 제시안 <span className={"faint"}>AI가 추천하는 순서</span></h4>
          <Options>{prep.options.map((o, i) => <li key={i}>
                <OptHead>
                  <Rank className={"num"}>{i + 1}</Rank>
                  <strong>{o.label}</strong>
                  {i === 0 && <Chip className={"chip accent"}>AI 1순위</Chip>}
                  {o.fullClaim && <Chip className={"chip red"}>선주 청구 전액</Chip>}
                  {o.strongConceded && <Chip className={"chip red"}>강한 근거 포기</Chip>}
                  {!o.acceptCounter && vsCounterLabel(o.vsCounter) && <Chip className={"chip amber"}>{vsCounterLabel(o.vsCounter)}</Chip>}
                  <Amount className={"num c-accent"}>{usd(o.amountCents)}</Amount>
                </OptHead>
                <OptBody>
                  <div className={"faint tiny"}>{o.acceptCounter ? '선주 역제안액 그대로 합의' : o.concedeLabels?.length > 0 ? `더 양보: ${o.concedeLabels.join(' · ')}` : '지난 제시 그대로 유지'}</div>
                  {o.why && <p>{o.why}</p>}
                  {pickable && (o.acceptCounter
                    ? <Button size="small" intent="primary" variant="outlined" text="이 금액으로 합의" onClick={() => onAccept(o)} />
                    : <Button size="small" intent="primary" variant="outlined" text="이 안으로 의견 메일 쓰기" onClick={() => onPick(o)} />)}
                </OptBody>
              </li>)}</Options>
        </Section>}
      {prep.issues?.length > 0 && <Section>
          <h4>쟁점별 선주 입장</h4>
          <Issues>{prep.issues.map(q => <li key={q.id}>
                <IssueHead>
                  <span className={"grow"}>{q.label}</span>
                  {issueStatusLabel(q.status) && <Chip className={`chip ${q.status === 'NOT_CLAIMED' ? 'amber' : ''}`}>{issueStatusLabel(q.status)}</Chip>}
                  {STANCE[q.stance] && <Chip className={`chip ${STANCE[q.stance][1]}`}>{STANCE[q.stance][0]}</Chip>}
                  {FACT[q.newFact] && <span className={"faint tiny"}>{FACT[q.newFact]}</span>}
                </IssueHead>
                {q.quote && <div className={"faint tiny"}>“{q.quote}”</div>}
                {q.note && <div className={"tiny"}>{q.note}</div>}
              </li>)}</Issues>
        </Section>}
      {tools && <div className={"faint tiny"}>AI가 확인한 것: {tools}</div>}
    </AiPanel>;
}
export default NegotiationPrepPanel;
const Answered = styled.div`
  margin-bottom: 12px;
  padding: 6px 10px;
  background: var(--bg-1);
  border: 1px solid var(--line);
  color: var(--fg-2);
  font-size: calc(12.5px * var(--fs));
`;
const Lead = styled.div`
  margin-bottom: 12px;

  & h4 {
    margin: 0 0 4px;
    font-size: calc(12px * var(--fs));
    color: var(--fg-2);
  }
  & p {
    margin: 0;
    font-size: calc(14px * var(--fs));
    line-height: 1.55;
  }
`;
const Caution = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 14px;
  padding: 6px 10px;
  border-left: 3px solid var(--amber);
  background: color-mix(in srgb, var(--amber) 7%, transparent);
  font-size: calc(12.5px * var(--fs));
`;
const Section = styled.div`
  margin-bottom: 14px;

  & > h4 {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 0 0 6px;
    font-size: calc(12px * var(--fs));
    color: var(--fg-2);
  }
  & > h4 span {
    font-weight: normal;
    font-size: calc(11px * var(--fs));
  }
`;
const Options = styled.ol`
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    padding: 8px 10px;
    border: 1px solid var(--line);
    border-radius: 4px;
  }
  & > li:first-of-type {
    border-color: var(--line-3);
  }
`;
const OptHead = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;
const Rank = styled.span`
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--line);
  font-size: calc(11px * var(--fs));
`;
const Amount = styled.span`
  margin-left: auto;
  font-size: calc(15px * var(--fs));
`;
const OptBody = styled.div`
  display: grid;
  gap: 4px;
  justify-items: start;
  padding-left: 26px;
  margin-top: 2px;

  & p {
    margin: 0;
    font-size: calc(12.5px * var(--fs));
  }
`;
const Issues = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    display: grid;
    gap: 2px;
    padding: 6px 0;
    border-bottom: 1px solid var(--line);
  }
  & > li:last-of-type {
    border-bottom: 0;
  }
`;
const IssueHead = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  & .grow {
    margin-right: auto;
  }
`;
