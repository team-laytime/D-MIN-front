import { useState } from "react";
import { Button } from "@blueprintjs/core";
import Chip from "../common/Chip.jsx";
import ClaimList from "./primitives/ClaimList.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import AiWriting from "../common/AiWriting.jsx";
import { AiFreshTag, AiPanel, TypeIn } from "../common/AiFresh.jsx";
import { useAiArrival } from "../../hooks/useAiArrival.js";
import { hoursText, timeText, usd } from "../../utils/demurrage.js";
import { BRIEF_NEEDS_CP, BRIEF_OLD_CP, briefingLine, investigationNote, sourceNote, targetKind } from "../../utils/briefing.js";
import { restartBriefing } from "../../api/demurrage.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";

// 서버 브리핑. C/P를 연결한 뒤 만들어지므로 그 전에는 안내 한 줄. 금액 · 시간 · 순서는 엔진 값, 문장만 AI
function BriefingPanel({
  briefing: b,
  claimId,
  linked,
  waiting
}) {
  const arrived = useAiArrival(b?.status === 'PENDING');
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState(null);
  const again = async () => {
    setAsking(true);
    setErr(null);
    try {
      await restartBriefing(claimId);
    } catch (x) {
      setErr(x.message);
    } finally {
      setAsking(false);
    }
  };
  // 브리핑 뒤 C/P가 바뀌었거나(예전 C/P 기준), C/P는 있는데 브리핑이 없을 때 지금 C/P로 다시 묻는다
  const againButton = text => <Button size="small" variant="outlined" intent="primary" text={text} loading={asking} onClick={again} />;
  const errLine = err && <div className={"tiny c-red"}>{err}</div>;
  if (!b) {
    if (!CLAIM_CONTRACT_SERVER) return null;
    if (!linked) return <Panel code="BRIEF" title="AI 브리핑" pad><span className={"faint"}>{BRIEF_NEEDS_CP}</span></Panel>;
    if (waiting) return <Panel code="BRIEF" title="AI 브리핑" pad><AiWriting text="C/P가 연결되어 AI가 브리핑을 쓰기 시작합니다" /></Panel>;
    return <Panel code="BRIEF" title="AI 브리핑" actions={againButton('AI 브리핑 만들기')} pad><span className={"faint"}>이 청구에는 아직 AI 브리핑이 없습니다</span>{errLine}</Panel>;
  }
  if (b.status === 'PENDING') return <Panel code="BRIEF" title="AI 브리핑" pad><AiWriting text="AI가 청구 메일 · 청구서 · 재계산 쟁점을 읽고 브리핑을 쓰는 중입니다" /></Panel>;
  const changed = b.contractChanged && againButton('바뀐 C/P로 다시 정리');
  const line = briefingLine(b);
  if (line) return <Panel code="BRIEF" title="AI 브리핑" actions={changed || null} pad><span className={"faint"}>{line}</span>{errLine}</Panel>;
  const inv = b.investigation;
  return <AiPanel code="BRIEF" title="AI 브리핑" desc="선주 청구 요약(메일 · 청구서), 먼저 볼 쟁점, 차이 원인 조사입니다" actions={<>{changed}<AiFreshTag on={arrived > 0} /></>} className={arrived ? 'ai-fresh' : ''} pad>
      {b.contractChanged && <OldCp className={"tiny"}>{BRIEF_OLD_CP}</OldCp>}
      {errLine}
      {b.mailSummary?.length > 0 && <BriefBlock>
          <h4>선주 청구 요약</h4>
          <ClaimList>{b.mailSummary.map((s, i) => <li key={i}><TypeIn text={s} token={arrived} /></li>)}</ClaimList>
        </BriefBlock>}
      {b.keyIssues?.length > 0 && <BriefBlock>
          <h4>먼저 볼 쟁점</h4>
          <BriefRows>{b.keyIssues.map(k => <li key={k.id}>
                <BriefRow>
                  <span className={"grow"}>{k.title}</span>
                  {k.strength && <Chip className={`chip ${k.strength === '강' ? 'green' : 'amber'}`}>{k.strength}</Chip>}
                  {k.hours != null && <span className={"num"}>{hoursText(k.hours)}</span>}
                  {k.amountCents != null && <span className={"num c-accent"}>{usd(k.amountCents)}</span>}
                </BriefRow>
                {k.why && <div className={"faint tiny"}>{k.why}</div>}
              </li>)}</BriefRows>
        </BriefBlock>}
      {inv && <BriefBlock>
          <h4>차이 원인 조사</h4>
          {investigationNote(inv.note, inv.targets) && <div className={"faint"}>{investigationNote(inv.note, inv.targets)}</div>}
          <BriefRows>{(inv.targets ?? []).map(t => <li key={t.id}>
                <BriefRow>
                  <span className={"grow"}>{targetKind(t.kind)}</span>
                  {t.handoff && <Chip className={"chip red"}>사람 확인 필요</Chip>}
                  <span className={"faint tiny"}>{timeText(t.start)} ~ {timeText(t.end)} KST</span>
                  {t.hours != null && <span className={"num"}>{hoursText(t.hours)}</span>}
                </BriefRow>
                {t.causes?.length > 0 ? <ClaimList>{t.causes.map((c, i) => <li key={i}>{c.text}</li>)}</ClaimList> : <div className={"faint tiny"}>원인을 찾지 못했습니다</div>}
              </li>)}</BriefRows>
        </BriefBlock>}
      {sourceNote(b.source) && <p className={"faint tiny"}>{sourceNote(b.source)}</p>}
    </AiPanel>;
}
export default BriefingPanel;
const OldCp = styled.div`
  margin-bottom: 10px;
  padding: 6px 10px;
  border-radius: 4px;
  background: var(--bg-1);
  color: var(--fg-2);
`;
const BriefBlock = styled.div`
  margin-bottom: 12px;

  & h4 {
    margin: 0 0 4px;
    font-size: calc(12px * var(--fs));
    color: var(--fg-2);
  }
`;
const BriefRows = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    padding: 6px 0;
    border-bottom: 1px solid var(--line);
  }
`;
const BriefRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  & .grow {
    margin-right: auto;
  }
`;
