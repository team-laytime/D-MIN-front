import { useRef, useState, useLayoutEffect } from "react";
// 그리는 폭 = 실제 칸 폭(글자가 늘어나지 않게 viewBox를 늘리지 않는다)
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(640);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
export default useWidth;
