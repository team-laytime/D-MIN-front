import styled from "@emotion/styled";
import Chip from "../common/Chip.jsx";
import Panel from "../common/Panel.jsx";
import { Button } from "@blueprintjs/core";
import { canPickOption, negotiationReasonLabel, usd, vsCounterLabel } from "../../utils/demurrage.js";

const STANCE = { ACCEPTED: '받아들임', REJECTED: '거부', NOT_MENTIONED: '언급 없음' };
const FACT = { CONFIRMED: '선주 말이 맞음(확인)', REFUTED: '선주 말이 틀림(확인)', UNCHECKED: '확인 못 함', NONE: null };

// 선주 회신 뒤 협상 준비(서버 negotiationPrep). 금액은 엔진 시나리오 값, 글만 AI. 제시안은 제안일 뿐이고 고르면 시나리오 · 의견 메일 창으로 이어진다
function NegotiationPrepPanel({
  prep,
  pollExpired,
  onPick,
  stage
}) {
  if (!prep) return null;
  const title = "협상 준비";
  if (prep.superseded) return <Panel code="NEGO" title={title} pad><span className={"faint"}>이 회신에는 이미 다시 제시했습니다</span></Panel>;
  if (prep.status === 'PENDING') return <Panel code="NEGO" title={title} pad>
      <span className={"faint"}>{pollExpired ? '오래 걸립니다. 새로고침해 주세요' : '선주 회신을 읽고 제시안을 준비하는 중입니다'}</span>
    </Panel>;
  if (prep.status !== 'READY') return <Panel code="NEGO" title={title} pad>
      <span className={"faint"}>{negotiationReasonLabel(prep.reason)}. 직접 시나리오를 골라 진행하면 됩니다</span>
    </Panel>;
  return <Panel code="NEGO" title={title} desc="AI가 선주 회신을 읽고 쟁점별 입장과 다음 제시안을 냈습니다. 금액은 엔진 계산입니다" pad>
      {prep.handoff && <Warn>{prep.handoff}</Warn>}
      {prep.replySummary && <Block><h4>회신 요약</h4><div>{prep.replySummary}</div></Block>}
      {prep.options?.length > 0 && !canPickOption(stage) && <Block><span className={"faint tiny"}>협상이 끝난 단계라 제시안은 숨겼습니다. 아래는 마지막 회신 때의 기록입니다</span></Block>}
      {prep.options?.length > 0 && canPickOption(stage) && <Block>
          <h4>제시안</h4>
          <Cards>{prep.options.map((o, i) => <li key={i}>
                <Row>
                  <strong className={"grow"}>{o.label}</strong>
                  {o.strongConceded && <Chip className={"chip red"}>강한 근거 포기</Chip>}
                  {vsCounterLabel(o.vsCounter) && <Chip className={"chip amber"}>{vsCounterLabel(o.vsCounter)}</Chip>}
                  <span className={"num c-accent"}>{usd(o.amountCents)}</span>
                </Row>
                <div className={"faint tiny"}>{o.concedeLabels?.length > 0 ? `더 양보: ${o.concedeLabels.join(' · ')}` : '지난 제시 그대로 유지'}</div>
                {o.why && <div className={"tiny"}>{o.why}</div>}
                <Button size="small" variant="minimal" text="이 안으로 의견 메일 쓰기" onClick={() => onPick(o)} />
              </li>)}</Cards>
        </Block>}
      {prep.issues?.length > 0 && <details>
          <summary className={"tiny"}>쟁점별 선주 입장 {prep.issues.length}</summary>
          <Cards>{prep.issues.map(q => <li key={q.id}>
                <Row>
                  <span className={"grow"}>{q.label}</span>
                  {STANCE[q.stance] && <Chip className={"chip"}>{STANCE[q.stance]}</Chip>}
                  {FACT[q.newFact] && <span className={"faint tiny"}>{FACT[q.newFact]}</span>}
                </Row>
                {q.quote && <div className={"faint tiny"}>“{q.quote}”</div>}
                {q.note && <div className={"tiny"}>{q.note}</div>}
              </li>)}</Cards>
        </details>}
      {prep.toolsUsed?.length > 0 && <details>
          <summary className={"tiny"}>AI가 확인한 것</summary>
          <div className={"faint tiny"}>{prep.toolsUsed.join(' → ')}</div>
        </details>}
    </Panel>;
}
export default NegotiationPrepPanel;
const Warn = styled.div`
  margin-bottom: 10px;
  padding: 8px 10px;
  border: 1px solid var(--red, #c33);
  border-radius: 6px;
`;
const Block = styled.div`
  margin-bottom: 12px;

  & h4 {
    margin: 0 0 4px;
    font-size: calc(12px * var(--fs));
    color: var(--fg-2);
  }
`;
const Cards = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    padding: 6px 0;
    border-bottom: 1px solid var(--line);
  }
`;
const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  & .grow {
    margin-right: auto;
  }
`;
