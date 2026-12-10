import styled from "@emotion/styled";
import { AI_WAIT } from "../../utils/aiWriting.js";
import AiWriting from "../common/AiWriting.jsx";
import { useTypeIn } from "../../hooks/useAiArrival.js";
import { AiFreshAnimation } from "../../styles/animations.js";
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup, Tag, TextArea } from "@blueprintjs/core";

/**
 * 「선주에게 의견 보냄」: 우리 제안액과 함께 선주에게 보낼 메일을 쓴다. 받는 사람 · 제목은 이 청구를 보낸 선주 메일에서, 본문은 제안액으로
 * 채워 두고(본문을 고치기 전까지는 제안액을 바꾸면 같이 바뀜) 보낸 내용을 처리 기록에 남긴다. 시연이라 실제로 보내지는 않는다.
 * 「AI로 본문 쓰기」(서버 모드에서만, 받은 뒤에는 「다시 쓰기」, draftMail): 숫자 · 쟁점 표는 서버 규칙, 설명 문단은 AI로 본문을 채운다. 출처는 draftLabel.
 */
function OfferMailDialog({
  amount,
  setAmount,
  amountOk,
  warn,
  mail,
  setMail,
  bodyText,
  draftMail,
  drafting,
  draftLabel,
  draftToken,
  draftNote,
  notFound,
  instruction,
  setInstruction,
  draftStale,
  busy,
  err,
  onSubmit,
  onClose
}) {
  const set = key => e => setMail(m => ({ ...m, [key]: e.target.value }));
  // AI 초안이 도착하면 본문을 한 번 한 글자씩 채운다(채우는 동안은 고칠 수 없음)
  const typed = useTypeIn(bodyText, draftToken);
  const typing = typed !== bodyText;
  const ready = amountOk && !draftStale && /\S+@\S+\.\S+/.test(mail.to.trim()) && mail.subject.trim() && bodyText.trim();
  return <WideDialog isOpen onClose={busy ? undefined : onClose} title="선주에게 의견 메일 보내기" icon="send-message">
      <form onSubmit={onSubmit}>
        <DialogBody>
          <p className="small muted">제시액과 근거를 선주에게 보내고, 보낸 메일을 처리 기록에 남깁니다. 시연이라 실제 메일은 나가지 않습니다.</p>
          <FormGroup label="제시액(USD)" labelFor="om-amount" helperText={warn} intent={warn && !amountOk ? 'danger' : warn ? 'warning' : 'none'}>
            <InputGroup id="om-amount" className="num" value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" autoFocus />
          </FormGroup>
          <Row>
            <FormGroup label="받는 사람" labelFor="om-to"><InputGroup id="om-to" value={mail.to} placeholder="예: claims@owner.example" onChange={set('to')} /></FormGroup>
            <FormGroup label="제목" labelFor="om-subj"><InputGroup id="om-subj" value={mail.subject} onChange={set('subject')} /></FormGroup>
          </Row>
          <FormGroup label={<BodyLabel>
                본문
                {draftMail && <Button icon="predictive-analysis" loading={drafting} disabled={!amountOk || busy} onClick={draftMail} {...(draftToken ? { small: true, outlined: true, text: '다시 쓰기' } : { intent: 'primary', text: 'AI로 본문 쓰기' })} />}
                {draftLabel && <Tag minimal>{draftLabel}</Tag>}
              </BodyLabel>} labelFor="om-body">
            {draftMail && !draftToken && !drafting && <p className="small muted">지금 본문은 숫자와 표만 넣은 기본 문안입니다. 「AI로 본문 쓰기」를 누르면 쟁점 설명과 회신에 답하는 문단을 넣어 다시 씁니다({AI_WAIT.mailDraft.split('.')[0]}).</p>}
            {draftMail && <FormGroup label="AI에게 요청" labelFor="om-ask" helperText={notFound && !drafting ? '받은 자료에서 근거를 찾지 못했습니다.' : undefined} intent={notFound && !drafting ? 'warning' : 'none'}>
                <InputGroup id="om-ask" value={instruction} maxLength={300} placeholder="예: 호스 분리 시각 차이를 근거로 써 줘" onChange={e => setInstruction(e.target.value)} disabled={drafting} />
              </FormGroup>}
            {drafting && <AiWriting text="AI가 본문을 쓰는 중입니다" note={AI_WAIT.mailDraft} />}
            {draftNote && !drafting && <p className="small muted" role="status">{draftNote}.</p>}
            <BodyArea id="om-body" fill rows={11} value={typed} readOnly={typing} className={draftToken ? 'ai-fresh' : ''} key={draftToken ?? 0} onChange={set('body')} />
          </FormGroup>
          {draftStale && <Callout intent="warning" icon="warning-sign">제시액이 AI 초안을 만들 때와 다릅니다. 「다시 쓰기」를 누르거나 본문의 금액을 고쳐 주세요.</Callout>}
          {err && <Callout intent="danger" icon="error">{err}</Callout>}
        </DialogBody>
        <DialogFooter actions={<>
            <Button text="취소" disabled={busy} onClick={onClose} />
            <Button type="submit" intent="primary" icon="send-message" text="보내고 기록" loading={busy} disabled={!ready} />
          </>} />
      </form>
    </WideDialog>;
}
export default OfferMailDialog;
const WideDialog = styled(Dialog)`
  width: 680px;
  max-width: calc(100vw - 32px);
`;
const BodyArea = styled(TextArea)`
  margin-top: 6px;

  &.ai-fresh {
    animation: ${AiFreshAnimation} 1.6s ease-out;
  }
  @media (prefers-reduced-motion: reduce) {
    &.ai-fresh {
      animation: none;
    }
  }
`;
const BodyLabel = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;
const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 10px;
`;
