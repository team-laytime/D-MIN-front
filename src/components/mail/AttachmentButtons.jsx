import styled from "@emotion/styled";
import { Icon } from "@blueprintjs/core";
function AttachmentButtons({
  files,
  onOpen
}) {
  return files.map(f => <MailFile type="button" key={f.name} className={"ml-file"} onClick={() => onOpen(f)} title="첨부 열어 보기">
      <Icon icon={f.kind === 'report' ? 'document' : 'th'} size={12} />{f.name}
    </MailFile>);
}
export default AttachmentButtons;
const MailFile = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg);
  font: calc(12px * var(--fs)) var(--sans);
  cursor: pointer;

  &:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  &.static {
    cursor: default;
  }
`;
