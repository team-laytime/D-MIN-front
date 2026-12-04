import ScreenBoundary from './ScreenBoundary.jsx';
import { Component, lazy, useMemo, useState } from "react";
import { Button, Callout } from "@blueprintjs/core";
import { createModuleLoader } from "../../utils/moduleLoader.js";
export function createAsyncScreen(importModule) {
  const load = createModuleLoader(importModule);
  function AsyncScreen(props) {
    const [attempt, setAttempt] = useState(0);
    const Screen = useMemo(() => lazy(load), [attempt]);
    return <ScreenBoundary key={attempt} onRetry={() => setAttempt(n => n + 1)}><Screen {...props} /></ScreenBoundary>;
  }
  AsyncScreen.preload = () => load().catch(() => null); // Navigation still shows a retry state if speculative loading fails.
  return AsyncScreen;
}
