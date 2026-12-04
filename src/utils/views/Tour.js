const PAD = 6;
const EDGE = 16;
const sameRect = (a, b) => a === b || a && b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
function cardPosition(spot, viewport, size) {
  const width = Math.min(size.width, viewport.width - EDGE * 2);
  const height = Math.min(size.height, viewport.height - EDGE * 2);
  const midTop = spot ? clamp(spot.top + (spot.height - height) / 2, EDGE, viewport.height - height - EDGE) : (viewport.height - height) / 2;
  if (!spot) return {
    left: (viewport.width - width) / 2,
    top: midTop
  };
  const after = spot.left + spot.width + EDGE;
  if (spot.height > viewport.height * 0.5) {
    if (viewport.width - after >= width + EDGE) return {
      left: after,
      top: midTop
    };
    if (spot.left >= width + EDGE * 2) return {
      left: spot.left - width - EDGE,
      top: midTop
    };
    return {
      left: EDGE,
      bottom: EDGE
    };
  }
  const left = clamp(spot.left, EDGE, viewport.width - width - EDGE);
  if (spot.top + spot.height + height + EDGE * 2 <= viewport.height) return {
    left,
    top: spot.top + spot.height + EDGE
  };
  if (spot.top >= height + EDGE * 2) return {
    left,
    top: spot.top - height - EDGE
  };
  if (viewport.width - after >= width + EDGE) return {
    left: after,
    top: midTop
  };
  if (spot.left >= width + EDGE * 2) return {
    left: spot.left - width - EDGE,
    top: midTop
  };
  return {
    right: EDGE,
    bottom: EDGE
  };
}

/** DOM 앵커는 지연 렌더링될 수 있다. 없는 동안 중앙에 두고 삽입·크기·스크롤 변화를 관찰한다. */
export { PAD };
export { EDGE };
export { sameRect };
export { clamp };
export { cardPosition };
