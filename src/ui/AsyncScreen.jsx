import { Component, lazy, useMemo, useState } from 'react'
import { Button, Callout } from '@blueprintjs/core'
import { createModuleLoader } from '../lib/moduleLoader.js'

class ScreenBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <div className="screen-body" role="alert">
      <Callout intent="danger" title="화면을 표시하지 못했습니다" icon="error">
        <p>일시적인 오류일 수 있습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.</p>
        <Button icon="refresh" onClick={this.props.onRetry}>다시 시도</Button>
      </Callout>
    </div>
  }
}

export function createAsyncScreen(importModule) {
  const load = createModuleLoader(importModule)
  function AsyncScreen(props) {
    const [attempt, setAttempt] = useState(0)
    const Screen = useMemo(() => lazy(load), [attempt])
    return <ScreenBoundary key={attempt} onRetry={() => setAttempt((n) => n + 1)}><Screen {...props} /></ScreenBoundary>
  }
  AsyncScreen.preload = () => load().catch(() => null) // Navigation still shows a retry state if speculative loading fails.
  return AsyncScreen
}
