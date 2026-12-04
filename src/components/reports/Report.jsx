import ownedStyles from "../comparison/comparison.module.css";
import { useApp } from "../../stores/AppProvider.jsx";
import { useReport, downloadMarkdown } from "../../hooks/useReport.js";
import { useState, useRef, useEffect } from "react";
import Screen from "../common/Screen.jsx";
import { Spinner, Button, Callout, TextArea, SegmentedControl } from "@blueprintjs/core";
import { logActivity } from "../../stores/workspace.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { money } from "../../utils/time.js";
import ReportDoc from "./ReportDoc.jsx";
import { createPortal } from "react-dom";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./reports.module.css";
function Report() {
  const cx = useCssClassNames([styles, ownedStyles]);
  const {
    isScheduler,
    go,
    setReportDraft,
    openVessel
  } = useApp();
  const {
    model,
    md,
    check,
    shownPlan,
    judgment
  } = useReport();
  const [view, setView] = useState('doc');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const timer = useRef(null);
  const loggedJudgment = useRef(judgment);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!model) return <Screen tab="report" title="접안계획 보고서"><div className={cx("cmp-none")}><Spinner size={20} /> 후보를 불러오는 중입니다</div></Screen>;
  const sel = model.sel;
  const logJudgment = () => {
    if (judgment === loggedJudgment.current) return;
    loggedJudgment.current = judgment;
    logActivity('보고서', '판단근거 수정', sel.label, judgment.length > 60 ? `${judgment.slice(0, 60)}…` : judgment);
  };
  async function copy() {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(md);
      window.clearTimeout(timer.current);
      setCopied(true);
      logActivity('보고서', '보고서 복사', sel.label);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
      setCopyError('클립보드에 복사하지 못했습니다. 문구를 선택해 직접 복사해 주십시오.');
    }
  }
  const exportPdf = () => {
    logActivity('보고서', 'PDF 내보내기', sel.label);
    window.print();
  };
  const download = () => {
    downloadMarkdown(md, sel.id);
    logActivity('보고서', '보고서 내려받기', sel.label, '.md');
  };
  return <Screen tab="report" title="접안계획 보고서" step={3} bodyClass="rpt-page" actions={<Button icon="envelope" text="메일 작성" endIcon="arrow-right" onClick={() => go('mail')} />}>
      <p className={cx("muted small")}>「후보 비교·확정」에서 고른 안으로 보고서를 만듭니다. 금액은 계산 결과를 그대로 넣고 자동 대조합니다 (문서와 메일 금액 {check.count}개, {check.bad.length ? '대조 실패' : '대조 통과'}).</p>
      {check.bad.length > 0 && <Callout intent="danger" icon="error">숫자 대조 실패: {check.bad.join(', ')}. 사용 금지.</Callout>}
      {copyError && <Callout intent="danger" icon="error" role="alert">{copyError}</Callout>}
      <span className={cx("rpt-sr")} role="status">{copied ? '보고서 복사됨' : ''}</span>

      <div className={cx("rpt-grid")}>
        <div className={cx("stack")}>
          <Panel code="RPT-BASE" title="보고할 안" desc={shownPlan ? '확정안' : '후보 비교·확정에서 고른 안'} pad>
            <div className={cx("rpt-base")}>
              <b>{sel.label}, {sel.preset?.label}</b>{shownPlan ? <St tone="ok">확정 v{shownPlan.planNo}</St> : <St tone="warn">확정 전</St>}
              <span className={cx("num rpt-base-total")}>{money(sel.total)}</span>
              <span className={cx("small muted")}>{sel.extra ? <>최저안 대비 <span className={cx("num")}>+{sel.extraPct}%</span></> : <span className={cx("c-green")}>최저 체선료</span>}</span>
            </div>
            <Button size="small" icon="comparison" onClick={() => go('compare')}>{shownPlan ? '후보 비교·확정 보기' : '다른 안은 후보 비교에서 고르기'}</Button>
          </Panel>
          <Panel code="EXPERT-NOTE" title="판단근거" desc="후보 중 이 안을 고른 이유" pad>
            <TextArea className={cx("rpt-judgment")} fill rows={7} value={judgment} disabled={!isScheduler} onChange={e => setReportDraft({
            judgment: e.target.value
          })} onBlur={logJudgment} placeholder="예: 체선료가 가장 낮고 남은 리스크 수는 같아 비용 차이로 결정했습니다. 야간 접안은 도선과 계류 인력을 미리 배치합니다." aria-label="판단근거" />
          </Panel>
        </div>
        <Panel code="RPT-DOC" title="보고서 미리보기" desc={`${sel.label} 기준, ${model.status}`} className={cx("rpt-doc-panel")} data-tour="report-doc" actions={<div className={cx("rpt-tools")}>
            <SegmentedControl size="small" aria-label="보기 방식" value={view} onValueChange={setView} options={[{
          value: 'doc',
          label: '문서'
        }, {
          value: 'raw',
          label: '마크다운'
        }]} />
            <Button size="small" icon={copied ? 'tick' : 'duplicate'} onClick={copy}>{copied ? '복사됨' : '복사'}</Button>
            <Button size="small" icon="download" onClick={download}>내려받기 (.md)</Button>
            <Button size="small" icon="print" onClick={exportPdf}>PDF</Button>
          </div>}>
          {view === 'raw' ? <pre className={cx("rpt-raw")}>{md}</pre> : <ReportDoc m={model} onVessel={(simId, vid) => openVessel(simId, vid, {
          mode: 'evidence'
        })} />}
        </Panel>
      </div>
      {createPortal(<div id="print-root" className={cx("rpt-print-root")}><ReportDoc m={model} /></div>, document.body)}
    </Screen>;
}
export default withStyles(Report, [styles, ownedStyles]);
