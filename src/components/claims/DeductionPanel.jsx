import useEditor from "../../hooks/claims/useEditor.js";
import DeductionPanelView from "./DeductionPanelView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function DeductionPanel({
  run,
  edited,
  focusId,
  onFocus,
  apply
}) {
  const ex = run.extract;
  const d = ex.deduction_form;
  const tz = ex.port_tz;
  const ed = useEditor(apply, tz);
  const g = d.gross;
  return <DeductionPanelView apply={apply} d={d} ed={ed} edited={edited} ex={ex} focusId={focusId} g={g} onFocus={onFocus} tz={tz} />;
}
export default withStyles(DeductionPanel, [styles]);
