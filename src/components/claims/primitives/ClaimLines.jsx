import DataTable from "../../common/DataTable.jsx";
import styled from "@emotion/styled";
const ClaimLines = styled(DataTable)`
  & tr.dm-guess > td {
    background: var(--red-wash);
  }
  & tr.dm-guess > td:first-child {
    box-shadow: inset 2px 0 0 var(--red);
  }
  & td {
    vertical-align: top;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  & td.dm-nowrap {
    white-space: nowrap;
  }
`;
export default ClaimLines;
