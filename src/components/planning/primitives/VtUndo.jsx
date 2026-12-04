import styled from "@emotion/styled";
const VtUndo = styled.button`
  margin-left: 4px;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 3px;
  background: none;
  color: var(--fg-2);
  cursor: pointer;
  vertical-align: middle;

  &:hover {
    background: var(--bg-4);
    color: var(--fg);
  }
`;
export default VtUndo;
