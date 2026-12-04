import { useEffect } from "react";
/** 마운트될 때 한 번 run을 부른다(조건 반영 뒤 이어서 확정) */
function RunOnce({
  run
}) {
  useEffect(() => {
    run();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
export default RunOnce;
