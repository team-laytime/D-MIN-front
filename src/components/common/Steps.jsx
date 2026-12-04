import styled from "@emotion/styled";
import { PLAN_STEPS } from "../../utils/views/kit.js";
function Steps({
  now
}) {
  return <CommonSteps className={"steps"} aria-label="계획 흐름">
      {PLAN_STEPS.map((s, i) => <span key={s} className={i + 1 === now ? 'on' : i + 1 < now ? 'done' : ''}>
          <b>{String(i + 1).padStart(2, '0')}</b>{s}
        </span>)}
    </CommonSteps>;
}
export default Steps;
const CommonSteps = styled.div`
  display: flex;
  align-items: center;
  gap: 0;
  font-size: calc(11.5px * var(--fs));
  color: var(--fg-3);

  & span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 10px;
    height: 22px;
    border: 1px solid var(--line);
    margin-right: -1px;
    white-space: nowrap;
  }
  & span.on {
    color: var(--accent);
    border-color: var(--accent);
    position: relative;
    z-index: 1;
    background: var(--accent-wash);
  }
  & span.done {
    color: var(--fg-2);
  }
  & b {
    font-family: var(--mono);
    font-weight: 500;
  }
`;
