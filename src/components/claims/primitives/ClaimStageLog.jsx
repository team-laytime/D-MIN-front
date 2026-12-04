import DataTable from "../../common/DataTable.jsx";
import styled from "@emotion/styled";
const ClaimStageLog = styled(DataTable)`
  border-top: 1px solid var(--line);

  & {
    table-layout: fixed;
    width: 100%;
  }
  & col.dm-c-at {
    width: 120px;
  }
  & col.dm-c-by {
    width: 110px;
  }
  & col.dm-c-act {
    width: 160px;
  }
  & col.dm-c-amt {
    width: 160px;
  }
  & td {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  & col.dm-c-fix {
    width: 64px;
  }
  & tr.dm-voided td:not(.dm-acts) {
    color: var(--fg-3);
    text-decoration: line-through;
  }
`;
export default ClaimStageLog;
