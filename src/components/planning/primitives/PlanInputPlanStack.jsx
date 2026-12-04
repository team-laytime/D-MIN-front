import styled from "@emotion/styled";
const PlanInputPlanStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  & > * {
    flex-shrink: 0;
  }
  html:root:not([data-theme='light']) & input {
    color-scheme: dark;
  }
  & input::-webkit-calendar-picker-indicator {
    opacity: 0.65;
    cursor: pointer;
    margin: 0;
    padding: 2px;
  }
  & .stat-value.c-green {
    color: var(--green);
  }
  & .dt td.c-green {
    color: var(--green);
  }
  & .stat-value.c-amber {
    color: var(--amber);
  }
  & .dt td.c-amber {
    color: var(--amber);
  }
  & .stat-value.c-red {
    color: var(--red);
  }
  & .dt td.c-red {
    color: var(--red);
  }
  & .dt td.c-blue {
    color: var(--blue);
  }
  & .dt td.muted {
    color: var(--fg-2);
  }
  & .dt td.faint {
    color: var(--fg-3);
  }
  & .pi-scroll {
    max-height: calc(100vh - 230px);
  }
`;
export default PlanInputPlanStack;
