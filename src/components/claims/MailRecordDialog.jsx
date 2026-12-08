import styled from "@emotion/styled";
import { Button, Dialog, DialogBody, DialogFooter, Icon } from "@blueprintjs/core";
import { timeText } from "../../utils/demurrage.js";

/** 처리 기록에 붙은 메일 보기: 선주에게 보낸 의견 메일(mail) 또는 근거로 붙인 받은 선주 메일(owner_mail). */
function MailRecordDialog({
  event,
  onClose
}) {
  const sent = event.mail;
  const got = event.owner_mail;
  return <Dialog isOpen onClose={onClose} title={sent ? '선주에게 보낸 메일' : '받은 선주 메일'} icon="envelope" style={{
    width: 640,
    maxWidth: 'calc(100vw - 32px)'
  }}>
      <DialogBody>
        <Head>
          {sent ? <><dt>받는 사람</dt><dd>{sent.to}</dd><dt>보낸 시각</dt><dd className="num">{timeText(event.at)} · {event.by}</dd><dt>제목</dt><dd className="strong">{sent.subject}</dd></> : <><dt>보낸 사람</dt><dd>{got.from}{got.from_addr && ` <${got.from_addr}>`}</dd><dt>받은 시각</dt><dd className="num">{got.at}</dd><dt>제목</dt><dd className="strong">{got.subject}</dd>
              {got.files.length > 0 && <><dt>첨부</dt><dd>{got.files.map(f => <Button key={f.url} small variant="minimal" icon="paperclip" text={f.name} onClick={() => window.open(f.url, '_blank', 'noopener')} />)}</dd></>}</>}
        </Head>
        <Body>{sent ? sent.body : got.body || '(본문 없음)'}</Body>
        {!sent && <p className="faint tiny"><Icon icon="info-sign" size={11} /> 메일함의 「선주 메일 받기」로 넣은 메일입니다.</p>}
      </DialogBody>
      <DialogFooter actions={<Button text="닫기" onClick={onClose} />} />
    </Dialog>;
}
export default MailRecordDialog;
const Head = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 12px;
  margin: 0 0 10px;

  & dt {
    color: var(--fg-3);
  }
  & dd {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;
const Body = styled.div`
  white-space: pre-wrap;
  padding: 10px 12px;
  border: 1px solid var(--line);
  background: var(--bg);
  max-height: 50vh;
  overflow: auto;
  line-height: 1.6;
`;
