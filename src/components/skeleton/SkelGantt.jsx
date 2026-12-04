import styled from "@emotion/styled";
import Skel from "./Skel.jsx";
function SkelGantt({
  lanes = 8
}) {
  return <CommonSkelGantt className={"skel-gantt"} aria-hidden>
      <Skel h={14} w="100%" className={"skel-axis"} />
      {Array.from({
      length: lanes
    }, (_, i) => <CommonSkelLane key={i} className={"skel-lane"}>
          <Skel w={56} h={11} />
          <CommonSkelLaneTrack className={"skel-lane-track"}>
            <Skel h={16} w={`${18 + i * 7 % 22}%`} style={{
          marginLeft: `${i * 13 % 40}%`
        }} />
            {i % 3 !== 2 && <Skel h={16} w={`${12 + i * 5 % 15}%`} style={{
          marginLeft: `${4 + i * 11 % 18}%`
        }} />}
          </CommonSkelLaneTrack>
        </CommonSkelLane>)}
    </CommonSkelGantt>;
}
export default SkelGantt;
const CommonSkelGantt = styled.div`
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 8px 12px;
`;
const CommonSkelLane = styled.div`
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  height: 22px;
`;
const CommonSkelLaneTrack = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;
`;
