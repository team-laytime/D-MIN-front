import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DONE, addServerNote, cancelRun, cancelRunOnLeave, editChanges, findOrCreatePlanInput, findPlanInput, loadPreviewScen, loadAlerts, loadConfirmedSchedule, loadHistory, loadNotes, recordMail, removeServerNote, selectPlanInput, setAlertRead, loadTanks, loadRunResult, loadRates, withRates, loadServerIndex, latestRun, loadServerScen, saveEdits, scheduleBase, setRiskCheck, submitRun, toServerPlan, watchRun } from "../api/planning.js";
import { setTimeBase } from "../utils/time.js";
import { ApiError, post, setUnauthorizedHandler } from "../api/client.js";
import { applyChange } from "../utils/incidents.js";
import { diffScen } from "../utils/scenDiff.js";
import { ROLES, activePlan, adoptServerPlan, canUse, dropPlan, groupOf, logActivity, markPlanSaved, nowText, recordChange, resetWorkspace, restoreAlertStatus, role as currentRole, setAccount, setAlertStatus, setPlanServerHooks, setServerHistory, setServerNotes, useWorkspace, ws } from "./workspace.js";
import { fetchMe, signIn, signOut } from "../api/auth.js";
import { viewBase } from "./timeBase.js";
import { loadTeams } from "../api/accounts.js";
import { TOUR as TOUR_ALL } from "../constants/tour.js";
import { resetDemoStores } from "./demoReset.js";
import { isQueued, openPlan } from "../utils/runPlan.js";
const TOUR = TOUR_ALL.filter(s => groupOf(s.tab === 'risk' ? 'compare' : s.tab)).map(s => s.tab === 'risk' ? {
  ...s,
  tab: 'compare'
} : s);
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
const EMPTY_DRAFT = {
  selId: null,
  judgment: null,
  mail: {}
};
const EMPTY_CALC = {
  sims: [],
  version: 0,
  error: null,
  running: false,
  pending: 0,
  at: null,
  runId: null
};
const CANDIDATE_ERROR = '후보 A · B · C 모두 배치를 찾지 못했습니다.';
/** 조건 변경 요청 체크 두 묶음이 같은지(순서 무관) */
const sameIds = (a, b) => a.length === b.length && a.every(x => b.includes(x));
/** 체크 문구 하나를 지운다(없으면 같은 객체) */
const dropNote = (notes, key) => {
  if (!(key in notes)) return notes;
  const { [key]: _, ...rest } = notes;
  return rest;
};
/** 서버 확인 체크({ "B:DELAY-1": true })를 그 실행 몫만 갈아끼운다. 키는 `${runId}:${후보}:${리스크}`, 다른 실행의 키는 그대로 */
const mergeRunChecks = (prev, runId, serverChecks) => {
  if (runId == null) return prev;
  const p = `${runId}:`;
  const next = Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(p)));
  for (const [k, on] of Object.entries(serverChecks ?? {})) next[`${p}${k}`] = on;
  return next;
};

/** 실행의 후보 진행 → 처음 열 때 진행 표시(boot) 단계 */
const bootStep = run => {
  if (!run || DONE.includes(run.status)) return null;
  // 12-04 대기 중은 따로(BootCallout이 「계산 대기 중」, 경과 시간 없이)
  if (run.status === 'QUEUED') return 'queued';
  if (!(run.steps ?? []).some(s => s.name === 'RATES')) return 'rates';
  const a = run.candidates?.find(c => c.key === 'A');
  return a && a.status !== 'DONE' && a.status !== 'FAILED' ? 'A' : 'BC';
};
export function AppProvider({
  children
}) {
  const wsRev = useWorkspace();

  // ── 기준 시각 · 계획 조건 ──────────────────────────────────────────────
  const [datasets, setDatasets] = useState([]);
  const [scenarioId, setScenarioIdRaw] = useState(null);
  const [loadError, setLoadError] = useState(null);
  // 시나리오: 편집은 editScen(draft => { ... })로 복사본을 고쳐 통째로 바꾼다. 바뀔 때마다 version이 오른다(화면 버전, 서버 버전은 scen.server.version).
  const [scenState, setScenState] = useState({
    scen: null,
    version: 0
  });
  const scenRef = useRef(scenState);
  const scenarioIdRef = useRef(scenarioId);
  const replaceScen = useCallback(next => {
    scenRef.current = next;
    setScenState(next);
  }, []);
  // 후보: 서버 실행 결과. version = 이 후보들을 계산한 계획 조건 버전(지금 버전과 다르면 다시 계산 필요).
  const [calc, setCalc] = useState(EMPTY_CALC);
  const calcRef = useRef(calc);
  calcRef.current = calc;
  const [risks, setRisks] = useState({});
  const risksRef = useRef(risks);
  risksRef.current = risks;
  const [checks, setChecks] = useState({});
  // 체크 저장 결과 문구. checkNotes[key] = { kind: 'missing' | 'error', text } (404는 「리스크가 없습니다」, 그 밖은 오류)
  const [checkNotes, setCheckNotes] = useState({});
  // 「단독 반영 시」 미리 계산 상태(서버가 실행이 끝나면 요청마다 계산한다). whatIf[`${version}:${incId}`] = {state, totals}
  const [whatIf, setWhatIf] = useState({});
  const whatIfRef = useRef(whatIf);
  whatIfRef.current = whatIf;
  // 처음 열 때 · 다시 계산할 때 진행 {step: 'rates' | 'A' | 'BC', since}
  const [boot, setBoot] = useState(null);
  const bootRef = useRef(null);
  const runCtlRef = useRef(null); // 지금 지켜보는 실행(SSE)의 AbortController
  // 12-04 계산은 후보 비교에 들어갈 때만, 늘 하나만(utils/runPlan.js).
  const ownRunRef = useRef(null); // 이 화면이 접수한 실행 id. 기준 시각 · 계획 조건이 바뀌거나 화면을 닫으면 이것만 취소한다
  const openingRef = useRef(false); // 기준 시각을 여는 중(최근 실행을 아직 모름)
  const submittingRef = useRef(false); // 접수 요청 중(연달아 불려도 POST /runs는 한 번)
  const decidingRef = useRef(false); // 조건 변경 결정 · 되돌리기 중(서버가 재계산을 접수한다)
  const ensureRunRef = useRef(null);
  const tabRef = useRef('home');
  const cancelOwnRun = () => {
    const id = ownRunRef.current;
    ownRunRef.current = null;
    if (id != null) cancelRun(id); // 이미 끝났으면 서버가 409를 주고 cancelRun이 삼킨다
  };

  // 기준 시각이나 실행이 바뀌면 이전 응답은 버린다. 고치는 중인 계획 조건에는 하역 속도만 덧붙인다.
  const ratesRequestRef = useRef(null);
  const fillRates = useCallback(async (signal, planInputId = scenRef.current.scen?.server?.planInputId) => {
    const s = scenRef.current.scen;
    if (!s?.server || s.server.planInputId !== planInputId || s.ratesReady) return true;
    let request = ratesRequestRef.current;
    if (request?.planInputId !== planInputId || request.signal?.aborted) {
      request = { planInputId, signal, response: loadRates(planInputId, signal).catch(() => null) };
      ratesRequestRef.current = request;
    }
    const response = await request.response;
    if (ratesRequestRef.current === request) ratesRequestRef.current = null;
    const current = scenRef.current;
    if (signal?.aborted || current.scen?.server?.planInputId !== planInputId || current.scen.ratesReady) return true;
    if (request.signal?.aborted) return false;
    if (!response?.ready) return response?.legacy ?? false;
    if (savedRef.current?.server?.planInputId === planInputId) savedRef.current = withRates(savedRef.current, response.rates);
    replaceScen({
      scen: withRates(current.scen, response.rates),
      version: current.version
    });
    return true;
  }, [replaceScen]);

  /** 끝난 실행을 화면 후보 · 리스크 · 확인 표시로 */
  // fresh: 서버가 예전 결과를 쓰지 않고 새로 계산한 실행(실행 응답 fresh). 후보 비교 제목에 「새로 계산함」으로 보인다
  const applyRun = useCallback(async (runId, v, signal, fresh = false) => {
    const s = scenRef.current.scen;
    const res = await loadRunResult(runId, s, signal);
    if (signal?.aborted) return;
    // 12-04 배치를 못 찾은 후보가 있어도 찾은 후보는 보인다(그 칸만 「배치 못 찾음」). 하나도 없을 때만 비교할 수 없다
    const any = res.sims.length > 0;
    setCalc({
      sims: res.sims,
      version: v,
      availability: res.availability,
      error: any ? null : CANDIDATE_ERROR,
      running: false,
      pending: 0,
      at: nowText().slice(0, 16),
      runId,
      runVersion: v,
      fresh: Boolean(fresh)
    });
    setRisks(res.risks);
    setChecks(c => mergeRunChecks(c, runId, res.checks));
    // 후보 칸 이름(B 자리)은 서버가 고른 안
    await fillRates(signal);
    if (signal?.aborted) return;
    if (res.sims.length) replaceScen({
      scen: {
        ...scenRef.current.scen,
        presets: res.sims.map(x => x.preset),
        engineReady: true
      },
      version: scenRef.current.version
    });
  }, [replaceScen, fillRates]);

  /** 실행을 끝까지 지켜본다(SSE). 후보가 하나 끝날 때마다 끝난 후보까지 먼저 보인다(서버 ADR 0039, 실행 중에도 끝난 후보를 줌).
   *  나머지 후보는 「계산 중」(pending)이고, 확정 · 리스크는 실행이 다 끝난 뒤에 */
  const followRun = useCallback(async (runId, v, queued = false) => {
    runCtlRef.current?.abort();
    const ctl = new AbortController();
    runCtlRef.current = ctl;
    // 12-03 새 계산이 시작되면 이전 후보 · 리스크는 바로 비운다(흐린 이전 값 대신 A부터 「계산 중」)
    setCalc(c => ({
      ...c,
      sims: [],
      pending: 3,
      running: true,
      error: null,
      availability: null,
      runId,
      // 12-04 이 실행이 어느 화면 버전(계획 조건)의 계산인지. 후보 비교에 다시 들어올 때 같은 버전이면 새로 접수하지 않는다
      runVersion: v,
      idle: false,
      queued,
      fresh: false
    }));
    setRisks({});
    let shown = 0; // 지금 화면에 반영한 끝난 단계(후보 계산 · 그 후보 리스크) 수
    const showSoFar = async r => {
      const done = (r?.steps ?? []).filter(x => /^(SOLVE|RISK)_[ABC]$/.test(x.name)).length;
      if (done <= shown || DONE.includes(r?.status)) return;
      shown = done;
      const s = scenRef.current.scen;
      const res = await loadRunResult(runId, s, ctl.signal).catch(() => null);
      if (ctl.signal.aborted || !res?.sims.length || runCtlRef.current !== ctl) return;
      setCalc(c => ({
        ...c,
        sims: res.sims,
        version: v,
        running: true,
        pending: Math.max(0, 3 - res.sims.length),
        runId
      }));
      setRisks(res.risks);
    };
    try {
      const run = await watchRun(runId, r => {
        const step = bootStep(r);
        // 12-04 같은 단계면 시작 시각을 그대로 둔다(이벤트마다 새로 잡으면 경과 시간이 0으로 돌아가 「처음부터 다시 도는」 것처럼 보였다)
        setBoot(b => step ? b?.step === step ? b : {
          step,
          since: Date.now()
        } : null);
        // 대기 중(QUEUED)이면 화면은 「대기 중」이라고만 보인다(실행기는 계산을 하나씩 돌린다)
        if (runCtlRef.current === ctl) setCalc(c => c.runId === runId && c.queued !== isQueued(r) ? {
          ...c,
          queued: isQueued(r)
        } : c);
        showSoFar(r);
        // 하역 속도가 나오자마자(RATES 끝) 갈 수 있는 부두를 채운다. 후보는 실행이 끝날 때
        if ((r?.steps ?? []).some(x => x.name === 'RATES' && x.status === 'SUCCEEDED')) fillRates(ctl.signal);
      }, ctl.signal);
      setBoot(null);
      if (ctl.signal.aborted) return;
      if (run.status === 'FAILED' || run.status === 'CANCELLED') {
        setCalc(c => ({
          ...c,
          running: false,
          pending: 0,
          error: `후보를 계산하지 못했습니다: ${run.failureReason ?? run.status}`
        }));
        return;
      }
      await applyRun(runId, v, ctl.signal, run.fresh);
      logActivity('계산', run.status === 'PARTIAL' ? '일부 후보 미산출' : '다시 계산 완료', scenRef.current.scen?.name ?? '', `실행 ${runId}`);
    } catch (e) {
      setBoot(null);
      if (ctl.signal.aborted || e.name === 'AbortError') return;
      setCalc(c => ({
        ...c,
        running: false,
        pending: 0,
        error: `후보를 계산하지 못했습니다: ${e.message}`
      }));
    } finally {
      if (runCtlRef.current === ctl) runCtlRef.current = null;
    }
  }, [applyRun, fillRates]);
  const open = useCallback(async (id, initialDataset) => {
    // 앞 기준 시각에서 고친 계획 조건을 먼저 보낸다
    if (scenarioIdRef.current && scenarioIdRef.current !== id) await flushRef.current?.();
    // 12-04 기준 시각이 바뀌면 이 화면이 접수한 앞 계산은 취소한다(따라만 간 다른 사람 계산은 두기)
    if (scenarioIdRef.current && scenarioIdRef.current !== id) cancelOwnRun();
    openingRef.current = true; // 여는 동안은 후보 비교 진입(ensureRun)이 접수하지 않는다
    setLoadError(null);
    bootRef.current?.abort();
    runCtlRef.current?.abort();
    dropConditionRun();
    setConditionView(null);
    const ctl = new AbortController();
    bootRef.current = ctl;
    // 기준 시각이 바뀌면 앞 시각의 결정 · 리스크 확인 · 미리 계산을 버린다
    if (scenarioIdRef.current !== id) {
      setMailDecision(null);
      setChecks({});
      setCheckNotes({});
      setWhatIf({});
      setRisks({});
    }
    if (scenRef.current.scen && scenarioIdRef.current !== id) {
      replaceScen({
        scen: null,
        version: scenRef.current.version + 1
      });
      setCalc(EMPTY_CALC);
    }
    setScenarioIdRaw(id);
    setBoot({
      step: 'rates',
      since: Date.now()
    });
    const ds = initialDataset ?? datasetsRef.current.find(d => d.id === id.split('@')[0]);
    let scen;
    try {
      const days = ds?.days ?? 3;
      let pi = await findPlanInput(id, days, ctl.signal);
      let previewed = false;
      if (!pi) {
        // 12-05 저장된 입력이 없는 기준 시각: 저장 없는 미리보기로 운영현황 · 간트를 먼저 보이고,
        //   이어서 뒤에서 입력을 만들고(현재 선택 · 하역 속도 준비 · 시연 요청 메일은 기존대로) 상세로 바꿔 끼운다
        // 미리보기를 못 받으면(서버가 아직 예전 버전 · 일시 오류) 예전처럼 입력을 만든 뒤 연다
        const preview = await loadPreviewScen(id, days, ds?.label, ctl.signal).catch(e => {
          if (ctl.signal.aborted || e.name === 'AbortError') throw e;
          return null;
        });
        if (ctl.signal.aborted) return;
        if (preview) {
          scenarioIdRef.current = id;
          replaceScen({
            scen: preview,
            version: scenRef.current.version + 1
          });
          savedRef.current = preview;
          previewed = true;
        }
        pi = await findOrCreatePlanInput(id, days, ctl.signal);
      }
      [scen] = await Promise.all([
        loadServerScen(pi, {
          scenarioId: id,
          datasetLabel: ds?.label,
          // 미리보기를 이미 보였으면 탱크는 아래에서 따로 받는다(첫 화면과 같은 방식)
          includeTanks: !initialDataset && !previewed,
          signal: ctl.signal
        }),
        selectPlanInput(pi.id, ctl.signal)
      ]);
    } catch (e) {
      if (ctl.signal.aborted) return;
      openingRef.current = false;
      setBoot(null);
      throw e;
    }
    if (ctl.signal.aborted) return;
    // 서버 요청 메일 상태(반영 · 반영하지 않음 · 읽음)를 화면 메일함 상태로
    for (const inc of scen.incidents) restoreAlertStatus(`inc:${id}:${inc.id}`, inc.status ? {
      status: inc.status,
      at: '',
      who: ''
    } : null);
    scenarioIdRef.current = id;
    const v = scenRef.current.version + 1;
    replaceScen({
      scen,
      version: v
    });
    savedRef.current = scen;
    syncHistoryRef.current(scen);
    // 12-04 이 입력 버전의 실행: 서버의 최근 실행(GET /runs/latest)을 보기만 한다. 끝났으면 보이고, 기다리거나 돌면 따라간다.
    //   없거나 실패 · 취소면 접수하지 않는다(계산 전). 접수는 후보 비교에 들어갈 때(ensureRun)와 「다시 계산」에서만.
    try {
      const tanksReady = scen.tanksReady ? null : loadTanks(scen.server.planInputId, ctl.signal).then(tanks => {
        if (ctl.signal.aborted) return;
        const current = scenRef.current;
        replaceScen({ scen: { ...current.scen, ...tanks, tanksReady: true }, version: current.version });
        savedRef.current = { ...savedRef.current, ...tanks, tanksReady: true };
      }).catch(error => {
        if (ctl.signal.aborted) return;
        const current = scenRef.current;
        replaceScen({
          scen: { ...current.scen, tanksError: error.message },
          version: current.version
        });
        throw error;
      });
      const [run] = await Promise.all([latestRun(scen.server, ctl.signal), tanksReady]);
      if (ctl.signal.aborted) return;
      const plan = openPlan(run);
      openingRef.current = false;
      if (plan === 'show') {
        setBoot(null);
        setCalc(c => ({
          ...c,
          running: true,
          runVersion: v
        }));
        await applyRun(run.id, v, ctl.signal, run.fresh);
      } else if (plan === 'follow') {
        followRun(run.id, v, isQueued(run));
      } else {
        setBoot(null);
        setCalc({
          ...EMPTY_CALC,
          idle: true
        });
        // 이미 후보 비교 화면에 있으면 지금 접수한다
        if (tabRef.current === 'compare') ensureRunRef.current?.();
      }
    } catch (e) {
      if (ctl.signal.aborted) return;
      openingRef.current = false;
      setBoot(null);
      setCalc(c => ({
        ...c,
        running: false,
        error: `후보를 계산하지 못했습니다: ${e.message}`
      }));
    }
  }, [replaceScen, applyRun, followRun]); // eslint-disable-line react-hooks/exhaustive-deps

  const datasetsRef = useRef(datasets);
  datasetsRef.current = datasets;
  // 스케줄러로 로그인하면 데이터 목록을 읽고 기본 기준 시각을 연다(로그아웃하면 비운다)
  const isSchedulerNow = ws.roleId === 'scheduler';
  useEffect(() => {
    if (!isSchedulerNow) return;
    const ctl = new AbortController();
    const fail = error => {
      if (!ctl.signal.aborted && error.name !== 'AbortError') setLoadError(error.message);
    };
    let startedFromSummary = false;
    loadServerIndex(ctl.signal, dataset => {
      startedFromSummary = true;
      open(`${dataset.id}@${dataset.default_start}`, dataset).catch(fail);
    }).then(idx => {
      if (ctl.signal.aborted) return;
      setDatasets(idx);
      datasetsRef.current = idx;
      if (startedFromSummary) return;
      const d = idx.at(-1);
      if (d) return open(`${d.id}@${d.default_start}`);
      setLoadError('서버에 데이터가 없습니다. 관리자가 데이터 묶음을 적재해야 합니다.');
    }).catch(fail);
    return () => ctl.abort();
  }, [isSchedulerNow, open]);
  const setScenarioId = useCallback(id => {
    if (id === scenarioIdRef.current) return;
    logActivity('시나리오', '데이터셋 전환', id, `${scenarioIdRef.current} → ${id}`);
    open(id).catch(e => {
      if (e.name !== 'AbortError') setLoadError(e.message);
    });
  }, [open]);
  const {
    scen,
    version
  } = scenState;
  const ratePlanInputId = scen?.server?.planInputId;
  const ratesReady = scen?.ratesReady;
  useEffect(() => {
    if (ratePlanInputId == null || ratesReady) return;
    const ctl = new AbortController();
    let timer;
    let remaining = 8;
    const poll = async () => {
      if (await fillRates(ctl.signal, ratePlanInputId) || ctl.signal.aborted) return;
      if (--remaining > 0) timer = setTimeout(poll, 1000);
    };
    poll();
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [ratePlanInputId, ratesReady, fillRates]);
  // 계획 조건 고치기: 화면만 바로 바꾸고, 서버에는 모아서 보낸다(flushEdits). 서버는 보낼 때마다 계획 조건 전체 사본(버전)을 하나 쌓으므로
  //   칸마다 보내지 않는다. 보내는 때: 계획 조건 화면을 떠날 때 · 다시 계산 · 조건 변경 결정 · 되돌리기 · 다른 기준 시각 · 로그아웃.
  //   마지막으로 서버와 맞춘 계획 조건(savedRef)과 지금 화면의 차이만 보내므로, 같은 칸을 여러 번 고쳐도 변경 하나 · 버전 하나다.
  const saveQueue = useRef(Promise.resolve());
  const savedRef = useRef(null);
  const editScen = useCallback(fn => {
    const prev = scenRef.current;
    // 12-05 미리보기는 곧 저장된 입력으로 바뀐다. 그 사이 고친 칸이 사라지지 않게 그동안은 고치지 않는다(계획 조건은 로딩 표시)
    if (prev.scen?.preview) return;
    const draft = structuredClone(prev.scen);
    fn(draft);
    replaceScen({
      scen: draft,
      version: prev.version + 1
    });
    for (const change of diffScen(prev.scen, draft)) recordChange(scenarioIdRef.current, change);
  }, [replaceScen]);
  /** 안 보낸 계획 조건 변경을 서버에 한 번에 보낸다(한 줄로 세움). 서버가 거절하면 마지막으로 저장한 계획 조건으로 되돌린다 */
  const flushEdits = useCallback(() => {
    saveQueue.current = saveQueue.current.then(async () => {
      const cur = scenRef.current.scen;
      const base = savedRef.current;
      if (!cur?.server || !base?.server || base.server.planInputId !== cur.server.planInputId) return;
      const changes = editChanges(base, cur);
      if (!changes.length) return;
      try {
        const nextVersion = await saveEdits(base.server, changes);
        savedRef.current = {
          ...cur,
          server: {
            ...cur.server,
            version: nextVersion
          }
        };
        const now = scenRef.current;
        replaceScen({
          scen: {
            ...now.scen,
            server: {
              ...now.scen.server,
              version: nextVersion
            }
          },
          version: now.version
        });
        logActivity('입력', '계획 조건 저장', cur.name, `변경 ${changes.length}건 → 계획 입력 v${nextVersion}`);
        syncHistoryRef.current(cur);
      } catch (e) {
        replaceScen({
          scen: base,
          version: scenRef.current.version + 1
        });
        setCalc(c => ({
          ...c,
          error: `계획 조건을 저장하지 못해 고친 내용을 되돌렸습니다: ${e.message}`
        }));
      }
    });
    return saveQueue.current;
  }, [replaceScen]);
  /** 서버 변경 이력(INPUT-08)으로 화면 변경 이력(선박 카드 · 메일함)을 바꾼다 */
  const syncHistoryRef = useRef(null);
  syncHistoryRef.current = s => {
    if (!s?.server) return;
    const id = s.id;
    loadHistory(s.server.planInputId).then(entries => {
      if (scenarioIdRef.current === id) setServerHistory(id, entries);
    }).catch(() => {/* 화면 기록 그대로 */});
  };
  const flushRef = useRef(flushEdits);
  flushRef.current = flushEdits;

  // 다시 계산: 지금 계획 조건(서버 최신 버전)으로 서버 실행을 접수하고 끝까지 지켜본다.
  //   12-07 스케줄러가 직접 누른 계산이라 새로 계산(fresh)한다(같은 조건의 예전 결과를 복사하지 않게). 후보 비교 진입(ensureRun)과 메일 결정은 그대로
  //   부르는 곳: 후보 비교 「다시 계산」, 계획 조건이 바뀐 상태의 「계산하기」
  const recalc = useCallback(async () => {
    // 12-04 접수 요청 중이면 다시 보내지 않는다(연타로 같은 계산이 둘 생기지 않게)
    if (submittingRef.current) return;
    submittingRef.current = true;
    // 12-07 접수 중임을 같은 클릭 안에서 바로 표시한다. 계획 조건 「계산하기」가 recalc와 이동을 함께 할 때, 그 렌더에서 조건 반영 effect가
    //   예전 기준 후보로 조건 반영 계산을 접수하지 않게(effect는 기준 계산 중이면 기다린다)
    //   이미 계산 중이면 건드리지 않는다. 되돌릴 때도 여기서 세운 표시만 내린다(그사이 앞 실행이 끝났어도 「계산 중」으로 굳지 않게)
    const marked = !calcRef.current.running;
    if (marked) setCalc(c => ({
      ...c,
      running: true
    }));
    // 실패하거나 중단하면 접수 중 표시와, 이 계산을 기다리던 조건 반영 요청(afterBase)을 되돌린다(예전 기준으로 접수되지 않게)
    const undo = (error = null) => {
      submittingRef.current = false;
      setCondRequest([]);
      if (marked || error) setCalc(c => ({
        ...c,
        ...(marked ? {
          running: false
        } : {}),
        ...(error ? {
          error
        } : {})
      }));
    };
    try {
      await flushEdits();
    } catch (e) {
      undo(`계획 조건을 저장하지 못해 다시 계산하지 못했습니다: ${e.message}`);
      return;
    }
    const {
      scen: s,
      version: v
    } = scenRef.current;
    if (!s?.server) {
      undo();
      return;
    }
    // 12-04 이 화면이 접수한 앞 계산만 취소한다(따라만 간 다른 사람 계산은 두기)
    cancelOwnRun();
    dropConditionRun();
    setConditionView(null);
    setCalc(c => ({
      ...c,
      sims: [],
      running: true,
      pending: 3,
      availability: null,
      error: null,
      runId: null
    })); // 이전 후보가 보이지 않게
    setRisks({});
    logActivity('계산', '다시 계산 요청', s.name, `계획 조건 v${s.server.version}`);
    try {
      let run;
      try {
        run = await submitRun(s.server, undefined, {
          fresh: true
        });
      } finally {
        submittingRef.current = false;
      }
      ownRunRef.current = run.id;
      setWhatIf({});
      await followRun(run.id, v);
    } catch (e) {
      if (e.name === 'AbortError') return;
      setCondRequest([]); // 접수 실패: 이 계산을 기다리던 조건 반영 요청도 버린다(예전 기준으로 접수되지 않게)
      setCalc(c => ({
        ...c,
        running: false,
        pending: 0,
        error: e.message
      }));
    }
  }, [followRun, flushEdits]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * 12-04 후보 비교에 들어갈 때 계산을 맞춘다. 계산을 접수하는 곳은 여기와 「다시 계산」뿐이다.
   * 지금 화면 버전의 결과를 보이거나 그 계산을 따라가는 중이면 아무것도 안 한다. 아니면(계획 조건을 고쳤거나 계산 전) 이 화면이 접수한
   * 앞 계산을 취소하고, 바로 직전에 최근 실행을 다시 본 뒤(다른 사람이 막 접수했을 수 있음) 끝났으면 보이고 · 돌면 따라가고 · 없으면 접수한다.
   */
  const ensureRun = useCallback(async () => {
    if (submittingRef.current || openingRef.current || decidingRef.current || ws.roleId !== 'scheduler') return;
    if (!scenRef.current.scen?.server) return;
    submittingRef.current = true;
    try {
      await flushEdits();
      const {
        scen: s,
        version: v
      } = scenRef.current;
      if (!s?.server) return;
      const c = calcRef.current;
      // 지금 화면 버전의 계산을 보이거나 · 따라가거나 · 그 계산이 실패했으면 그대로 둔다(실패를 다시 돌리는 것은 「다시 계산」만)
      if (c.settling || !c.idle && c.runVersion === v && (c.running || c.sims.length > 0 || c.error)) return;
      cancelOwnRun();
      const run = await latestRun(s.server);
      const plan = openPlan(run);
      if (plan === 'show') {
        setCalc(x => ({
          ...x,
          running: true,
          runVersion: v,
          idle: false
        }));
        await applyRun(run.id, v, undefined, run.fresh);
        return;
      }
      if (plan === 'follow') {
        followRun(run.id, v, isQueued(run));
        return;
      }
      setBoot({
        step: 'rates',
        since: Date.now()
      });
      setCalc(x => ({
        ...x,
        sims: [],
        running: true,
        pending: 3,
        availability: null,
        error: null,
        runId: null,
        idle: false
      }));
      setRisks({});
      logActivity('계산', '후보 비교에서 계산 접수', s.name, `계획 조건 v${s.server.version}`);
      const next = await submitRun(s.server);
      ownRunRef.current = next.id;
      followRun(next.id, v, isQueued(next));
    } catch (e) {
      if (e.name === 'AbortError') return;
      setBoot(null);
      setCalc(x => ({
        ...x,
        running: false,
        pending: 0,
        error: `후보를 계산하지 못했습니다: ${e.message}`
      }));
    } finally {
      submittingRef.current = false;
    }
  }, [applyRun, followRun, flushEdits]); // eslint-disable-line react-hooks/exhaustive-deps
  ensureRunRef.current = ensureRun;
  const result = useMemo(() => ({
    candidates: calc.sims,
    error: loadError ?? (scen ? null : '데이터셋을 불러오는 중입니다'),
    loading: !scen && !loadError,
    boot,
    // 계획 조건이 후보 계산 뒤에 바뀜. 12-05 보이는 후보가 있을 때만 판단한다(기준 시각을 새로 열어 아직 계산 전이면 바뀐 게 아니다)
    stale: !!scen && calc.sims.length > 0 && calc.version !== version,
    running: calc.running,
    pending: calc.pending ?? 0,
    runId: calc.runId,
    // 12-07 보이는 후보가 서버가 새로 계산한 것(예전 결과 복사 아님)
    fresh: Boolean(calc.fresh) && calc.version === version,
    settling: Boolean(calc.settling),
    calcError: calc.error,
    calcAt: calc.at,
    availability: calc.version === version ? calc.availability : null,
    baseline: null,
    // 12-04 따라가는 실행이 아직 실행기에 들어가지 않음(앞선 계산이 끝나면 시작) · 계산 전(후보 비교에 들어가면 접수)
    queued: Boolean(calc.running && calc.queued),
    idle: Boolean(calc.idle)
  }), [calc, scen, version, loadError, boot]);
  const all = result.candidates;

  // ── 「반영하면?」 미리 계산: 서버가 실행이 끝나면 정하지 않은 요청마다 계산한다(CAND-04). 끝날 때까지 10초마다 본다 ──
  const pendingIncs = useMemo(() => (scen?.incidents ?? []).filter(i => {
    const s = ws.inbox[`inc:${scenarioIdRef.current}:${i.id}`]?.status;
    return i.change && s !== 'applied' && s !== 'dismissed';
  }), [scen, wsRev]); // eslint-disable-line react-hooks/exhaustive-deps
  const pendingRef = useRef(pendingIncs);
  pendingRef.current = pendingIncs;
  const whatIfKey = useCallback(incId => `${scenRef.current.version}:${incId}`, []);

  // 12-03 조건 반영(서버 ADR 0043): 체크한 조건 변경 요청을 모두 넣고 엔진을 한 번 돌린 A · B · C를 「한 단계 들어가」 본다.
  //   기준 후보(calc)는 그대로 두어 「← 기준으로」면 바로 돌아오고, 같은 체크면 서버가 아까 계산을 그대로 준다.
  //   conditionView = {incIds, runId, sims, risks, running, pending, availability, error}
  const [conditionView, setConditionView] = useState(null);
  const conditionViewRef = useRef(null);
  conditionViewRef.current = conditionView;
  const conditionCtlRef = useRef(null);
  // 12-07 조건 반영 계산을 버린다: 화면은 따라가기를 멈추고, 서버에서 아직 돌고 있으면 진행도와 상관없이 취소한다(돌리던 결과는 쓰지 않음).
  //   안 그러면 버린 계산이 엔진을 계속 붙잡아 새로 체크한 조건의 계산이 그 뒤에서 기다린다
  const dropConditionRun = () => {
    conditionCtlRef.current?.abort();
    conditionCtlRef.current = null;
    const v = conditionViewRef.current;
    if (v?.running && v.runId != null) cancelRun(v.runId);
  };
  // 12-03 체크박스는 계속 켜고 끈다(condSel). 계산한 조합은 기준 실행마다 저장해 두고(condCache), 다시 그 조합이 되면 바로 띄운다.
  //   서버에는 결정하지 않는다 — 확정할 때 체크한 조건을 한 번에 반영한다(Compare fix). 체크를 풀면 그게 되돌리기다.
  const [condSel, setCondSel] = useState([]);
  // 12-07 마지막으로 「계산하기」(조건 반영)한 체크. 기준 후보가 아직 없거나 새로 계산되면 기준이 끝난 뒤 이 체크로 다시 들어간다(아래 effect)
  const [condRequest, setCondRequest] = useState([]);
  const condCacheRef = useRef(new Map());
  const condKey = ids => `${calcRef.current.runId}:${[...ids].sort((a, b) => String(a).localeCompare(String(b))).join(',')}`;
  const toggleCondition = useCallback(incId => {
    const cur = condSelRef.current;
    const next = cur.includes(incId) ? cur.filter(x => x !== incId) : [...cur, incId];
    setCondSel(next);
    if (!next.length) {
      dropConditionRun();
      setConditionView(null);
      return;
    }
    const hit = condCacheRef.current.get(condKey(next));
    if (hit) {
      dropConditionRun();
      setConditionView({
        ...hit,
        incIds: next
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const condSelRef = useRef(condSel);
  condSelRef.current = condSel;
  const condCached = useCallback(ids => condCacheRef.current.has(condKey(ids)), []); // eslint-disable-line react-hooks/exhaustive-deps
  // afterBase: 기준 후보를 지금 새로 계산하는 중이라(계획 조건 「계산하기」의 recalc) 체크만 남기고, 기준이 끝나면 아래 effect가 들어간다
  const enterConditionView = useCallback(async (incIds, {
    afterBase = false
  } = {}) => {
    const s = scenRef.current.scen;
    const baseRunId = calcRef.current.runId;
    if (!s?.server || !incIds.length) return;
    setCondRequest(incIds); // 기준 후보가 없으면 기준 계산이 끝난 뒤 이 체크로 들어간다
    if (!baseRunId || afterBase) return;
    // 같은 체크를 이미 보고 있거나 계산 중이면 다시 접수하지 않는다(계획 조건에서 돌아와 「계산하기」를 또 눌러도 그 결과 그대로)
    const shown = conditionViewRef.current;
    if (shown && !shown.error && sameIds(shown.incIds, incIds) && (shown.running || shown.sims.length)) return;
    const key = condKey(incIds);
    const hit = condCacheRef.current.get(key);
    if (hit) {
      dropConditionRun();
      setConditionView({
        ...hit,
        incIds
      });
      return;
    }
    dropConditionRun(); // 다른 체크로 돌던 계산은 멈추고 버린 뒤 새 체크로 접수한다
    const ctl = new AbortController();
    conditionCtlRef.current = ctl;
    const serverIds = incIds.map(id => s.incidents.find(i => i.id === id)?.serverId).filter(x => x != null);
    setConditionView({
      incIds,
      runId: null,
      sims: [],
      risks: {},
      running: true,
      pending: 3,
      availability: null,
      error: null
    });
    const mine = () => !ctl.signal.aborted && conditionCtlRef.current === ctl;
    try {
      const item = await post(`/runs/${baseRunId}/what-ifs`, {
        incidentIds: serverIds
      });
      if (!mine()) {
        // 접수 응답을 기다리는 사이에 버렸으면(다른 체크 · 기준 바뀜) 그 계산도 취소한다
        if (item.state !== 'DONE' && item.runId != null) cancelRun(item.runId);
        return;
      }
      const runId = item.runId;
      setConditionView(v => v && {
        ...v,
        runId
      });
      if (item.state !== 'DONE') {
        let shown = 0;
        const run = await watchRun(runId, async r => {
          const done = (r?.steps ?? []).filter(x => /^(SOLVE|RISK)_[ABC]$/.test(x.name)).length;
          if (done <= shown || DONE.includes(r?.status)) return;
          shown = done;
          const res = await loadRunResult(runId, scenRef.current.scen, ctl.signal).catch(() => null);
          if (!mine() || !res?.sims.length) return;
          setConditionView(v => v && v.runId === runId && {
            ...v,
            sims: res.sims,
            risks: res.risks,
            pending: Math.max(0, 3 - res.sims.length)
          });
          setChecks(c => mergeRunChecks(c, runId, res.checks));
        }, ctl.signal);
        if (!mine()) return;
        if (run.status === 'FAILED' || run.status === 'CANCELLED') {
          setConditionView(v => v && {
            ...v,
            running: false,
            pending: 0,
            error: `조건 반영 계산을 하지 못했습니다: ${run.failureReason ?? run.status}`
          });
          return;
        }
      }
      const res = await loadRunResult(runId, scenRef.current.scen, ctl.signal);
      if (!mine()) return;
      const done = {
        incIds,
        runId,
        sims: res.sims,
        risks: res.risks,
        availability: res.availability,
        running: false,
        pending: 0,
        error: null
      };
      if (res.sims.length) condCacheRef.current.set(key, done);
      setConditionView(v => v && v.runId === runId && done);
      setChecks(c => mergeRunChecks(c, runId, res.checks));
    } catch (e) {
      if (!mine() || e.name === 'AbortError') return;
      setConditionView(v => v && {
        ...v,
        running: false,
        pending: 0,
        error: `조건 반영 계산을 하지 못했습니다: ${e.message}`
      });
    }
  }, []);

  // 기준 후보가 바뀌면(다시 계산 · 결정) 조건 반영 화면만 비운다. 체크와 마지막 「계산하기」는 남겨 기준이 끝나면 다시 들어간다(아래 effect).
  //   저장해 둔 조합은 기준 실행 id로 나뉘어 있어 그대로 둔다
  useEffect(() => {
    dropConditionRun();
    setConditionView(null);
  }, [calc.runId]);
  // 날짜를 바꾸면 체크도 비운다
  useEffect(() => {
    setCondSel([]);
    setCondRequest([]);
  }, [scenarioId]);
  const [tab, setTab] = useState('home');
  tabRef.current = tab;
  const prevTabRef = useRef(tab);
  useEffect(() => {
    if (prevTabRef.current === 'input' && tab !== 'input') flushRef.current();
    prevTabRef.current = tab;
  }, [tab]);
  // 12-04 후보 비교에 들어가면 그때 계산을 맞춘다(ensureRun). 기준 시각을 여는 중이면 open이 끝날 때 부른다.
  const scenLoaded = Boolean(scen?.server);
  useEffect(() => {
    if (tab === 'compare' && scenLoaded) ensureRunRef.current?.();
  }, [tab, scenLoaded]);
  // 12-07 마지막으로 「계산하기」한 체크가 지금 체크와 같으면, 후보 비교에서 기준 후보가 준비되는 대로 그 조건 반영 결과를 보인다
  //   (계획 조건에서 체크하고 「계산하기」를 눌렀는데 기준 후보가 없었거나, 기준이 다시 계산된 경우). 이미 결정한 요청은 뺀다
  useEffect(() => {
    if (tab !== 'compare' || conditionView || !condRequest.length) return;
    if (!calc.runId || calc.running || !calc.sims.length) return;
    const pend = new Set(pendingIncs.map(i => i.id));
    const ids = condRequest.filter(id => pend.has(id));
    if (ids.length && sameIds(ids, condSel.filter(id => pend.has(id)))) enterConditionView(ids);
  }, [tab, conditionView, condRequest, condSel, calc.runId, calc.running, calc.sims.length, pendingIncs, enterConditionView]);
  // 화면을 닫을 때 이 화면이 접수한 계산이 아직 대기 중이면 취소한다(돌고 있으면 다른 사람이 같이 볼 수 있어 둔다)
  useEffect(() => {
    const onLeave = e => {
      if (e.persisted) return; // 뒤로 가기 캐시에 남는 화면은 다시 보일 수 있어 취소하지 않는다
      const id = ownRunRef.current;
      const c = calcRef.current;
      if (id != null && c.runId === id && c.running && c.queued) cancelRunOnLeave(id);
    };
    window.addEventListener('pagehide', onLeave);
    return () => window.removeEventListener('pagehide', onLeave);
  }, []);
  const [focusId, setFocusId] = useState('A');
  // 메일함에서 처음 펼칠 분류(왼쪽 메뉴의 「돌발 상황」을 누르면 'incident')
  const [mailFilter, setMailFilter] = useState('all');
  useEffect(() => {
    setFocusId(id => all.some(c => c.id === id) ? id : all[0]?.id ?? 'A');
  }, [all]);

  // 선박 카드. at = 지도 시각(지도에서 열 때만), mode = 'card' | 'evidence'
  const [drawer, setDrawer] = useState(null);
  const openVessel = useCallback((simId, vid, opts = {}) => setDrawer({
    simId,
    vid,
    at: opts.at ?? null,
    mode: opts.mode ?? 'card'
  }), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);
  useEffect(() => {
    const s = scenRef.current.scen;
    if (!drawer?.vid || !s?.server) return;
    const ctl = new AbortController();
    loadNotes(s.server.planInputId, drawer.vid, ctl.signal).then(notes => setServerNotes(s.id, drawer.vid, notes)).catch(() => {});
    return () => ctl.abort();
  }, [drawer?.vid, scen?.server?.planInputId]);
  const drawerSim = drawer && (drawer.simId === 'existing' ? scen?.existing : all.find(s => s.id === drawer.simId) ?? all[0] ?? scen?.existing); // 운영 현황의 기존 계획

  const role = ws.roleId ? currentRole() : null;
  const isScheduler = ws.roleId === 'scheduler';

  // 12-02 로그인 상태는 서버 세션이다. 처음 열 때 GET /api/auth/me로 이어 받고(새로고침해도 로그인 유지),
  //   어느 요청이든 401(세션 만료 · 비활성화 · 역할 변경)이면 로그인 화면으로 보낸다.
  const [auth, setAuth] = useState({
    ready: false,
    notice: null
  });
  const [teamsReady, setTeamsReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const ctl = new AbortController();
    // 팀 목록은 가입/권한 선택지다. 세션 확인과 업무 데이터 시작을 막지 않는다.
    loadTeams(ctl.signal).then(() => {
      if (alive) setTeamsReady(true);
    });
    fetchMe(ctl.signal).then(account => {
      if (!alive) return;
      if (account) {
        setAccount(account);
        setTab(ROLES[account.roleId].home ?? 'home');
      }
      setAuth({
        ready: true,
        notice: null
      });
    }).catch(e => {
      if (alive) setAuth({
        ready: true,
        notice: `서버에 연결하지 못했습니다: ${e.message}`
      });
    });
    setUnauthorizedHandler(() => {
      if (!ws.roleId) return;
      setAccount(null);
      setDrawer(null);
      setTourIdx(null);
      setAuth({
        ready: true,
        notice: '로그인이 끝났습니다. 다시 로그인해 주세요.'
      });
    });
    return () => {
      alive = false;
      ctl.abort();
      setUnauthorizedHandler(null);
    };
  }, []);

  // 권한 밖 화면을 가리키면 그 계정의 첫 화면으로 보낸다.
  const go = useCallback(target => {
    const next = target === 'risk' ? 'compare' : target === 'report' ? 'mail' : target;
    const g = groupOf(next);
    setTab(ws.roleId && g && !canUse(ws.roleId, g) ? ROLES[ws.roleId].home : next);
  }, []);

  // 리스크 확인 체크(스케줄러). 키는 `${runId}:${candId}:${riskId}`(runId = 그 후보를 만든 실행, 조건 반영이면 What-If 실행). 서버(RISK-02)에 남긴다.
  //   404는 그 실행의 그 후보에 이 리스크가 없다는 뜻이라 체크를 그대로 두고 「리스크가 없습니다」를 보인다. 그 밖의 실패는 되돌리고 체크 목록에 오류를 보인다.
  const setCheck = useCallback((key, on) => {
    setChecks(c => ({
      ...c,
      [key]: on
    }));
    setCheckNotes(n => dropNote(n, key));
    const [runId, candId, ...rest] = key.split(':');
    if (!runId || runId === 'undefined' || runId === 'null') return;
    setRiskCheck(runId, candId, rest.join(':'), on).then(() => {
      setCheckNotes(n => dropNote(n, key));
    }, e => {
      if (e instanceof ApiError && e.status === 404) {
        setCheckNotes(n => ({
          ...n,
          [key]: {
            kind: 'missing',
            text: '리스크가 없습니다. 이 계산 결과에는 이 리스크가 없어 따로 확인할 것이 없습니다.'
          }
        }));
        return;
      }
      setChecks(c => ({
        ...c,
        [key]: !on
      }));
      setCheckNotes(n => ({
        ...n,
        [key]: {
          kind: 'error',
          text: `리스크 확인을 저장하지 못했습니다: ${e.message}`
        }
      }));
    });
  }, []);

  /** 확정 · 취소 뒤 탱크 재고 흐름만 서버 기준(확정 계획 · 실제 기록)으로 다시 받는다. 후보는 그대로 */
  const refreshTanks = useCallback(async () => {
    const s = scenRef.current.scen;
    if (!s?.server) return;
    const t = await loadTanks(s.server.planInputId).catch(() => null);
    const cur = scenRef.current;
    if (t && cur.scen?.server?.planInputId === s.server.planInputId) replaceScen({
      scen: {
        ...cur.scen,
        ...t
      },
      version: cur.version
    });
  }, [replaceScen]);
  // ── 확정 · 취소 (5단계) — 서버 DECISION-01에도 남기고, 서버 확정 일정을 화면 확정 기록으로 받는다 ──
  useEffect(() => {
    setPlanServerHooks({
      onFix: async ({
        plan,
        cand,
        scen: s,
        requestId,
        reason,
        recheck,
        alternativeSlot
      }) => {
        if (!cand.server || !s?.server) return;
        try {
          const res = await post(`/runs/${cand.server.runId}/decisions`, {
            action: 'SELECT',
            candidateKey: cand.server.key,
            planInputVersion: s.server.version,
            reason,
            recheck: recheck || null,
            alternativeSlot: alternativeSlot && alternativeSlot !== cand.server.key ? alternativeSlot : null
          }, {
            idempotencyKey: requestId
          });
          plan.serverRunId = cand.server.runId;
          markPlanSaved(plan, res);
          refreshTanks();
        } catch (e) {
          dropPlan(plan);
          setCalc(c => ({
            ...c,
            error: `확정을 서버에 저장하지 못했습니다: ${e.message}`
          }));
        }
      },
      onAddNote: async (scenarioId, vid, text) => {
        const s = scenRef.current.scen;
        if (!s?.server || s.id !== scenarioId) return;
        try {
          setServerNotes(scenarioId, vid, await addServerNote(s.server.planInputId, vid, text));
        } catch (e) {
          setCalc(c => ({
            ...c,
            error: `메모를 저장하지 못했습니다: ${e.message}`
          }));
        }
      },
      onRemoveNote: async (scenarioId, vid, noteId) => {
        const s = scenRef.current.scen;
        if (!s?.server || s.id !== scenarioId || String(noteId).startsWith('local-')) return;
        try {
          await removeServerNote(s.server.planInputId, vid, noteId);
          setServerNotes(scenarioId, vid, await loadNotes(s.server.planInputId, vid));
        } catch (e) {
          setCalc(c => ({
            ...c,
            error: `메모를 지우지 못했습니다: ${e.message}`
          }));
        }
      },
      onAlertRead: id => {
        if (!String(id).startsWith('srv:')) return;
        setAlertRead(Number(id.slice(4))).catch(() => {/* 다음에 다시 읽음으로 */});
      },
      onSendMail: async entry => {
        const decisionId = activePlan()?.serverDecisionId ?? null;
        if (entry.kind === 'notice' && !decisionId) return;
        try {
          await recordMail({
            ...entry,
            decisionId
          }, `mail-${entry.id}-${entry.groupId}-${Date.now()}`);
        } catch (e) {
          setCalc(c => ({
            ...c,
            error: `메일을 서버에 기록하지 못했습니다: ${e.message}`
          }));
        }
      },
      onCancel: async (plan, reason) => {
        const runId = plan.serverRunId ?? calcRef.current.runId;
        const s = scenRef.current.scen;
        if (!runId || !s?.server) return;
        try {
          await post(`/runs/${runId}/decisions`, {
            action: 'CANCEL',
            planInputVersion: s.server.version,
            reason: reason || null
          }, {
            idempotencyKey: true
          });
          refreshTanks();
        } catch (e) {
          plan.cancelled = false;
          setCalc(c => ({
            ...c,
            error: `확정 취소를 서버에 저장하지 못했습니다: ${e.message}`
          }));
        }
      }
    });
    return () => setPlanServerHooks(null);
  }, []);
  // 스케줄러 · 이용자로 로그인하면 서버의 적용 중인 확정을 받아 둔다(다른 브라우저에서 한 확정 · 새로고침 뒤에도 보임)
  // 이용자 · 지불 · 계약 담당은 계획을 열지 않으므로 화면 기준 시각을 먼저 맞춘다: 이 브라우저에서 고른 시각, 없으면 스케줄러 기준 시각.
  // scheduleKnown: null 모름 · false 확정 없음 · true 기준 시각 맞춤. schedulerAt: 그 확정의 스케줄러 기준 시각(고르기 화면의 기본값)
  const roleNow = ws.roleId;
  const [scheduleKnown, setScheduleKnown] = useState(null);
  const [schedulerAt, setSchedulerAt] = useState(null);
  useEffect(() => {
    setScheduleKnown(null);
    setSchedulerAt(null);
    if (!['scheduler', 'user', 'payer', 'contract'].includes(roleNow)) return;
    const ctl = new AbortController();
    loadConfirmedSchedule(ctl.signal).then(sc => {
      if (roleNow !== 'scheduler') {
        const at = viewBase(roleNow, sc);
        if (at) setTimeBase(at);
        setScheduleKnown(Boolean(at));
        setSchedulerAt(scheduleBase(sc));
      }
      if (roleNow === 'payer' || roleNow === 'contract') return;
      const p = toServerPlan(sc);
      if (p) adoptServerPlan(p);
    }).catch(() => {/* 확정이 없거나 서버가 응답하지 않으면 화면 기록만 · 시계는 「-」 */});
    return () => ctl.abort();
  }, [roleNow]);
  const [serverAlerts, setServerAlerts] = useState([]);
  // 바로 보여야 하는 메일(시연용 선주 메일)을 넣은 뒤 30초를 기다리지 않고 다시 받는다
  const [alertsTick, setAlertsTick] = useState(0);
  const refreshAlerts = useCallback(() => setAlertsTick(t => t + 1), []);
  useEffect(() => {
    if (!['scheduler', 'user', 'payer', 'contract'].includes(roleNow)) {
      setServerAlerts([]);
      return;
    }
    const ctl = new AbortController();
    let timer;
    const poll = () => loadAlerts(ctl.signal).then(setServerAlerts).catch(() => {}).finally(() => {
      if (!ctl.signal.aborted) timer = setTimeout(poll, 30000);
    });
    poll();
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [roleNow, alertsTick]);
  const plan = activePlan();
  const current = useMemo(() => plan ? {
    candId: plan.candId,
    label: plan.label,
    total: plan.total,
    reason: plan.reason,
    version: plan.version,
    planNo: plan.no,
    status: `확정 v${plan.no}`
  } : null, [plan, wsRev]); // eslint-disable-line react-hooks/exhaustive-deps

  const [reportDraft, setReportDraftRaw] = useState(EMPTY_DRAFT);
  const setReportDraft = useCallback(patch => setReportDraftRaw(d => ({
    ...d,
    ...patch
  })), []);

  // ── 조건 변경 결정 (후보 비교) — 서버 INCIDENT-04 · 05 ─────────────────────
  //   mailDecision = {scenarioId, serverId, applied: [incId], dismissed: [incId], at}
  //   결정하면 서버가 반영할 조건을 새 버전에 넣고 그 버전으로 다시 계산을 접수한다(1건이고 미리 계산이 끝났으면 결과를 다시 써 바로 끝남).
  const [mailDecision, setMailDecision] = useState(null);
  const mailDecisionRef = useRef(null);
  mailDecisionRef.current = mailDecision;
  const alertIdOf = incId => `inc:${scenarioIdRef.current}:${incId}`;
  /** 서버가 바꾼 계획 입력 버전을 다시 읽고(화면 버전을 올림) 접수된 실행을 지켜본다 */
  // 12-03 결정 전 후보(calc · risks). 결정을 되돌리면 이것을 바로 다시 띄우고, 서버의 되돌림 계산(같은 요청이라 재사용)은 뒤에서 기다린다
  const beforeDecisionRef = useRef(null);
  const reloadAfterServer = useCallback(async (runId, restore = null) => {
    const s = scenRef.current.scen;
    if (!s?.server) return;
    const id = scenarioIdRef.current;
    const pi = {
      id: s.server.planInputId,
      datasetId: s.server.datasetId,
      at: s.request.start,
      days: s.days
    };
    const fresh = await loadServerScen(pi, {
      scenarioId: id,
      datasetLabel: s.bundle
    });
    for (const inc of fresh.incidents) restoreAlertStatus(`inc:${id}:${inc.id}`, inc.status ? {
      status: inc.status,
      at: '',
      who: ''
    } : null);
    const v = scenRef.current.version + 1;
    replaceScen({
      scen: fresh,
      version: v
    });
    savedRef.current = fresh;
    syncHistoryRef.current(fresh);
    if (runId && restore) {
      // 되돌리기: 결정 전 후보를 그대로 보이고(확정만 잠깐 막음) 서버 계산이 끝나면 그 결과로 바꾼다(값은 같음)
      runCtlRef.current?.abort();
      const ctl = new AbortController();
      runCtlRef.current = ctl;
      setCalc({
        ...restore.calc,
        version: v,
        running: false,
        pending: 0,
        settling: true,
        runVersion: v // 12-04 서버가 접수한 이 계산이 지금 버전의 것(후보 비교 진입이 따로 접수하지 않게)
      });
      setRisks(restore.risks);
      try {
        const run = await watchRun(runId, null, ctl.signal);
        if (ctl.signal.aborted) return;
        if (run.status === 'FAILED' || run.status === 'CANCELLED') {
          setCalc(c => ({
            ...c,
            settling: false,
            error: `되돌린 조건으로 계산하지 못했습니다: ${run.failureReason ?? run.status}`
          }));
          return;
        }
        await applyRun(runId, v, ctl.signal, run.fresh);
      } catch (e) {
        if (!ctl.signal.aborted && e.name !== 'AbortError') setCalc(c => ({
          ...c,
          settling: false,
          error: e.message
        }));
      }
      return;
    }
    if (runId) await followRun(runId, v);
  }, [replaceScen, followRun, applyRun]);
  // onlyChosen: 고른 것만 반영하고 나머지는 정하지 않은 채 둔다(조건 반영으로 하나씩 쌓기, 서버 ADR 0044)
  const decideMailsCore = useCallback(async (applyIds, {
    onlyChosen = false
  } = {}) => {
    const s = scenRef.current.scen;
    const pend = pendingRef.current;
    if (!pend.length || !s?.server) return;
    if (calcRef.current.sims.length && !calcRef.current.running) beforeDecisionRef.current = {
      calc: calcRef.current,
      risks: risksRef.current,
      scenarioId: scenarioIdRef.current
    };
    // 조건 반영 화면에서 본 그 조건 그대로 반영하면, 본 결과를 바로 기준으로 보인다(서버 본 계산은 같은 요청이라 재사용, 뒤에서 기다림)
    const view = conditionViewRef.current;
    const sameAsView = view && !view.running && !view.error && view.sims.length && [...view.incIds].sort().join() === [...applyIds].sort().join();
    const shown = sameAsView ? {
      calc: {
        ...calcRef.current,
        sims: view.sims,
        availability: view.availability,
        runId: view.runId,
        error: null
      },
      risks: view.risks
    } : null;
    dropConditionRun();
    setConditionView(null); // 조건 반영 화면에서 「이 조건 반영」이면 나와서 실제로 반영(같은 요청이라 서버가 결과를 다시 씀)
    await flushRef.current();
    try {
      const res = await post('/incidents/decisions', {
        planInputId: s.server.planInputId,
        baseVersion: scenRef.current.scen.server.version,
        runId: calcRef.current.runId,
        pendingIds: pend.map(i => i.serverId),
        applyIds: pend.filter(i => applyIds.includes(i.id)).map(i => i.serverId),
        onlyChosen
      }, {
        idempotencyKey: true
      });
      for (const i of pend) if (!onlyChosen || applyIds.includes(i.id)) setAlertStatus(alertIdOf(i.id), applyIds.includes(i.id) ? 'applied' : 'dismissed', `[${i.kind}] ${i.title}`);
      setMailDecision({
        scenarioId: scenarioIdRef.current,
        serverId: res.id,
        applied: applyIds,
        dismissed: onlyChosen ? [] : pend.filter(i => !applyIds.includes(i.id)).map(i => i.id),
        at: nowText()
      });
      logActivity('입력', '조건 변경 결정', `반영 ${applyIds.length}건 · 반영하지 않음 ${pend.length - applyIds.length}건`);
      if (res.runId || res.version !== s.server.version) await reloadAfterServer(res.runId, shown);
      return true;
    } catch (e) {
      setCalc(c => ({
        ...c,
        error: `조건 변경 결정을 저장하지 못했습니다: ${e.message}`
      }));
      return false;
    }
  }, [reloadAfterServer]); // eslint-disable-line react-hooks/exhaustive-deps
  // keep: 되돌린 뒤 체크해 둘 요청(기본: 그 결정에서 반영한 것). 되돌리면 결정한 요청이 다시 「정하지 않음」이 되는데,
  //   반영했던 것은 체크한 채로 두어 그대로 다시 반영하거나 하나씩 풀 수 있게 한다. 결정한 요청의 체크를 바꾸면 그 체크로 keep을 준다
  const undoMailDecisionCore = useCallback(async keep => {
    const md = mailDecisionRef.current;
    if (!md) return;
    if (md.scenarioId !== scenarioIdRef.current) {
      setMailDecision(null);
      return;
    }
    await flushRef.current();
    try {
      const res = await post(`/incidents/decisions/${md.serverId}/undo`, {
        baseVersion: scenRef.current.scen.server.version
      });
      setMailDecision(null);
      setCondSel(Array.isArray(keep) ? keep : md.applied);
      logActivity('입력', '조건 변경 결정 되돌림', `반영 ${md.applied.length}건 · 반영하지 않음 ${md.dismissed.length}건 취소`);
      const before = beforeDecisionRef.current?.scenarioId === scenarioIdRef.current ? beforeDecisionRef.current : null;
      beforeDecisionRef.current = null;
      await reloadAfterServer(res?.runId ?? null, before);
    } catch (e) {
      setCalc(c => ({
        ...c,
        error: `결정을 되돌리지 못했습니다: ${e.message}`
      }));
    }
  }, [reloadAfterServer]);
  // 12-04 조건 변경 결정 · 되돌리기는 서버가 재계산을 직접 접수한다. 그동안 후보 비교 진입(ensureRun)이 따로 접수하면 같은 계산이 둘이 된다
  //   (12-04 실행 49 · 50: 「후보 비교」 버튼이 결정과 화면 이동을 같이 해 1초 차이로 둘). 결정 중에는 ensureRun을 막고, 끝난 뒤 한 번 맞춘다.
  const whileDeciding = useCallback(async work => {
    decidingRef.current = true;
    try {
      return await work();
    } finally {
      decidingRef.current = false;
      if (tabRef.current === 'compare') ensureRunRef.current?.();
    }
  }, []);
  const decideMails = useCallback((...args) => whileDeciding(() => decideMailsCore(...args)), [whileDeciding, decideMailsCore]);
  const undoMailDecision = useCallback(keep => whileDeciding(() => undoMailDecisionCore(keep)), [whileDeciding, undoMailDecisionCore]);
  // 12-07 결정은 화면 메모리에만 있어 다시 로그인 · 새로고침하면 「되돌리기」가 사라졌다. 서버 요청마다 남은 결정 번호(decisionId)로
  //   마지막 결정을 되살린다(되돌릴 수 있는지는 서버가 다시 본다).
  useEffect(() => {
    const s = scenState.scen;
    if (!s?.server || mailDecisionRef.current?.scenarioId === scenarioId) return;
    const decided = (s.incidents ?? []).filter(i => i.decisionId != null && (i.status === 'applied' || i.status === 'dismissed'));
    if (!decided.length) return;
    const serverId = Math.max(...decided.map(i => i.decisionId));
    const last = decided.filter(i => i.decisionId === serverId);
    setMailDecision({
      scenarioId,
      serverId,
      applied: last.filter(i => i.status === 'applied').map(i => i.id),
      dismissed: last.filter(i => i.status === 'dismissed').map(i => i.id),
      at: ''
    });
  }, [scenState.scen, scenarioId]);
  // 예전 화면 안 반영(받은 메일 하나를 계획 조건에 넣기). 화면에서 쓰는 곳은 없고, 서버 결정(decideMails)이 대신한다
  const applyIncident = useCallback((incId, on) => {
    editScen(d => {
      const inc = d.incidents.find(i => i.id === incId);
      if (inc) applyChange(d, inc, on);
    });
    return false;
  }, [editScen]);

  // 사용법 투어. 스케줄러 업무 흐름을 따라가므로 스케줄러 계정에만 있다.
  const [tourIdx, setTourIdx] = useState(null);
  const showTourStep = useCallback(i => {
    const s = TOUR[i];
    setTourIdx(i);
    setDrawer(null);
    if (s.tab === 'compare') setFocusId(all[0]?.id ?? 'A');
    setTab(s.tab);
    s.do?.({
      result,
      openVessel
    });
  }, [all, result, openVessel]);
  const tour = useMemo(() => ({
    steps: TOUR,
    index: tourIdx,
    start: () => showTourStep(0),
    end: () => {
      setTourIdx(null);
      setDrawer(null);
    },
    next: () => tourIdx < TOUR.length - 1 ? showTourStep(tourIdx + 1) : (setTourIdx(null), setDrawer(null)),
    prev: () => tourIdx > 0 && showTourStep(tourIdx - 1)
  }), [tourIdx, showTourStep]);
  const [resetKey, setResetKey] = useState(0);
  // 서버 로그인. 실패하면 ApiError를 던진다(화면이 문구를 보인다). 서버에 없는 역할이면 세션을 닫고 알린다.
  const login = useCallback(async (loginId, password) => {
    const account = await signIn(loginId, password);
    if (!account) {
      await signOut();
      throw new Error('이 계정의 역할로 쓸 수 있는 화면이 없습니다. 관리자에게 문의해 주세요.');
    }
    setAccount(account);
    setAuth({
      ready: true,
      notice: null
    });
    setTab(ROLES[account.roleId].home ?? 'home');
  }, []);
  const logout = useCallback(async () => {
    await flushRef.current?.();
    runCtlRef.current?.abort();
    bootRef.current?.abort();
    await signOut();
    setAccount(null);
    setDrawer(null);
    setTourIdx(null);
    setAuth({
      ready: true,
      notice: null
    });
  }, []);
  // 시연 초기화: 화면 기록과 입력 상태를 처음으로 돌리고 같은 기준 시각을 서버에서 다시 연다.
  //   12-07 스케줄러는 상단 메뉴에서 확인 대화상자를 거쳐 서버 데이터(그 기준 시각의 계획 입력, 계산, 확정, 메일, 조건 변경, 선례)를
  //   먼저 지운 뒤(POST /demo/reset, DemoResetDialog) 이 함수를 부른다. 다른 역할과 예전 서버(404)는 화면 기록만 처음으로 돌린다.
  const resetDemo = useCallback(() => {
    savedRef.current = null; // 안 보낸 계획 조건 변경은 버리고 서버 계획 조건으로 다시 연다
    runCtlRef.current?.abort();
    bootRef.current?.abort();
    setBoot(null);
    setCalc(EMPTY_CALC);
    resetWorkspace();
    resetDemoStores(); // 이미 열린 업무 저장소만 동기 초기화. 안 연 화면은 첫 진입 때 기본값으로 시작한다.
    setChecks({});
    setCheckNotes({});
    setRisks({});
    setMailDecision(null);
    setWhatIf({});
    setReportDraftRaw(EMPTY_DRAFT);
    setDrawer(null);
    setTourIdx(null);
    setFocusId('A');
    setResetKey(k => k + 1);
    setTab('home');
    if (scenarioIdRef.current) open(scenarioIdRef.current).catch(e => {
      if (e.name !== 'AbortError') setLoadError(e.message);
    });
  }, [open]);
  const value = {
    scheduleKnown,
    schedulerAt,
    wsRev,
    role,
    isScheduler,
    auth,
    teamsReady,
    login,
    logout,
    resetDemo,
    resetKey,
    datasets,
    dataset: null,
    scenarioId,
    setScenarioId,
    scen,
    scenInput: scen,
    editScen,
    version,
    result,
    all,
    recalc,
    ensureRun,
    tab,
    go,
    focusId,
    setFocusId,
    drawer,
    drawerSim,
    openVessel,
    closeDrawer,
    checks,
    checkNotes,
    setCheck,
    current,
    tour,
    reportDraft,
    setReportDraft,
    risks,
    whatIf,
    whatIfKey,
    conditionView,
    enterConditionView,
    condSel,
    toggleCondition,
    condCached,
    pendingIncs,
    mailDecision: mailDecision?.scenarioId === scenarioId ? mailDecision : null,
    decideMails,
    undoMailDecision,
    mailFilter,
    setMailFilter,
    applyIncident,
    serverAlerts,
    refreshAlerts
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
