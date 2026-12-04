import styled from "@emotion/styled";
const HomeMain = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 440px;
  gap: 8px;
  min-height: 0;

  @media (max-width: 1360px) {
    & {
      grid-template-columns: minmax(0, 1fr) 408px;
    }
  }
  @media (max-height: 820px) {
    & {
      gap: 6px;
    }
  }
  &.map-only {
    grid-template-columns: minmax(0, 1fr);
  }
  &.v4 {
    display: flex;
    gap: 0;
    min-width: 0;
  }
  &.v4 > .home-map-panel {
    flex: 1 1 auto;
    min-width: 0;
  }
  &.side-open .sp {
    width: 440px;
    margin-left: 8px;
  }
  &.side-open .sp-inner {
    transform: none;
    opacity: 1;
  }
  &.v4 > .home-map-panel .home-map-body {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
`;
export default HomeMain;
