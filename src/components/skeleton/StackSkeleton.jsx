import Panel from "../common/Panel.jsx";
import SkelGantt from "./SkelGantt.jsx";
import SkelTable from "./SkelTable.jsx";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
function StackSkeleton({
  panels = [['', 10, 6]]
}) {
  const cx = useCssClassNames([]);
  return <div className={cx("stack skel-stack")} aria-busy="true" aria-label="데이터셋을 불러오는 중입니다">
      {panels.map(([title, rows, cols], i) => <Panel key={i} title={title || undefined}>
          {rows === 'gantt' ? <SkelGantt lanes={cols} /> : <SkelTable rows={rows} cols={cols} />}
        </Panel>)}
    </div>;
}
export default StackSkeleton;
