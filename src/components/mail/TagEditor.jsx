import styled from "@emotion/styled";
import { useRef, useEffect } from "react";
import { toHtml, toText, chip } from "../../utils/views/Mail.js";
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
  return <EditableContent ref={el} className={`tge ${single ? 'single' : ''}`} contentEditable={!disabled} suppressContentEditableWarning role="textbox" aria-label={label} aria-multiline={!single} onInput={emit} onKeyDown={e => {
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
export default TagEditor;
const EditableContent = styled.div`
  min-height: 520px;
  padding: 12px 14px;
  border: 1px solid var(--line-2);
  border-radius: 3px;
  background: var(--input-bg);
  color: var(--fg);
  font: calc(13.5px * var(--fs))/1.75 var(--sans);
  white-space: pre-wrap;
  word-break: keep-all;
  outline: none;
  overflow-wrap: anywhere;

  &.single {
    min-height: 0;
    padding: 7px 12px;
    line-height: 1.6;
    white-space: nowrap;
    overflow: hidden;
  }
  &:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
  &[contenteditable='false'] {
    opacity: 0.7;
  }
  :where(&) .tg {
    display: inline-block;
    margin: 0 2px;
    padding: 0 9px;
    border-radius: 11px;
    background: var(--accent-wash);
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    color: var(--accent);
    font-size: 0.9em;
    font-weight: 600;
    line-height: 1.6;
    vertical-align: 1px;
    user-select: all;
    cursor: default;
  }
`;
