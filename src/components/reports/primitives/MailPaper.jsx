import styled from "@emotion/styled";
const MailPaper = styled.div`
  --p-fg: #1b2129;
  --p-fg2: #4a5768;
  --p-fg3: #7b8796;
  --p-line: #e2e7ec;
  --p-line2: #cdd5dd;
  --p-head: #f5f7f9;
  --p-accent: #c2410c;
  padding: 22px 26px 28px;
  background: #fff;
  color: var(--p-fg);
  border: 1px solid #d9dee4;
  border-radius: 4px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);

  & .ml-head {
    display: grid;
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 6px 10px;
    margin: 0 0 16px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--p-line);
    font-size: calc(13px * var(--fs));
  }
  & .ml-head dt {
    color: var(--p-fg3);
  }
  & .ml-head dd {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--p-fg);
  }
  & .ml-head dd.strong {
    font-weight: 700;
    font-size: calc(14.5px * var(--fs));
  }
  & .ml-file {
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--p-line2);
    border-radius: 3px;
    background: var(--p-head);
    color: var(--p-fg);
  }
  & .ml-file:hover {
    border-color: var(--p-accent);
    color: var(--p-accent);
  }
  & .ml-preview {
    color: var(--p-fg);
    font: calc(13.5px * var(--fs))/1.75 var(--sans);
  }
  & .mlb {
    gap: 14px;
  }
  & .mlb-table {
    font-size: calc(12.5px * var(--fs));
  }
  & .mlb-table th {
    padding: 6px 9px;
    border: 1px solid var(--p-line2);
    color: var(--p-fg);
  }
  & .mlb-table td {
    padding: 6px 9px;
    border: 1px solid var(--p-line2);
    color: var(--p-fg);
  }
  & .mlb-table th {
    background: var(--p-head);
    color: var(--p-fg2);
    font-weight: 600;
  }
  & .mlb-table .r {
    text-align: right;
  }
  & .mlb-table .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  & .mlb-table.mini td {
    padding: 3px 7px;
    font-size: calc(12px * var(--fs));
  }
  & .mlb-tag {
    margin-left: 6px;
    padding: 0 5px;
    border: 1px solid #b45309;
    border-radius: 2px;
    color: #b45309;
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
  }
  & .mlb-empty {
    color: var(--p-fg3);
  }
  & .mlb-gantt {
    border: 1px solid var(--p-line2);
    background: #fff;
  }
  & .mlb-g-night {
    fill: #1b2129;
    opacity: 0.045;
  }
  & .mlb-g-grid {
    stroke: var(--p-line);
  }
  & .mlb-g-grid.day {
    stroke: var(--p-line2);
  }
  & .mlb-g-row {
    stroke: var(--p-line);
    stroke-width: 1;
  }
  & .mlb-g-tick {
    font: calc(10.5px * var(--fs)) var(--sans);
    fill: var(--p-fg3);
  }
  & .mlb-g-tick.day {
    fill: var(--p-fg);
    font-weight: 600;
  }
  & .mlb-g-label {
    font: 600 calc(11.5px * var(--fs)) var(--sans);
    fill: var(--p-fg);
  }
  & .mlb-g-bar {
    fill: #475569;
    opacity: 1;
  }
  & .mlb-g-bar.dem {
    fill: #b91c1c;
  }
  & .mlb-g-bar-t {
    font: 600 calc(10.5px * var(--fs)) var(--sans);
    fill: #fff;
  }
  & .mlb-table td {
    white-space: nowrap;
  }
  & .mlb-table th {
    white-space: nowrap;
  }
  & .mlb {
    overflow-x: auto;
  }
  & .mlb-more {
    color: var(--p-fg2);
    text-align: center;
  }
  & .mlb-why {
    color: #b45309;
    font-weight: 600;
    white-space: normal !important;
  }
  & .mlb-ship b {
    display: block;
  }
  & .mlb-ship span {
    color: var(--p-fg2);
    font-size: calc(11.5px * var(--fs));
  }
  & .mlb-why {
    min-width: 0;
    width: 40%;
  }
  & .mlb-table td.mlb-ship {
    white-space: normal;
    min-width: 96px;
  }
  & .mlb-table th {
    padding-left: 7px;
    padding-right: 7px;
  }
  & .mlb-table td {
    padding-left: 7px;
    padding-right: 7px;
  }
  & .mlb-table td.mlb-why {
    min-width: 96px;
    width: auto;
    word-break: keep-all;
  }
  & .mlb-table td.mlb-ship {
    min-width: 84px;
  }
  & .mlb-risk td.num {
    white-space: normal;
    min-width: 52px;
  }
  & .mlb-t-band {
    fill: rgba(15, 127, 80, 0.07);
  }
  & .mlb-t-limit {
    stroke: #c2410c;
    stroke-width: 1.6;
    stroke-dasharray: 6 4;
  }
  & .mlb-t-limit-t {
    font: 700 calc(11px * var(--fs)) var(--sans);
    fill: #c2410c;
  }
  & .mlb-t-limit-s {
    font: calc(10px * var(--fs)) var(--sans);
    fill: #7b8796;
  }
  & .mlb-t-line {
    stroke-width: 2;
  }
  & .mlb-t-pt {
    stroke: #fff;
    stroke-width: 1.5;
  }
  & .mlb-t-pt.max {
    fill: #1f5fc4;
  }
  & .mlb-t-pt.min {
    fill: #1f5fc4;
  }
  & .mlb-t-pt-t {
    font: 700 calc(10.5px * var(--fs)) var(--sans);
    fill: #1b2129;
    paint-order: stroke;
    stroke: #fff;
    stroke-width: 3px;
  }
  & .mlb-t-pt-s {
    font-weight: 400;
    fill: #4a5768;
  }
`;
export default MailPaper;
