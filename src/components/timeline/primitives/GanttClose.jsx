import styled from "@emotion/styled";
const GanttClose = styled.button`
  margin-left: auto;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line-2);
  background: var(--bg-3);
  color: var(--fg-2);
  cursor: pointer;

  &:hover {
    background: var(--bg-4);
    color: var(--fg);
  }
`;
export default GanttClose;
