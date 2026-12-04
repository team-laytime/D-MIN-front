import styled from "@emotion/styled";
const MailHead = styled.dl`
  display: grid;
  grid-template-columns: 64px 1fr;
  gap: 4px 8px;
  margin: 0 0 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);

  & dt {
    color: var(--fg-3);
  }
  & dd {
    margin: 0;
  }
`;
export default MailHead;
