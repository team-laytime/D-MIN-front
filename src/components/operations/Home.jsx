import HomeConsole from "./primitives/HomeConsole.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import HomeSkeleton from "../skeleton/HomeSkeleton.jsx";
import HomeMap from "./HomeMap.jsx";
function Home() {
  const {
    scen,
    result
  } = useApp();
  // 12-05 불러오는 중이면 스켈레톤(result.error는 불러오는 동안에도 안내 글을 담고 있어 그것으로 가르면 빈 화면에 글자만 떴다)
  if (!scen && (result.loading || !result.error)) return <HomeSkeleton />;
  if (!scen) {
    return <HomeConsole className={"home-console"}>
        <HomeLoading className={"home-loading small muted"}>{result.loading ? '데이터셋을 불러오는 중입니다' : result.error ?? '후보가 아직 없습니다'}</HomeLoading>
      </HomeConsole>;
  }
  return <HomeMap />;
}
export default Home;
const HomeLoading = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  border: 1px solid var(--line-2);
  background: var(--bg-1);
`;
