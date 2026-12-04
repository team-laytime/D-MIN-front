import styled from "@emotion/styled";
const HomeGantt = styled.section`
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line-2);
  background: var(--bg-2);

  & > .gt-legend {
    flex: none;
  }
  & .gt {
    --gt-lane: 28px;
    --gt-label: 84px;
    font-size: calc(12px * var(--fs));
  }
  & .gt-code {
    font-size: calc(12px * var(--fs));
  }
  & .gt-pier {
    height: 22px;
    font-size: calc(12px * var(--fs));
  }
  & .gt-tick {
    font-size: calc(10.5px * var(--fs));
  }
  & .gt-wait {
    z-index: 0;
    opacity: 0.55;
  }
  & .gt-wait em {
    z-index: 1;
    opacity: 1;
  }
  & .gt-bar {
    z-index: 2;
    top: 3px;
    bottom: 3px;
    padding: 0 5px;
    border-radius: 3px;
    background: var(--bg-3);
    font: 600 calc(11.5px * var(--fs)) var(--sans);
    line-height: 1;
    box-shadow: 0 0 0 2px var(--bg-2);
  }
  & .gt-bar.dem {
    background: var(--dem-bg);
  }
  & .gt-bar.night {
    background: color-mix(in srgb, var(--amber) 22%, var(--bg-3));
  }
  & .gt-bar-t {
    height: 100%;
  }
  & .gt-tag {
    font-size: calc(9.5px * var(--fs));
  }
  & .gt-bar.active {
    z-index: 4;
  }
  & .gt-bar:hover {
    z-index: 4;
  }
  & .gt {
    --gt-label: 128px;
  }
  & .gt-lane.hl .gt-label {
    background: var(--accent-wash);
    color: var(--fg);
  }
  & .gt-lane.hl .gt-code {
    color: var(--accent);
    font-weight: 700;
  }
  & .gt-lane.hl .gt-track {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }
  & .gt-bar {
    --gt-base: var(--bg-3);
    background: var(--gt-base);
  }
  & .gt-bar.night {
    --gt-base: color-mix(in srgb, var(--amber) 22%, var(--bg-3));
  }
  & .gt-wait-dem {
    z-index: 1;
  }
`;
export default HomeGantt;
