import styled from "@emotion/styled";
const HomeConsole = styled.div`
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-rows: 66px auto minmax(0, 1fr) minmax(176px, 24%);
  grid-template-columns: minmax(0, 1fr);
  /* 11-26 접안 일정 그래프 폭(시간 × 칸)이 화면 폭을 밀어내지 않게 — 그래프는 안에서 가로 스크롤 */
  gap: 8px;
  padding: 10px;
  overflow: hidden;

  & .home-stats .stat {
    padding: 4px 12px;
  }
  & .home-stats .stat-value {
    margin-top: 0;
    font-size: calc(19px * var(--fs));
    line-height: 1.3;
  }
  & .panel-head {
    padding-left: 9px;
    gap: 8px;
    min-height: 32px;
  }
  & .panel-code {
    font-size: calc(9px * var(--fs));
  }
  & .panel-title {
    font-size: calc(12px * var(--fs));
  }
  & .panel-desc {
    font-size: calc(11px * var(--fs));
  }
  & .home-plan-table th {
    height: 24px;
    padding: 0 5px;
    font-size: calc(10px * var(--fs));
  }
  & .home-plan-table td {
    height: 32px;
    padding: 2px 5px;
    font-size: calc(11px * var(--fs));
    white-space: nowrap;
  }
  & .home-plan-table td.num {
    font-size: calc(10.5px * var(--fs));
  }
  & .home-plan-table td .num {
    font-size: calc(10.5px * var(--fs));
  }
  & .dt td.c-red {
    color: var(--red);
  }
  & .dt td.c-green {
    color: var(--green);
  }
  & .dt td.muted {
    color: var(--fg-2);
  }
  & .home-vessel-table th {
    height: 25px;
    font-size: calc(10px * var(--fs));
    padding: 0 7px;
  }
  & .home-vessel-table td {
    height: 27px;
    padding: 2px 7px;
    font-size: calc(11px * var(--fs));
    white-space: nowrap;
  }
  & .home-vessel-table td.num {
    font-size: calc(10px * var(--fs));
  }
  @media (max-height: 820px) {
    & {
      grid-template-rows: 62px auto minmax(0, 1fr) 176px;
      padding: 8px;
      gap: 6px;
    }
  }
  & .panel-actions .home-map-berth {
    position: static;
    transform: none;
    display: inline-block;
    font-size: calc(10px * var(--fs));
  }
  & .home-bdetail-queue th {
    height: 22px;
    font-size: calc(10px * var(--fs));
    padding: 0 5px;
  }
  & .home-bdetail-queue td {
    height: 24px;
    font-size: calc(11px * var(--fs));
    padding: 0 5px;
    white-space: nowrap;
  }
  & {
    grid-template-rows: minmax(0, 1fr) !important;
  }
  & .home-bdetail-queue.v3 {
    width: 100%;
  }
  & .home-bdetail-queue.v3 td {
    height: 30px;
    font-size: calc(11.5px * var(--fs));
    padding: 0 8px;
  }
  & .home-bdetail-queue.v3 th {
    height: 30px;
    font-size: calc(11.5px * var(--fs));
    padding: 0 8px;
  }
`;
export default HomeConsole;
