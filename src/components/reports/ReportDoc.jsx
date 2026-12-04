import ReportDocView from "./ReportDocView.jsx";
function ReportDoc({
  m,
  onVessel
}) {
  if (!m) return null;
  const sel = m.sel;
  return <ReportDocView m={m} onVessel={onVessel} sel={sel} />;
}
export default ReportDoc;
