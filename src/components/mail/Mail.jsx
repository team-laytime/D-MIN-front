import { useApp } from "../../stores/AppProvider.jsx";
import { useWorkspace, activePlan, ws, sendMail, logActivity } from "../../stores/workspace.js";
import { useState, useRef, useMemo, useEffect } from "react";
import { samplePlan } from "../../utils/mailSample.js";
import { loadMailGroups, previewMail } from "../../api/planning.js";
import { groupsFor, GROUPS, makeFill, attachmentsFor, TEMPLATES } from "../../utils/mailGroups.js";
import { defaultDraft } from "../../utils/views/Mail.js";
import { plainBody } from "../../utils/views/MailBody.js";
import MailView from "./MailView.jsx";
function Mail() {
  const {
    go,
    isScheduler,
    scen,
    scenarioId
  } = useApp();
  useWorkspace();
  const plan = activePlan();
  const [groupId, setGroupId] = useState(null);
  const [open, setOpen] = useState({
    DOCK: true
  }); // 부서 종류별 목록 펼침 (처음엔 부두 하역팀만)
  const [drafts, setDrafts] = useState({});
  const [resetNo, setResetNo] = useState(0);
  const [copied, setCopied] = useState(false);
  const [viewing, setViewing] = useState(null); // 열어 본 첨부
  const [asking, setAsking] = useState(null); // 보내기 전 확인 창에 띄운 받는 곳 목록
  const [justSent, setJustSent] = useState(null); // 방금 보낸 받는 곳 id (단추에 잠깐 「보냄」)
  const [done, setDone] = useState(null); // 보낸 뒤 완료 창에 띄울 받는 곳 목록
  const bodyApi = useRef(null);
  // 11-26 확정 전: 받는 곳 · 템플릿은 그대로 쓰고, 미리보기는 늘 같은 더미 계획(mailSample)으로 채운다.
  //   맨 위에 「미리보기용 예시」를 붙이고, 복사 · 보내기는 확정 뒤에만
  const locked = !plan;
  const sample = useMemo(() => plan ? null : samplePlan({
    no: ws.plans.length + 1,
    nightPilot: scen?.nightPilot ?? null
  }), [plan, scen?.nightPilot]);
  const shown = plan ?? sample; // 미리보기에 쓰는 계획 (확정 계획 또는 예시)
  const decisionId = plan?.serverDecisionId ?? null;
  const [serverGroups, setServerGroups] = useState(null);
  useEffect(() => {
    setServerGroups(null);
    if (!decisionId) return;
    const ctl = new AbortController();
    loadMailGroups(decisionId, ctl.signal).then(setServerGroups).catch(() => {});
    return () => ctl.abort();
  }, [decisionId]);
  const groups = useMemo(() => serverGroups?.length ? serverGroups : shown ? groupsFor(shown) : GROUPS, [serverGroups, shown]);
  const fill = useMemo(() => shown ? makeFill({
    plan: shown
  }) : () => '', [shown]);
  const [previews, setPreviews] = useState({}); // `${받는 곳}|${제목}|${본문}` → 서버 미리보기

  const group = groups.find(g => g.id === groupId) ?? groups[0];
  const draft = drafts[group.id] ?? defaultDraft(group);
  const setDraft = patch => setDrafts(d => ({
    ...d,
    [group.id]: {
      ...(d[group.id] ?? defaultDraft(group)),
      ...patch
    }
  }));
  const previewKey = (g, d) => `${decisionId}|${g.id}|${d.subject}|${d.body}`;
  const outOf = g => {
    const d = drafts[g.id] ?? defaultDraft(g);
    return previews[previewKey(g, d)] ?? {
      subject: fill(d.subject, g),
      body: fill(d.body, g),
      attachments: attachmentsFor(g, shown)
    };
  };
  const out = shown ? outOf(group) : null;
  useEffect(() => {
    if (!decisionId || !group) return;
    const key = previewKey(group, draft);
    if (previews[key]) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      previewMail(decisionId, group.id, draft.subject, draft.body, ctl.signal).then(p => setPreviews(x => ({
        ...x,
        [key]: p
      }))).catch(() => {/* 한 번만 쓰는 태그를 두 번 넣은 경우 등: 화면 값으로 보인다 */});
    }, 400);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [decisionId, group?.id, draft.subject, draft.body]); // eslint-disable-line react-hooks/exhaustive-deps
  // 12-05 보낸 기록은 기준 시각(날짜)마다 따로 본다. 시간이나 날짜를 바꾸면 같은 확정 계획이어도 다시 모두 보낼 수 있다
  const sentOf = g => locked ? null : ws.sent.filter(s => s.kind === 'notice' && s.planNo === plan.no && s.groupId === g.id && s.scenarioId === scenarioId).at(-1);
  const sentCount = groups.filter(g => sentOf(g)).length;
  // 12-05 이 확정안으로 보낸 적이 있는 곳(기준 시각과 상관없이). 다시 보낼 때 「이미 보낸 이력」을 한 번 더 묻는다
  const sentBefore = g => !locked && ws.sent.some(s => s.kind === 'notice' && s.planNo === plan.no && s.groupId === g.id);
  const resend = Boolean(asking?.some(sentBefore));
  const editorKey = `${group.id}:${draft.tpl}:${resetNo}`;
  const chooseTpl = id => {
    setDraft({
      tpl: id,
      subject: TEMPLATES[id].subject,
      body: TEMPLATES[id].body
    });
    setResetNo(n => n + 1);
  };
  const resetDraft = () => {
    setDrafts(d => {
      const n = {
        ...d
      };
      delete n[group.id];
      return n;
    });
    setResetNo(n => n + 1);
  };
  const send = g => {
    const o = outOf(g),
      d = drafts[g.id] ?? defaultDraft(g);
    sendMail({
      kind: 'notice',
      planNo: plan.no,
      scenarioId,
      groupId: g.id,
      toName: g.name,
      to: g.to,
      subject: o.subject,
      body: o.body,
      draftSubject: d.subject,
      draftBody: d.body,
      attachments: o.attachments.map(({
        kind,
        name
      }) => ({
        kind,
        name
      }))
    });
  };
  // 11-25 보내기 전에 꼭 묻는다: 예를 눌러야 보낸다
  const confirmSend = () => {
    for (const g of asking) send(g);
    setJustSent(asking.length === 1 ? asking[0].id : 'all');
    setTimeout(() => setJustSent(null), 2000);
    setDone(asking);
    setAsking(null);
  };
  const copy = async () => {
    if (locked) return;
    try {
      await navigator.clipboard.writeText(`제목: ${out.subject}\n\n${plainBody(out.body, plan)}`);
      setCopied(true);
      logActivity('메일', '메일 복사', out.subject);
      setTimeout(() => setCopied(false), 1500);
    } catch {/* 복사 실패는 화면에서 직접 선택 */}
  };
  const usedTags = new Set([...`${draft.subject}${draft.body}`.matchAll(/\{\{(.+?)\}\}/g)].map(m => m[1]));
  const bodyTags = new Set([...draft.body.matchAll(/\{\{(.+?)\}\}/g)].map(m => m[1]));
  const sent = sentOf(group);
  return <MailView resend={resend} asking={asking} bodyApi={bodyApi} bodyTags={bodyTags} chooseTpl={chooseTpl} confirmSend={confirmSend} copied={copied} copy={copy} done={done} draft={draft} drafts={drafts} editorKey={editorKey} go={go} group={group} groups={groups} isScheduler={isScheduler} justSent={justSent} locked={locked} open={open} out={out} resetDraft={resetDraft} sent={sent} sentCount={sentCount} sentOf={sentOf} setAsking={setAsking} setDone={setDone} setDraft={setDraft} setGroupId={setGroupId} setOpen={setOpen} setViewing={setViewing} shown={shown} usedTags={usedTags} viewing={viewing} />;
}
export default Mail;
