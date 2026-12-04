import ownedStyles from "../reports/reports.module.css";
import { useMemo, useState } from "react";
import { scheduleSheets } from "../../utils/mailGroups.js";
import { buildXlsx } from "../../utils/xlsx.js";
import { logActivity } from "../../stores/workspace.js";
import { Button } from "@blueprintjs/core";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
// 전체확정일정.xlsx 미리보기: 엑셀처럼 시트 탭 + 표
function XlsxSheet({
  file,
  plan
}) {
  const cx = useCssClassNames([ownedStyles]);
  const sheets = useMemo(() => scheduleSheets(plan), [plan]);
  const [i, setI] = useState(0);
  const s = sheets[Math.min(i, sheets.length - 1)];
  const download = () => {
    const url = URL.createObjectURL(buildXlsx(sheets));
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    logActivity('메일', '첨부 내려받기', file.name);
  };
  return <div className={cx("ml-xlsx")}>
      <div className={cx("ml-xlsx-bar")}><span className={cx("tiny muted")}>전 부두 상세 일정, 시트 {sheets.length}장 (전체, 부두별, 안내)</span><Button size="small" icon="download" onClick={download}>내려받기 (.xlsx)</Button></div>
      <div className={cx("ml-xlsx-grid")}>
        <table className={cx("dt ml-sheet")}>
          <thead><tr><th className={cx("c faint")}></th>{s.rows[0].map((h, c) => <th key={c}>{h}</th>)}</tr></thead>
          <tbody>{s.rows.slice(1).map((r, ri) => <tr key={ri}><td className={cx("c num faint")}>{ri + 2}</td>{r.map((v, c) => <td key={c} className={cx(typeof v === 'number' ? 'num r' : '')}>{typeof v === 'number' ? v.toLocaleString() : v}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className={cx("ml-xlsx-tabs")}>{sheets.map((x, k) => <button type="button" key={x.name} className={cx(k === i ? 'on' : '')} onClick={() => setI(k)}>{x.name}</button>)}</div>
    </div>;
}

/** 첨부 파일 단추들. 누르면 onOpen(file) */
export default withStyles(XlsxSheet, [ownedStyles]);
