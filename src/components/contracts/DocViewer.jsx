import styled from "@emotion/styled";
import { docFile, pageImage } from "../../hooks/useContract.js";
import { useState, useRef, useLayoutEffect, useCallback } from "react";
import { rowKeyOf, MARKS, ZOOM, DATE_HINT } from "../../utils/views/ContractTerms.js";
import { bodyOf, KIND } from "../../utils/contract.js";
import { ButtonGroup, Button, Drawer, NonIdealState } from "@blueprintjs/core";
import PopInfo from "./PopInfo.jsx";
import TextDoc from "./TextDoc.jsx";
function DocViewer({
  doc,
  // 청구 검토가 계약 문서 대신 넘기는 것: 원본(file) · 제목 · 근거 칸(body) · 파일이 없을 때 설명 · 열 때 근거로 스크롤(jump) · 쪽 그림 주소(pageUrl)
  file = docFile(doc.doc_id),
  title = `${KIND[doc.kind]} ${doc.doc_id} 원본`,
  body = bodyOf(doc),
  missing = '시연 데이터에 이 문서의 원본은 넣지 않았습니다.',
  jump = false,
  pageUrl,
  page,
  field,
  hint,
  rows = [],
  left = [],
  rvOf,
  cur,
  onGoto,
  onClose
}) {
  // 칠한 곳 설명 · 표시 고르기는 계약 화면에만(청구 검토는 근거 하나를 보여 rvOf를 넘기지 않는다)
  const pop = Boolean(rvOf);
  const [p, setP] = useState(page ?? 1);
  const [mode, setMode] = useState(field ? 'field' : 'all');
  const [sel, setSel] = useState(null);
  const [z, setZ] = useState(1);
  const scroller = useRef(null);
  const anchor = useRef(null);
  const drag = useRef(null);
  const rowOf = k => rows.find(r => r.key === rowKeyOf(k));
  const todo = new Set(left.filter(r => r.sources.some(x => x.doc_id === doc.doc_id)).map(r => r.key));
  const want = ([k]) => mode === 'all' || mode === 'field' && rowKeyOf(k) === field || mode === 'review' && todo.has(rowKeyOf(k));
  const onPage = file?.pages ? Object.entries(body).filter(([, c]) => c?.evidence?.page === p && c.evidence.boxes?.length) : [];
  const shown = onPage.filter(want);
  const textMarks = file?.text != null ? Object.entries(body).filter(([, c]) => c?.evidence?.quote).filter(want) : [];
  const modes = pop && <>
      <span className={"faint small"}>표시</span>
      <ButtonGroup size="small">
        {MARKS.map(([m, t]) => <Button key={m} text={t} active={mode === m} disabled={m === 'field' && !field} aria-pressed={mode === m} onClick={() => {
        setMode(m);
        setSel(null);
      }} />)}
      </ButtonGroup>
    </>;
  const info = pop && sel && <PopInfo k={sel.k} doc={doc} row={rowOf(sel.k)} rv={rowOf(sel.k) && rvOf(rowOf(sel.k).key)} cur={cur} onGoto={onGoto} onClose={() => setSel(null)} />;

  // 확대: 커서(없으면 가운데) 아래 지점이 그대로 있게 스크롤을 맞춘다
  const zoomTo = (next, cx, cy) => {
    const el = scroller.current;
    const nz = Math.min(ZOOM[1], Math.max(ZOOM[0], Math.round(next * 100) / 100));
    if (!el || nz === z) return;
    const r = el.getBoundingClientRect();
    const x = cx == null ? el.clientWidth / 2 : cx - r.left;
    const y = cy == null ? el.clientHeight / 2 : cy - r.top;
    anchor.current = {
      fx: (el.scrollLeft + x) / el.scrollWidth,
      fy: (el.scrollTop + y) / el.scrollHeight,
      x,
      y
    };
    setZ(nz);
  };
  const zoomRef = useRef(zoomTo);
  zoomRef.current = zoomTo;
  useLayoutEffect(() => {
    const a = anchor.current;
    const el = scroller.current;
    if (!a || !el) return;
    el.scrollLeft = a.fx * el.scrollWidth - a.x;
    el.scrollTop = a.fy * el.scrollHeight - a.y;
    anchor.current = null;
  }, [z]);
  // Ctrl/⌘ + 휠(맥 트랙패드 핀치도 ctrlKey로 온다)은 확대, 그냥 휠은 스크롤. React onWheel은 passive라 직접 붙인다
  const attach = useCallback(el => {
    scroller.current = el;
    if (!el) return;
    el.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomRef.current(zRef.current * Math.exp(-e.deltaY * 0.004), e.clientX, e.clientY);
    }, {
      passive: false
    });
  }, []);
  const zRef = useRef(z);
  zRef.current = z;
  // 끌어서 옮기기. 거의 안 움직였으면 클릭으로 보고 떠 있는 설명을 닫는다
  const down = e => {
    if (e.button !== 0 || e.target.closest('.ct-box, .ct-pop')) return;
    const el = scroller.current;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      l: el.scrollLeft,
      t: el.scrollTop,
      moved: false
    };
  };
  const move = e => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true;
    scroller.current.scrollLeft = d.l - (e.clientX - d.x);
    scroller.current.scrollTop = d.t - (e.clientY - d.y);
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) setSel(null);
  };
  const go = np => {
    setP(np);
    setSel(null);
  };
  const popBox = pop && sel && body[sel.k]?.evidence?.boxes?.[sel.i];
  return <Drawer isOpen position="right" size="760px" onClose={onClose} icon="document" title={title} className={"ct-viewer"}>
      <CtViewerBody className={"ct-viewer-body"}>
        {file?.pages && <>
            <CtViewerBar className={"ct-viewer-bar"}>
              <Button size="small" variant="minimal" icon="chevron-left" aria-label="앞 쪽" disabled={p <= 1} onClick={() => go(p - 1)} />
              <span className={"small"}><span className={"num"}>{p} / {file.pages}</span>쪽</span>
              <Button size="small" variant="minimal" icon="chevron-right" aria-label="다음 쪽" disabled={p >= file.pages} onClick={() => go(p + 1)} />
              <CtViewerSep className={"ct-viewer-sep"} />
              {modes}
              <CtViewerSep className={"ct-viewer-sep"} />
              <Button size="small" variant="minimal" icon="zoom-out" aria-label="축소" disabled={z <= ZOOM[0]} onClick={() => zoomTo(z - 0.5)} />
              <Button size="small" variant="minimal" text={<span className={"num"}>{Math.round(z * 100)}%</span>} title="폭 맞춤" aria-label="폭에 맞추기" onClick={() => zoomTo(1)} />
              <Button size="small" variant="minimal" icon="zoom-in" aria-label="확대" disabled={z >= ZOOM[1]} onClick={() => zoomTo(z + 0.5)} />
            </CtViewerBar>
            <CtViewerHint className={"faint small ct-viewer-hint"}>
              {hint ?? (page ? `이 항목 근거는 ${page}쪽입니다.` : '이 항목은 근거 위치를 모릅니다.')}{pop && ` 이 쪽 표시 ${shown.length}곳 / 추출 ${onPage.length}곳 · 칠한 곳을 누르면 무엇인지 보입니다`} · Ctrl/⌘ + 휠, 두 번 누르기로 확대
            </CtViewerHint>
            <CtViewerScroll className={`ct-viewer-scroll ${z > 1 ? 'zoomed' : ''}`} ref={attach}>
              <CtViewerPage className={"ct-viewer-page"} style={{
            width: `${z * 100}%`
          }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => {
            drag.current = null;
          }} onDoubleClick={e => {
            if (!e.target.closest('.ct-box, .ct-pop')) zoomTo(z < 2 ? 2 : 1, e.clientX, e.clientY);
          }}>
                <img src={pageUrl ? pageUrl(p) : pageImage(doc.doc_id, p)} alt={`${doc.doc_id} 원본 ${p}쪽 스캔 이미지`} draggable={false} onLoad={jump ? () => toBox(scroller.current, shown) : undefined} />
                {shown.map(([k, c]) => c.evidence.boxes.map((b, i) => <CtBoxButton type="button" key={`${k}-${i}`} aria-label={`${rowOf(k)?.label ?? k} 근거 위치`} className={`ct-box ${rowKeyOf(k) === field ? 'on' : 'other'} ${sel?.k === k ? 'sel' : ''}`} style={{
              left: `${b[0] * 100}%`,
              top: `${b[1] * 100}%`,
              width: `${(b[2] - b[0]) * 100}%`,
              height: `${(b[3] - b[1]) * 100}%`
            }} onClick={e => {
              e.stopPropagation();
              setSel({
                k,
                i
              });
            }} />))}
                {popBox && <CtPop className={"ct-pop"} role="dialog" aria-label="칠한 곳 설명" style={{
              left: `${Math.min(popBox[0], 0.55) * 100}%`,
              top: `calc(${popBox[3] * 100}% + 6px)`
            }}>{info}</CtPop>}
              </CtViewerPage>
            </CtViewerScroll>
          </>}
        {file?.pdf && !pop && hint && <CtViewerHint className={"faint small ct-viewer-hint"}>{hint}</CtViewerHint>}
        {file?.pdf && <CtPdf className={"ct-pdf"} title={`${doc.doc_id} 원본 PDF`} src={`${file.pdf}#page=${page ?? 1}`} />}
        {file?.text != null && <>
            {modes && <CtViewerBar className={"ct-viewer-bar"}>{modes}</CtViewerBar>}
            <CtViewerHint className={"faint small ct-viewer-hint"}>{hint ?? ''}{pop && ` 근거 문장 ${textMarks.length}곳을 굵게 · 밑줄로 표시했습니다 · 누르면 무엇인지 보입니다`}</CtViewerHint>
            {info && <CtPopCtPopBar className={"ct-pop ct-pop-bar"} role="dialog" aria-label="칠한 곳 설명">{info}</CtPopCtPopBar>}
            <CtViewerScroll className={"ct-viewer-scroll"} ref={jump ? toMark : undefined}><TextDoc text={file.text} marks={textMarks} field={field} sel={sel?.k} onSel={k => setSel({
            k
          })} /></CtViewerScroll>
          </>}
        {!file && <NonIdealState icon="document" title="원본 파일이 없습니다" description={missing} />}
        {DATE_HINT && <CtViewerNote className={"faint tiny ct-viewer-note"}>{DATE_HINT}</CtViewerNote>}
      </CtViewerBody>
    </Drawer>;
}

// 쪽 그림을 다 받으면 그 쪽 첫 근거 상자가 위에서 1/3쯤 오게 내린다(여러 쪽 문서에서 근거 자리로 바로)
const toBox = (el, shown) => {
  const b = shown[0]?.[1].evidence.boxes[0];
  if (el && b) el.scrollTop = Math.max(0, b[1] * el.scrollHeight - el.clientHeight / 3);
};
const toMark = el => el?.querySelector('mark.on')?.scrollIntoView({
  block: 'center'
});

// 맞춘 양식: 파서가 문서 내용(지문)으로 맞춘 양식. 틀리면 「양식이 틀림」으로 새 양식 · 다른 양식을 고른다(파서 기록 _form).
// 양식 기억은 다음 추출 때 다시 만들어지므로 고른 결과는 그때 반영된다. 화면에는 양식 번호 · 비슷한 정도 · 확인 문서 수만.
export default DocViewer;
const CtViewerBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  min-height: 0;
  flex: 1;
  overflow: hidden;
`;
const CtViewerBar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;
const CtViewerSep = styled.span`
  width: 1px;
  height: 18px;
  margin: 0 4px;
  background: var(--line-2);
`;
const CtViewerHint = styled.p`
  margin: 0;
`;
const CtViewerScroll = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--line-3);

  &.zoomed .ct-viewer-page {
    cursor: grab;
  }
  &.zoomed .ct-viewer-page:active {
    cursor: grabbing;
  }
`;
const CtViewerPage = styled.div`
  position: relative;
  user-select: none;

  & img {
    display: block;
    width: 100%;
  }
  & .ct-box {
    padding: 0;
    border: 0;
    pointer-events: auto;
    cursor: pointer;
  }
  & .ct-box.sel {
    outline-width: 3px;
    outline-style: solid;
    outline-color: var(--accent);
  }
`;
const CtBoxButton = styled.button`
  position: absolute;
  outline: 2px solid var(--accent);
  background: var(--accent-wash);
  mix-blend-mode: multiply;
  pointer-events: none;

  &.other {
    outline: 1px dashed var(--blue);
    background: none;
  }
`;
const CtPop = styled.div`
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 220px;
  max-width: 320px;
  padding: 8px 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg);
  font-size: calc(12px * var(--fs));
  cursor: auto;

  & .bp6-button {
    align-self: flex-start;
    margin-top: 2px;
  }
`;
const CtPdf = styled.iframe`
  flex: 1;
  min-height: 640px;
  width: 100%;
  border: 1px solid var(--line-3);
  background: #fff;
`;
const CtPopCtPopBar = styled.div`
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 220px;
  max-width: 320px;
  padding: 8px 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg);
  font-size: calc(12px * var(--fs));
  cursor: auto;

  & .bp6-button {
    align-self: flex-start;
    margin-top: 2px;
  }
  & {
    position: static;
    max-width: none;
  }
`;
const CtViewerNote = styled.p`
  margin: 0;
`;
