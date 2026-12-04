import { useRef, useEffect } from "react";
import { toHtml, toText, chip } from "../../utils/views/Mail.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../reports/reports.module.css";
/** 태그 칩 편집기. resetKey가 바뀔 때만 value로 다시 그린다(입력 중 커서가 튀지 않게). */
function TagEditor({
  value,
  onChange,
  resetKey,
  single = false,
  disabled,
  apiRef,
  label
}) {
  const cx = useCssClassNames([styles]);
  const el = useRef(null);
  useEffect(() => {
    if (el.current) el.current.innerHTML = toHtml(value);
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const emit = () => {
    const t = toText(el.current);
    onChange(single ? t.replace(/\n/g, '') : t);
  };
  if (apiRef) apiRef.current = {
    insert: tag => {
      const node = el.current;
      if (!node) return;
      const sel = window.getSelection();
      if (!sel.rangeCount || !node.contains(sel.anchorNode)) {
        node.focus();
        const r = document.createRange();
        r.selectNodeContents(node);
        r.collapse(false);
        sel.removeAllRanges();
        sel.addRange(r);
      }
      document.execCommand('insertHTML', false, chip(tag) + '​');
      emit();
    }
  };
  return <div ref={el} className={cx(`tge ${single ? 'single' : ''}`)} contentEditable={!disabled} suppressContentEditableWarning role="textbox" aria-label={label} aria-multiline={!single} onInput={emit} onKeyDown={e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!single) {
        document.execCommand('insertLineBreak');
        emit();
      }
    }
  }} onPaste={e => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    emit();
  }} />;
}
export default withStyles(TagEditor, [styles]);
