import ReportDocView from "./ReportDocView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./reports.module.css";
function ReportDoc({
  m,
  onVessel
}) {
  if (!m) return null;
  const sel = m.sel;
  return <ReportDocView m={m} onVessel={onVessel} sel={sel} />;
}
export default withStyles(ReportDoc, [styles]);
