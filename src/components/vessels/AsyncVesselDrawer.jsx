import { Button, Callout, Classes, Drawer } from "@blueprintjs/core";
import { useEffect, useState } from "react";
import { useApp } from "../../stores/AppProvider.jsx";
import { useDarkClass } from "../../stores/theme.js";
import { createModuleLoader } from "../../utils/moduleLoader.js";
import ScreenBoundary from "../common/ScreenBoundary.jsx";

const loadDrawer = createModuleLoader(() => import("./VesselDrawer.jsx"));

export default function AsyncVesselDrawer() {
  const { closeDrawer, tour } = useApp();
  const dark = useDarkClass();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const tourActive = tour.index !== null;

  useEffect(() => {
    let active = true;
    loadDrawer().then(
      ({ default: Card }) => { if (active) setResult({ Card }); },
      () => { if (active) setResult({ failed: true }); }
    );
    return () => { active = false; };
  }, [attempt]);

  const retry = () => {
    setResult(null);
    setAttempt(n => n + 1);
  };

  if (result?.Card) {
    const { Card } = result;
    return <ScreenBoundary onRetry={retry}><Card /></ScreenBoundary>;
  }

  return <Drawer isOpen title="선박 카드" position="right" size="460px" className={dark}
    portalClassName="vessel-drawer-portal" hasBackdrop={false} onClose={closeDrawer}
    autoFocus={false} enforceFocus={false} canEscapeKeyClose={!tourActive} canOutsideClickClose={!tourActive}>
    <div className={Classes.DRAWER_BODY}>
      {result?.failed ? <Callout role="alert" intent="danger" title="선박 카드를 불러오지 못했습니다">
        <p>다시 시도해 주세요. 배포 버전이 바뀌었다면 저장할 작업을 마친 뒤 페이지를 새로고침해 주세요.</p>
        <Button icon="refresh" onClick={retry}>다시 시도</Button>
        <Button variant="minimal" onClick={() => window.location.reload()}>페이지 새로고침</Button>
      </Callout> : <p role="status">선박 카드를 불러오고 있습니다…</p>}
    </div>
  </Drawer>;
}
