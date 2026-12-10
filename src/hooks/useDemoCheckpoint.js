import { useEffect, useState } from "react";
import { getCheckpoint, checkpointMenu } from "../api/demoCheckpoint.js";

// 시연 기준점 메뉴 상태(업무 화면 Shell과 관리자 화면이 같이 쓴다). dialog는 'restore' | 'save' | null
export function useDemoCheckpoint(roleId) {
  const [status, setStatus] = useState(null);
  const [dialog, setDialog] = useState(null);
  const load = () => getCheckpoint().then(setStatus, () => setStatus(null));
  useEffect(() => {
    load();
  }, []);
  return { status, dialog, setDialog, load, ck: checkpointMenu(roleId, status) };
}
