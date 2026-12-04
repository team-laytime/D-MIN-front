import ownedStyles1 from "../reports/reports.module.css";
import ownedStyles from "../inbox/inbox.module.css";
import { Icon } from "@blueprintjs/core";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function AttachmentButtons({
  files,
  onOpen
}) {
  const cx = useCssClassNames([ownedStyles, ownedStyles1]);
  return files.map(f => <button type="button" key={f.name} className={cx("ml-file")} onClick={() => onOpen(f)} title="첨부 열어 보기">
      <Icon icon={f.kind === 'report' ? 'document' : 'th'} size={12} />{f.name}
    </button>);
}
export default withStyles(AttachmentButtons, [ownedStyles, ownedStyles1]);
