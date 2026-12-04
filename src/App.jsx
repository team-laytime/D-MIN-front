import { lazy, Suspense } from 'react'
import { Callout } from '@blueprintjs/core'
import { useApp } from './state/app.jsx'
import { Shell } from './ui/Shell.jsx'
import { Screen } from './ui/kit.jsx'
import { HomeSkeleton, StackSkeleton } from './ui/Skeleton.jsx'
import Login from './screens/Login.jsx'
import './screens/home.css'

const Admin = lazy(() => import('./screens/Admin.jsx'))
const Home = lazy(() => import('./screens/Home.jsx'))
const ScenarioInput = lazy(() => import('./screens/ScenarioInput.jsx'))
const Compare = lazy(() => import('./screens/Compare.jsx'))
const Mail = lazy(() => import('./screens/Mail.jsx'))
const Inbox = lazy(() => import('./screens/Inbox.jsx'))
const Activity = lazy(() => import('./screens/Activity.jsx'))
const Schedule = lazy(() => import('./screens/Schedule.jsx'))
const ContractDocs = lazy(() => import('./screens/ContractDocs.jsx'))
const ContractTerms = lazy(() => import('./screens/ContractTerms.jsx'))
const ClaimList = lazy(() => import('./screens/ClaimList.jsx'))
const ClaimReview = lazy(() => import('./screens/ClaimReview.jsx'))
const ClaimDashboard = lazy(() => import('./screens/ClaimDashboard.jsx'))
const VesselDrawer = lazy(() => import('./screens/VesselDrawer.jsx'))
const Tour = lazy(() => import('./screens/Tour.jsx'))

// 후보 계산이 필요한 화면만 막는다. 확정 일정은 확정 당시 스냅숏이라 계산 실패와 상관없이 열린다.
const NEEDS_RESULT = ['home', 'compare', 'mail']

export default function App() {
  const { role, auth, logout, tab, result, resetKey, drawer, drawerSim, tour } = useApp()
  // 역할을 확인하기 전에는 업무 화면이나 로그인 폼 대신 중립적인 진행 상태를 보인다.
  if (!auth.ready) return <div className="session-loading" role="status" aria-live="polite">로그인 상태를 확인하고 있습니다…</div>
  if (!role) return <Login />
  // 시스템 관리자(서버 ADMIN)는 업무 화면 없이 관리자 화면만 연다. (예전 ?view=admin 주소는 로그인 없이 열려 지웠다)
  if (role.id === 'admin') return <Suspense fallback={<div className="session-loading" role="status">관리 화면을 불러오고 있습니다…</div>}><Admin onLogout={logout} /></Suspense>
  let screen
  // 확정 일정 · 계약 문서 · 체선료 청구 화면은 데이터셋 없이 열린다.
  const opensWithoutDataset = ['ops', 'docs', 'terms', 'claims', 'claim', 'board'].includes(tab)
  if (result.loading && !opensWithoutDataset) {
    // 12-02 처음 불러오는 몇 초 동안 빈 화면 대신 그 화면 배치대로 자리 표시
    screen = {
      home: <Home key={resetKey} />,
      input: <Screen tab="input" title="계획 조건" step={1} bodyClass="plan-input plan-stack"><StackSkeleton panels={[['선박', 12, 7]]} /></Screen>,
      compare: <Screen tab="compare" title="후보 비교·확정"><StackSkeleton panels={[['후보 비교', 5, 4], ['배치 결과', 'gantt', 8]]} /></Screen>,
    }[tab] ?? <div className="screen-body"><StackSkeleton panels={[['', 10, 5]]} /></div>
  } else if (NEEDS_RESULT.includes(tab) && result.error) {
    screen = <div className="screen-body"><Callout intent="danger" icon="error" title="데이터를 불러오지 못함">{result.error}</Callout></div>
  } else {
    screen = {
      home: <Home key={resetKey} />,
      input: <ScenarioInput />,
      compare: <Compare />,
      mail: <Mail />,
      inbox: <Inbox />,
      activity: <Activity />,
      ops: <Schedule />,
      docs: <ContractDocs />,
      terms: <ContractTerms />,
      claims: <ClaimList />,
      claim: <ClaimReview />,
      board: <ClaimDashboard />,
    }[tab]
  }
  return (
    <>
      <Shell><Suspense fallback={tab === 'home' ? <HomeSkeleton /> : <div className="screen-body" role="status"><StackSkeleton panels={[['화면을 불러오는 중입니다', 5, 4]]} /></div>}>{screen}</Suspense></Shell>
      {drawer && drawerSim && <Suspense fallback={null}><VesselDrawer key={`${drawer.simId}-${drawer.vid}-${drawer.mode}`} /></Suspense>}
      {tour.index !== null && <Suspense fallback={null}><Tour /></Suspense>}
    </>
  )
}
