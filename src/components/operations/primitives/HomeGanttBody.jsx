import styled from "@emotion/styled";
const HomeGanttBody = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;

  & .gt-axis {
    position: sticky;
    top: 0;
    z-index: 4;
    background: var(--bg-2);
  }
`;
export default HomeGanttBody;
