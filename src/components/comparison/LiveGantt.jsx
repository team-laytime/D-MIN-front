import { memo } from "react";
import PlanGantt from "../timeline/PlanGantt.jsx";
import { noop } from "../../utils/views/LivePreview.js";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./live-preview.module.css";
const LiveGantt = memo(function LiveGantt({
  sim,
  scen,
  range
}) {
  return <PlanGantt sim={sim} scen={scen} range={range} focus={null} onFocus={noop} onOpenCard={noop} />;
}, (a, b) => a.sim === b.sim);
export default withStyles(LiveGantt, [styles]);
