import styled from "@emotion/styled";
const PlanStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  & > * {
    flex-shrink: 0;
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
`;
export default PlanStack;
