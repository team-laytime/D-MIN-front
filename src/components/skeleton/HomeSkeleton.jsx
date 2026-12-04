import HomeGanttBody from "../operations/primitives/HomeGanttBody.jsx";
import HomeGanttHead from "../operations/primitives/HomeGanttHead.jsx";
import HomeGantt from "../operations/primitives/HomeGantt.jsx";
import HomeTimeDock from "../operations/primitives/HomeTimeDock.jsx";
import HomeArrList from "../operations/primitives/HomeArrList.jsx";
import HomeArrTitle from "../operations/primitives/HomeArrTitle.jsx";
import HomeArrHead from "../operations/primitives/HomeArrHead.jsx";
import HomeArrivals from "../operations/primitives/HomeArrivals.jsx";
import HomeMapStage from "../operations/primitives/HomeMapStage.jsx";
import HomeTop from "../operations/primitives/HomeTop.jsx";
import HomeMapBody from "../operations/primitives/HomeMapBody.jsx";
import HomeMain from "../operations/primitives/HomeMain.jsx";
import HomeConsole from "../operations/primitives/HomeConsole.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import Skel from "./Skel.jsx";
import { widthAt } from "../../utils/views/Skeleton.js";
import SkelGantt from "./SkelGantt.jsx";
function HomeSkeleton() {
  return <HomeConsole className={"home-console"} aria-busy="true" aria-label="데이터셋을 불러오는 중입니다">
      <HomeMain className={"home-main v4"}>
        <HomeMapPanel title="접안 현황" className={"home-map-panel"} bodyClass="home-map-body" bodyAs={HomeMapBody}>
          <HomeTop className={"home-top"}>
            <HomeMapStage className={"home-map-stage"}><Skel h="100%" className={"skel-fill"} /></HomeMapStage>
            <HomeArrivals className={"home-arrivals"}>
              <HomeArrHead className={"home-arr-head"}><HomeArrTitle className={"home-arr-title"}>입항 예정</HomeArrTitle></HomeArrHead>
              <HomeArrList className={"home-arr-list"}>
                {Array.from({
                length: 6
              }, (_, i) => <CommonSkelCard key={i} className={"skel-card"}>
                    <Skel w={44} h={12} />
                    <CommonSkelCardText className={"skel-card-text"}><Skel w={widthAt(i)} h={12} /><Skel w={widthAt(i + 3)} h={10} /></CommonSkelCardText>
                  </CommonSkelCard>)}
              </HomeArrList>
            </HomeArrivals>
          </HomeTop>
          <HomeTimeDock className={"home-time-dock"}><Skel w={67} h={28} /><Skel h={10} style={{
            flex: 1
          }} /></HomeTimeDock>
          <HomeGantt className={"home-gantt"}>
            <HomeGanttHead className={"home-gantt-head"}><HomeGanttTitle className={"home-gantt-title"}>접안 일정</HomeGanttTitle></HomeGanttHead>
            <HomeGanttBody className={"home-gantt-body"}><SkelGantt lanes={9} /></HomeGanttBody>
          </HomeGantt>
        </HomeMapPanel>
      </HomeMain>
    </HomeConsole>;
}
export default HomeSkeleton;
const HomeMapPanel = styled(Panel)`
  isolation: isolate;

  & .leaflet-control-zoom {
    border: 1px solid var(--line-2);
    border-radius: 0;
    box-shadow: none;
  }
  & .leaflet-control-zoom a {
    width: 26px;
    height: 26px;
    line-height: 26px;
    border-radius: 0;
  }
  @media (max-width: 1360px) {
    & .panel-desc {
      display: none;
    }
  }
  & .leaflet-control-attribution {
    padding: 0 4px;
    font-size: calc(9px * var(--fs)) !important;
    opacity: 0.7;
  }
`;
const HomeGanttTitle = styled.span`
  font-size: calc(13px * var(--fs));
  font-weight: 600;
  color: var(--fg);
`;
const CommonSkelCard = styled.div`
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg-1);
`;
const CommonSkelCardText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
`;
