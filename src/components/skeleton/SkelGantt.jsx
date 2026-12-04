import Skel from "./Skel.jsx";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
function SkelGantt({
  lanes = 8
}) {
  const cx = useCssClassNames([]);
  return <div className={cx("skel-gantt")} aria-hidden>
      <Skel h={14} w="100%" className={cx("skel-axis")} />
      {Array.from({
      length: lanes
    }, (_, i) => <div key={i} className={cx("skel-lane")}>
          <Skel w={56} h={11} />
          <div className={cx("skel-lane-track")}>
            <Skel h={16} w={`${18 + i * 7 % 22}%`} style={{
          marginLeft: `${i * 13 % 40}%`
        }} />
            {i % 3 !== 2 && <Skel h={16} w={`${12 + i * 5 % 15}%`} style={{
          marginLeft: `${4 + i * 11 % 18}%`
        }} />}
          </div>
        </div>)}
    </div>;
}
export default SkelGantt;
