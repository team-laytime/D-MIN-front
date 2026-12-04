import { useEffect } from "react";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "../planning/planning.module.css";
import styles1 from "./comparison.module.css";
/** 마운트될 때 한 번 run을 부른다(조건 반영 뒤 이어서 확정) */
function RunOnce({
  run
}) {
  useEffect(() => {
    run();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
export default withStyles(RunOnce, [styles, styles1]);
