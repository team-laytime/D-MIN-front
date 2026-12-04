import styled from "@emotion/styled";
import Skel from "./Skel.jsx";
import { widthAt } from "../../utils/views/Skeleton.js";
function SkelTable({
  rows = 8,
  cols = 5,
  rowH = 30
}) {
  return <CommonSkelTable className={"skel-table"} aria-hidden>
      <CommonSkelTrow className={"skel-trow head"} style={{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`
    }}>
        {Array.from({
        length: cols
      }, (_, c) => <Skel key={c} w="48%" h={10} />)}
      </CommonSkelTrow>
      {Array.from({
      length: rows
    }, (_, r) => <CommonSkelTrow key={r} className={"skel-trow"} style={{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      height: rowH
    }}>
          {Array.from({
        length: cols
      }, (_, c) => <Skel key={c} w={widthAt(r + c * 3)} h={11} />)}
        </CommonSkelTrow>)}
    </CommonSkelTable>;
}
export default SkelTable;
const CommonSkelTable = styled.div`
  padding: 4px 12px 8px;
`;
const CommonSkelTrow = styled.div`
  display: grid;
  gap: 16px;
  align-items: center;
  border-bottom: 1px solid var(--line);

  &.head {
    height: 30px;
  }
`;
