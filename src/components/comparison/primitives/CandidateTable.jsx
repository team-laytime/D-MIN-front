import DataTable from "../../common/DataTable.jsx";
import { CmpFlashAnimation } from "../../../styles/animations.js";
import styled from "@emotion/styled";
const CandidateTable = styled(DataTable)`
  table-layout: fixed;
  width: 100%;

  & col.cmp-c-label {
    width: 118px;
  }
  & tbody th {
    width: auto;
  }
  & thead th {
    cursor: pointer;
    padding: 9px 10px;
  }
  & td {
    cursor: pointer;
    transition: background 0.12s;
  }
  & td:not(.on):hover {
    background: var(--bg-3);
  }
  & thead th:not(.on):hover {
    background: var(--bg-3);
  }
  :where(&) .stale {
    opacity: 0.4;
  }
  & td.flash {
    animation: ${CmpFlashAnimation} 1.4s ease-out;
  }
  & thead th {
    white-space: normal;
    vertical-align: top;
  }
  & td.cmp-failed {
    cursor: default;
    text-align: center;
    vertical-align: middle;
    color: var(--fg-3);
  }
  & td.cmp-failed:hover {
    background: none;
  }
  & thead th.cmp-failed-h:hover {
    background: none;
  }
  & thead th.cmp-failed-h {
    cursor: default;
    opacity: 0.6;
  }
  & th {
    vertical-align: top;
  }
  & td {
    vertical-align: top;
  }
  & tbody th {
    width: 92px;
    padding: 8px 10px;
    font-size: calc(11px * var(--fs));
    font-weight: 600;
    color: var(--fg-2);
    background: var(--bg-2);
    text-align: left;
    white-space: nowrap;
  }
  & thead th.on {
    background: var(--accent-wash);
  }
  & td.on {
    background: var(--accent-wash);
  }
  & td {
    padding: 8px 10px;
    font-size: calc(12px * var(--fs));
    height: auto;
  }
  :where(&) .cmp-total {
    font-size: calc(15px * var(--fs)) !important;
    font-weight: 600;
  }
`;
export default CandidateTable;
