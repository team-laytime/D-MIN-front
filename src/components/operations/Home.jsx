import { useApp } from "../../stores/AppProvider.jsx";
import HomeSkeleton from "../skeleton/HomeSkeleton.jsx";
import HomeMap from "./HomeMap.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./operations.module.css";
function Home() {
  const cx = useCssClassNames([styles]);
  const {
    scen,
    result
  } = useApp();
  if (!scen && !result.error) return <HomeSkeleton />;
  if (!scen) {
    return <div className={cx("home-console")}>
        <div className={cx("home-loading small muted")}>{result.loading ? '데이터셋을 불러오는 중입니다' : result.error ?? '후보가 아직 없습니다'}</div>
      </div>;
  }
  return <HomeMap />;
}
export default withStyles(Home, [styles]);
