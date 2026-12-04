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
  if (!scen && !result.error) return <HomeSkeleton />;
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
