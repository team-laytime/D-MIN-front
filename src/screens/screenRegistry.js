import { createAsyncScreen } from '../ui/AsyncScreen.jsx'

export const SCREENS = {
  admin: createAsyncScreen(() => import('./Admin.jsx')),
  home: createAsyncScreen(() => import('./Home.jsx')),
  input: createAsyncScreen(() => import('./ScenarioInput.jsx')),
  compare: createAsyncScreen(() => import('./Compare.jsx')),
  mail: createAsyncScreen(() => import('./Mail.jsx')),
  inbox: createAsyncScreen(() => import('./Inbox.jsx')),
  activity: createAsyncScreen(() => import('./Activity.jsx')),
  ops: createAsyncScreen(() => import('./Schedule.jsx')),
  docs: createAsyncScreen(() => import('./ContractDocs.jsx')),
  terms: createAsyncScreen(() => import('./ContractTerms.jsx')),
  claims: createAsyncScreen(() => import('./ClaimList.jsx')),
  claim: createAsyncScreen(() => import('./ClaimReview.jsx')),
  board: createAsyncScreen(() => import('./ClaimDashboard.jsx')),
  drawer: createAsyncScreen(() => import('./VesselDrawer.jsx')),
  tour: createAsyncScreen(() => import('./Tour.jsx')),
}
export const preloadScreen = (name) => SCREENS[name]?.preload()
