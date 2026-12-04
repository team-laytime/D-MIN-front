import styled from "@emotion/styled";
const HomeGanttHead = styled.header`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  flex: none;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);

  & .gt-legend {
    margin-left: auto;
    padding: 0;
    border: 0;
  }
`;
export default HomeGanttHead;
