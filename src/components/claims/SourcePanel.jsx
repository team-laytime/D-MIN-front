import Panel from "../common/Panel.jsx";
import { reasonText, isGuess } from "../../utils/demurrage.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
// 원문 위치: 목업은 문서 미리보기 자리 + 인용 글. 진짜 서버가 붙으면 쪽 이미지를 받아 그린다.
function SourcePanel({
  run,
  focus
}) {
  const cx = useCssClassNames([styles]);
  const ex = run.extract;
  const ded = ex?.deduction_form;
  const row = !focus?.id || !ex ? null : ded && focus.id === 'gross' ? ded.gross : ded?.items.find(i => i.id === focus.id) ?? ex.claim_lines.find(l => l.id === focus.id);
  const src = row ?? focus;
  const file = run.documents.find(d => d.kind === 'invoice')?.name ?? '청구서';
  return <Panel code="SOURCE" title="원문 근거" className={cx("dm-source")}>
      {!focus ? <p className={cx("faint dm-pad")}>검토 항목이나 행을 누르면 원문 근거가 여기에 표시됩니다.</p> : !src?.quote ? <p className={cx("faint dm-pad")}>{focus.reason ? `${reasonText(focus.reason)} — ` : ''}원문에서 표시할 위치가 없습니다.</p> : <div className={cx("dm-pad dm-src")}>
              <div className={cx("dm-src-head")}><b className={cx("num")}>{file}</b><span>{src.page}쪽</span>{focus.reason && <span className={cx("c-amber")}>{reasonText(focus.reason)}</span>}</div>
              <div className={cx("dm-doc")} aria-label="문서 미리보기 자리">
                <div className={cx("dm-doc-mark")}>SYNTHETIC 문서 미리보기 · {src.page}쪽</div>
                <div className={cx("dm-doc-bar")} /><div className={cx("dm-doc-bar short")} />
                <div className={cx("dm-doc-hit")}>{src.quote}</div>
                <div className={cx("dm-doc-bar")} /><div className={cx("dm-doc-bar")} /><div className={cx("dm-doc-bar short")} />
              </div>
              <blockquote className={cx("dm-quote")}>{src.quote}</blockquote>
              {src.review?.some(isGuess) && <p className={cx("c-red tiny")}>모델 추정 — 확인 필요: 이 원문에는 산입 비율 · 산입 시간 근거가 없습니다. 원본을 보고 청구 내역에서 「값 확인」이나 「값 수정」을 해 주세요.</p>}
              <p className={cx("faint tiny")}>원문 인용은 권한 있는 이 화면에만 보이고, 로그 · 분석 도구로 보내지 않습니다.</p>
            </div>}
    </Panel>;
}
export default withStyles(SourcePanel, [styles]);
