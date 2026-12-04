import styled from "@emotion/styled";
import { useReport } from "../../hooks/useReport.js";
import { Dialog, DialogBody } from "@blueprintjs/core";
import XlsxSheet from "./XlsxSheet.jsx";
import ReportDoc from "../reports/ReportDoc.jsx";
function AttachmentDialog({
  file,
  plan,
  onClose
}) {
  const {
    model
  } = useReport();
  return <MailDialog isOpen={!!file} onClose={onClose} title={file?.name} icon={file?.kind === 'report' ? 'document' : 'th'} className={"ml-dialog wide"}>
      <DialogBody>
        {file?.kind === 'xlsx' && (plan ? <XlsxSheet file={file} plan={plan} /> : <p className={"small muted"}>이 메일의 확정 일정을 찾을 수 없어 파일을 열 수 없습니다.</p>)}
        {file?.kind === 'report' && (model ? <ReportDoc m={model} /> : <p className={"small muted"}>후보 계산 결과가 없어 보고서를 만들 수 없습니다.</p>)}
      </DialogBody>
    </MailDialog>;
}
export default AttachmentDialog;
const MailDialog = styled(Dialog)`
  width: 760px;

  &.wide {
    width: min(1040px, 92vw);
  }
  & .rpt-doc {
    box-shadow: none;
  }
`;
