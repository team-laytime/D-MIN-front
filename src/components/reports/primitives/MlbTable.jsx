import styled from "@emotion/styled";
const MlbTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: calc(12px * var(--fs));

  & th {
    padding: 4px 6px;
    border: 1px solid var(--line-2);
    text-align: left;
    vertical-align: top;
  }
  & td {
    padding: 4px 6px;
    border: 1px solid var(--line-2);
    text-align: left;
    vertical-align: top;
  }
  & td.num {
    white-space: nowrap;
  }
  & th {
    background: var(--bg-3);
    color: var(--fg-2);
    font-weight: 500;
  }
`;
export default MlbTable;
