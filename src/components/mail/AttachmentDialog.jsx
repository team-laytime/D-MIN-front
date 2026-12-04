import ownedStyles from "../reports/reports.module.css";
import { useReport } from "../../hooks/useReport.js";
import { Dialog, DialogBody } from "@blueprintjs/core";
import XlsxSheet from "./XlsxSheet.jsx";
import ReportDoc from "../reports/ReportDoc.jsx";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function AttachmentDialog({
  file,
  plan,
  onClose
}) {
  const cx = useCssClassNames([ownedStyles]);
  const {
    model
  } = useReport();
  return <Dialog isOpen={!!file} onClose={onClose} title={file?.name} icon={file?.kind === 'report' ? 'document' : 'th'} className={cx("ml-dialog wide")}>
      <DialogBody>
        {file?.kind === 'xlsx' && (plan ? <XlsxSheet file={file} plan={plan} /> : <p className={cx("small muted")}>이 메일의 확정 일정을 찾을 수 없어 파일을 열 수 없습니다.</p>)}
        {file?.kind === 'report' && (model ? <ReportDoc m={model} /> : <p className={cx("small muted")}>후보 계산 결과가 없어 보고서를 만들 수 없습니다.</p>)}
      </DialogBody>
    </Dialog>;
}
export default withStyles(AttachmentDialog, [ownedStyles]);
