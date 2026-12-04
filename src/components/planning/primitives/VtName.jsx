import styled from "@emotion/styled";
const VtName = styled.td`
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  & > span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;
export default VtName;
