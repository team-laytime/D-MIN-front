import Skel from "./Skel.jsx";
import { widthAt } from "../../utils/views/Skeleton.js";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
function SkelTable({
  rows = 8,
  cols = 5,
  rowH = 30
}) {
  const cx = useCssClassNames([]);
  return <div className={cx("skel-table")} aria-hidden>
      <div className={cx("skel-trow head")} style={{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`
    }}>
        {Array.from({
        length: cols
      }, (_, c) => <Skel key={c} w="48%" h={10} />)}
      </div>
      {Array.from({
      length: rows
    }, (_, r) => <div key={r} className={cx("skel-trow")} style={{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      height: rowH
    }}>
          {Array.from({
        length: cols
      }, (_, c) => <Skel key={c} w={widthAt(r + c * 3)} h={11} />)}
        </div>)}
    </div>;
}
export default SkelTable;
