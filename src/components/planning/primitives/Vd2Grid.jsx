import styled from "@emotion/styled";
const Vd2Grid = styled.table`
  width: 100%;
  border-collapse: collapse;
  border: 1px solid var(--line-2);
  align-self: start;

  & caption {
    caption-side: top;
    text-align: left;
    padding: 0 0 7px;
    font-size: calc(13.5px * var(--fs));
    font-weight: 700;
    color: var(--fg);
  }
  & caption .bp6-icon {
    margin-left: 6px;
    color: var(--fg-3);
    vertical-align: -1px;
  }
  & th {
    height: 40px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & td {
    height: 40px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tr:last-child th {
    border-bottom: 0;
  }
  & tr:last-child td {
    border-bottom: 0;
  }
  & th {
    width: 38%;
    background: var(--bg-3);
    color: var(--fg-2);
    font-weight: 500;
    white-space: nowrap;
    border-right: 1px solid var(--line);
  }
  & td {
    color: var(--fg);
    font-variant-numeric: tabular-nums;
  }
  & td small {
    display: block;
    margin-top: 1px;
    color: var(--amber);
    font-size: calc(11.5px * var(--fs));
  }
  &.locked td small {
    color: var(--fg-3);
  }
  &.locked td {
    padding-top: 6px;
    padding-bottom: 6px;
    word-break: keep-all;
    color: var(--fg-2);
  }
`;
export default Vd2Grid;
