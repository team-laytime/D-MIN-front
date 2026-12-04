import { withStyles, useCssClassNames } from '../../styles/StyleScope.jsx';
import styles from '../operations/operations.module.css';
import Panel from "../common/Panel.jsx";
import Skel from "./Skel.jsx";
import { widthAt } from "../../utils/views/Skeleton.js";
import SkelGantt from "./SkelGantt.jsx";
function HomeSkeleton() {
  const cx = useCssClassNames([styles]);
  return <div className={cx("home-console")} aria-busy="true" aria-label="데이터셋을 불러오는 중입니다">
      <div className={cx("home-main v4")}>
        <Panel title="접안 현황" className={cx("home-map-panel")} bodyClass="home-map-body">
          <div className={cx("home-top")}>
            <div className={cx("home-map-stage")}><Skel h="100%" className={cx("skel-fill")} /></div>
            <aside className={cx("home-arrivals")}>
              <header className={cx("home-arr-head")}><span className={cx("home-arr-title")}>입항 예정</span></header>
              <div className={cx("home-arr-list")}>
                {Array.from({
                length: 6
              }, (_, i) => <div key={i} className={cx("skel-card")}>
                    <Skel w={44} h={12} />
                    <div className={cx("skel-card-text")}><Skel w={widthAt(i)} h={12} /><Skel w={widthAt(i + 3)} h={10} /></div>
                  </div>)}
              </div>
            </aside>
          </div>
          <div className={cx("home-time-dock")}><Skel w={67} h={28} /><Skel h={10} style={{
            flex: 1
          }} /></div>
          <section className={cx("home-gantt")}>
            <header className={cx("home-gantt-head")}><span className={cx("home-gantt-title")}>접안 일정</span></header>
            <div className={cx("home-gantt-body")}><SkelGantt lanes={9} /></div>
          </section>
        </Panel>
      </div>
    </div>;
}
export default withStyles(HomeSkeleton, [styles]);
