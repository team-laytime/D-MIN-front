import { candidateCosts, finite } from "../../utils/precedentSituation.js";
import { money } from "../../utils/time.js";
import { extraCost } from "../../utils/views/SimilarCases.js";
import { SEV, KIND } from "../../utils/risk.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./precedents.module.css";
function PrecedentCandidates({
  candidates,
  selectedSlot,
  selectedLabel = '선택',
  caption
}) {
  const cx = useCssClassNames([styles]);
  const rows = candidateCosts(candidates);
  if (!rows.length) return <p>후보 비교 정보 미기록</p>;
  return <div className={cx("sc-candidates")}>
    <div className={cx("sc-table-scroll")} tabIndex={0} role="region" aria-label={caption}>
      <table className={cx("dt sc-table")}>
        <caption>{caption}</caption>
        <thead><tr><th>후보·조건</th><th>예상 체선료</th><th>최저안 대비</th><th>리스크</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.slot} className={cx(row.slot === selectedSlot ? 'sc-selected' : '')}>
          <th scope="row"><b>{row.slot} {row.slot === selectedSlot && <span className={cx("chip")}>{selectedLabel}</span>}</b>
            <span className={cx("sc-preset")}>{row.presetLabel ?? row.preset ?? '조건 미기록'}</span>
            {row.appliedPreset && row.appliedPreset !== row.preset && <small>실제 적용: {row.appliedPreset}</small>}
            {row.calculatedSlot && row.calculatedSlot !== row.slot && <small>산출 {row.calculatedSlot}안의 배치</small>}
          </th>
          <td className={cx("num")}>{finite(row.expectedDemurrageCents) ? money(row.expectedDemurrageCents) : '미산출'}
            {!row.eligible && <small>{row.available ? '제약 미충족 · 비교 제외' : row.status ?? '미산출'}</small>}</td>
          <td className={cx("num")}>{extraCost(row)}</td>
          <td>{row.riskState !== 'done' ? '미확인' : <>
            <span>{['HIGH', 'MEDIUM', 'LOW'].map(level => `${SEV[level].text} ${(row.risks ?? []).filter(r => r.severity === level).length}`).join(' · ')}</span>
            <details><summary>종류·근거</summary><ul className={cx("sc-risk-evidence")}>{(row.risks ?? []).length ? row.risks.map((risk, index) => <li key={index}>{KIND[risk.kind] ?? risk.kind} · {SEV[risk.severity]?.text ?? risk.severity} — {risk.title}</li>) : <li>모델이 반환한 리스크 없음</li>}</ul></details>
          </>}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className={cx("sc-footnote")}>표시된 비교 가능 후보 중 최저 기준 · USD · 리스크 건수만으로 안전성을 보장하지 않습니다.</p>
  </div>;
}
export default withStyles(PrecedentCandidates, [styles]);
