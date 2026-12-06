import styled from "@emotion/styled";
const HomeTop = styled.div`
  display: flex;
  flex: 0 0 auto;
  height: clamp(240px, 38vh, 420px);
  min-height: 0;
  border-bottom: 1px solid var(--line);

  & .home-map-stage {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
  }
  & .home-map-context {
    top: auto;
    bottom: 10px;
    left: 10px;
    flex-direction: row;
  }
  & {
    height: clamp(300px, 46vh, 520px);
  }
  & .home-map-stage {
    flex: 0 0 auto;
    height: 100%;
    width: auto;
    aspect-ratio: 4 / 3;
  }
  & .home-map-context {
    bottom: auto;
    top: 52px;
  }
  & .home-map-context {
    top: 70px;
  }
  & .home-map-context {
    top: 12px;
  }
  /* 12-05 좁은 창에서 폭이 먼저 줄면 4:3 비율 때문에 지도가 위아래로 줄어 흰 띠가 생겼다: 높이는 칸을 채우고 폭만 줄인다 */
  & .home-map-stage {
    height: 100%;
    aspect-ratio: auto;
    width: min(calc(100% - 360px), calc(clamp(300px, 46vh, 520px) * 4 / 3));
    align-self: stretch;
  }
  & {
    align-items: stretch;
  }
  & .home-map-context {
    z-index: 1000;
  }
`;
export default HomeTop;
