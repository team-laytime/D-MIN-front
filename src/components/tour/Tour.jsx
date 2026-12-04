import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useDarkClass } from "../../stores/theme.js";
import { useRef, useState, useLayoutEffect, useEffect } from "react";
import { PAD, sameRect, cardPosition } from "../../utils/views/Tour.js";
import { createPortal } from "react-dom";
import { Button, Icon } from "@blueprintjs/core";
function Tour() {
  const {
    tour
  } = useApp();
  const dark = useDarkClass();
  const step = tour.steps[tour.index];
  const cardRef = useRef(null);
  const returnFocus = useRef(document.activeElement);
  const [size, setSize] = useState({
    width: 360,
    height: 300
  });
  const [layout, setLayout] = useState({
    spot: null,
    width: window.innerWidth,
    height: window.innerHeight,
    index: null
  });
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => {
      const r = card.getBoundingClientRect();
      setSize(old => old.width === r.width && old.height === r.height ? old : {
        width: r.width,
        height: r.height
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [step]);
  useEffect(() => {
    if (!step) return;
    let target = null;
    let frame = 0;
    let settleUntil = 0;
    let disposed = false;
    const resizeObserver = new ResizeObserver(() => schedule());
    const measure = () => {
      const el = step.target ? document.querySelector(step.target) : null;
      if (target !== el) {
        if (target) resizeObserver.unobserve(target);
        target = el;
        if (target) {
          target.scrollIntoView({
            block: target.getBoundingClientRect().height > window.innerHeight * 0.7 ? 'start' : 'nearest',
            inline: 'nearest'
          });
          resizeObserver.observe(target);
          // Blueprint 드로어가 들어오는 동안의 수평 이동도 끝까지 따라간다.
          settleUntil = performance.now() + 400;
        }
      }
      const width = window.innerWidth;
      const height = window.innerHeight;
      const r = target?.getBoundingClientRect();
      let spot = null;
      if (r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < height && r.left < width) {
        const left = Math.max(r.left - PAD, 4);
        const top = Math.max(r.top - PAD, 4);
        spot = {
          left,
          top,
          width: Math.max(0, Math.min(r.right + PAD, width - 4) - left),
          height: Math.max(0, Math.min(r.bottom + PAD, height - 4) - top)
        };
      }
      setLayout(old => old.index === tour.index && old.width === width && old.height === height && sameRect(old.spot, spot) ? old : {
        spot,
        width,
        height,
        index: tour.index
      });
    };
    function tick(now) {
      frame = 0;
      if (disposed) return;
      measure();
      if (now < settleUntil) schedule();
    }
    function schedule() {
      if (!disposed && !frame) frame = requestAnimationFrame(tick);
    }
    const mutations = new MutationObserver(records => {
      if (records.some(r => !r.target.closest?.('.tour-root'))) schedule();
    });
    mutations.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-tour']
    });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('transitionend', schedule, true);
    const afterRender = window.setTimeout(schedule, 120);
    schedule();
    cardRef.current?.focus({
      preventScroll: true
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(afterRender);
      mutations.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('transitionend', schedule, true);
    };
  }, [tour.index, step]);
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        tour.end();
        return;
      }
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"], [role="slider"]')) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'ArrowRight') tour.next();else tour.prev();
      }
    };
    // 캡처 단계에서 처리해 지도·드로어의 키 동작과 중복되지 않도록 한다. Enter는 버튼이 맡는다.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tour]);
  useEffect(() => {
    const previous = returnFocus.current;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({
        preventScroll: true
      });
    };
  }, []);
  if (!step) return null;
  const last = tour.index === tour.steps.length - 1;
  const spot = layout.index === tour.index ? layout.spot : null;
  const ready = layout.index === tour.index;
  return createPortal(<TourRoot className={`tour-root ${dark}`}>
      {spot ? <>
        <TourShade className={"tour-shade"} style={{
        left: 0,
        top: 0,
        width: '100%',
        height: spot.top
      }} />
        <TourShade className={"tour-shade"} style={{
        left: 0,
        top: spot.top,
        width: spot.left,
        height: spot.height
      }} />
        <TourShade className={"tour-shade"} style={{
        left: spot.left + spot.width,
        top: spot.top,
        right: 0,
        height: spot.height
      }} />
        <TourShade className={"tour-shade"} style={{
        left: 0,
        top: spot.top + spot.height,
        width: '100%',
        bottom: 0
      }} />
        <TourSpot className={"tour-spot"} style={spot} />
      </> : <TourShadeTourDim className={"tour-shade tour-dim"} />}
      <TourCardTourHidden ref={cardRef} className={`tour-card ${ready ? '' : 'tour-hidden'}`} style={cardPosition(spot, layout, size)} tabIndex={-1} role="dialog" aria-labelledby="tour-title" aria-describedby="tour-body">
        <TourProgress className={"tour-progress"} role="progressbar" aria-label="사용법 안내 진행" aria-valuemin={0} aria-valuemax={tour.steps.length} aria-valuenow={tour.index + 1}>
          <span style={{
          width: `${(tour.index + 1) / tour.steps.length * 100}%`
        }} />
        </TourProgress>
        <TourHeading className={"tour-heading"}><h3 id="tour-title">{step.title}</h3><span className={"num"}>{tour.index + 1} / {tour.steps.length}</span></TourHeading>
        <TourSection className={"tour-section"}>{step.section}</TourSection>
        <TourBody id="tour-body" className={"tour-body"} aria-live="polite">{step.body}</TourBody>
        {step.try && <TourTry className={"tour-try"}><b>직접 해 보기</b> {step.try}</TourTry>}
        <TourActions className={"tour-actions"}>
          <Button size="small" variant="minimal" text={last ? '닫기' : '건너뛰기'} onClick={tour.end} />
          <span />
          <Button size="small" variant="outlined" text="이전" icon="arrow-left" disabled={tour.index === 0} onClick={tour.prev} />
          <Button size="small" intent="primary" text={last ? '완료' : '다음'} endIcon={last ? 'tick' : 'arrow-right'} onClick={last ? tour.end : tour.next} />
        </TourActions>
        <TourKeys className={"tour-keys"}><Icon icon="arrow-left" size={10} /><Icon icon="arrow-right" size={10} /> 이동 · <kbd>Esc</kbd> 닫기</TourKeys>
      </TourCardTourHidden>
    </TourRoot>, document.body);
}
export default Tour;
const TourRoot = styled.div`
  position: fixed;
  inset: 0;
  z-index: 3000;
  pointer-events: none;
  background: transparent;
  font-family: var(--sans);
`;
const TourShade = styled.div`
  position: fixed;
  background: rgba(0, 0, 0, 0.56);
  pointer-events: none;

  html:root[data-theme='light'] & {
    background: rgba(27, 33, 41, 0.38);
  }
`;
const TourSpot = styled.div`
  position: fixed;
  outline: 1px solid var(--accent);
  outline-offset: -1px;
  pointer-events: none;
`;
const TourShadeTourDim = styled.div`
  position: fixed;
  background: rgba(0, 0, 0, 0.56);
  pointer-events: none;

  html:root[data-theme='light'] & {
    background: rgba(27, 33, 41, 0.38);
  }
  & {
    inset: 0;
  }
`;
const TourCardTourHidden = styled.section`
  position: fixed;
  width: 360px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  overflow: auto;
  padding: 14px 16px 10px;
  background: var(--bg-2);
  border: 1px solid var(--line-3);
  pointer-events: auto;
  color: var(--fg);

  &:focus {
    outline: none;
  }
  &:where(.tour-hidden) {
    visibility: hidden;
  }
`;
const TourProgress = styled.div`
  height: 2px;
  background: var(--line-2);
  overflow: hidden;
  margin-bottom: 12px;

  & > span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 180ms ease-out;
  }
  @media (prefers-reduced-motion: reduce) {
    & > span {
      transition: none;
    }
  }
`;
const TourHeading = styled.div`
  display: flex;
  align-items: baseline;
  gap: 12px;
  justify-content: space-between;

  & h3 {
    font-size: calc(16px * var(--fs));
    font-weight: 600;
  }
  & > span {
    color: var(--accent);
    font-size: calc(11px * var(--fs));
    flex: none;
  }
`;
const TourSection = styled.p`
  margin-top: 3px;
  color: var(--fg-2);
  font-size: calc(11px * var(--fs));
`;
const TourBody = styled.p`
  margin-top: 12px;
  font-size: calc(12.5px * var(--fs));
  line-height: 1.75;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;
const TourTry = styled.p`
  margin-top: 12px;
  padding: 8px 0;
  border-top: 1px solid var(--line-2);
  border-bottom: 1px solid var(--line-2);
  color: var(--amber);
  font-size: calc(11.5px * var(--fs));
  line-height: 1.65;

  & b {
    font-weight: 600;
    margin-right: 4px;
  }
`;
const TourActions = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;

  & > span {
    flex: 1;
  }
`;
const TourKeys = styled.p`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 9px;
  color: var(--fg-2);
  font-size: calc(10px * var(--fs));

  & kbd {
    font-family: var(--mono);
    font-size: calc(10px * var(--fs));
  }
`;
