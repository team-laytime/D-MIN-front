import { useApp } from "../../stores/AppProvider.jsx";
import { useContract, dealViews, pickDeal, review, reviewMany, isLockedRow, lockDeal } from "../../hooks/useContract.js";
import { useState, useRef, useEffect } from "react";
import Screen from "../common/Screen.jsx";
import { NonIdealState } from "@blueprintjs/core";
import { norm, KIND } from "../../utils/contract.js";
import ContractTermsView from "./ContractTermsView.jsx";
function ContractTerms() {
  const {
    role
  } = useApp();
  const s = useContract();
  const views = dealViews(s);
  const view = views.find(v => v.key === s.pick) ?? views.find(v => s.pickDealId != null && v.dealId === s.pickDealId) ?? views[0];
  const [open, setOpen] = useState(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [reopen, setReopen] = useState(false);
  const focusNext = useRef(false);
  // 자식(Detail)의 초점 옮기기가 끝난 뒤 내린다
  useEffect(() => {
    focusNext.current = false;
  });
  if (!view) {
    return <Screen tab="terms" title="추출값 검토">
        <NonIdealState icon="document" title="검토할 문서가 없습니다" description="「문서 등록」에서 문서를 넣으면 추출이 끝난 뒤 여기에 선박별로 모입니다." />
      </Screen>;
  }
  const cur = view.rows.find(r => r.key === 'currency')?.value ?? 'USD';
  const rvOf = key => s.reviews[`${view.key}:${key}`];
  const choose = key => {
    pickDeal(key);
    setOpen(null);
  };
  // 다음 검토 항목: 이 선박에서 지금 행 뒤의 남은 것 → 없으면 남은 것이 있는 다음 선박의 첫 항목
  const next = (doneKeys, fromKey) => {
    focusNext.current = true;
    const left = view.left.filter(r => !doneKeys.includes(r.key));
    const i = view.rows.findIndex(r => r.key === fromKey);
    const after = left.find(r => view.rows.indexOf(r) > i) ?? left[0];
    if (after) return setOpen(after.key);
    const vi = views.indexOf(view);
    const other = [...views.slice(vi + 1), ...views.slice(0, vi)].find(v => v.left.length);
    if (other) {
      pickDeal(other.key);
      setOpen(other.left[0].key);
    } else setOpen(null);
  };
  // 한 번에 확인할 수 있는 같은 묶음: 같은 스캔 쪽의 문자 인식 값, 스캔본 특약 기본값 전부, 또는 확인할 계산 값 전부
  const locked = row => isLockedRow(view, row);
  const peersOf = row => (row.reason === 'ocr' ? view.left.filter(r => r.key !== row.key && r.reason === 'ocr' && r.src?.doc_id === row.src?.doc_id && r.src?.page === row.src?.page) : row.reason === 'scan' || row.reason === 'calc' ? view.left.filter(r => r.key !== row.key && r.reason === row.reason) : []).filter(r => !locked(r));
  const confirm = row => {
    review(view.key, row.key, role.name);
    next([row.key], row.key);
  };
  const confirmAll = row => {
    const keys = [row.key, ...peersOf(row).map(r => r.key)];
    reviewMany(view.key, keys, role.name);
    next(keys, row.key);
  };
  const pickValue = (row, src) => {
    review(view.key, row.key, role.name, norm(src.value), KIND[src.kind]);
    next([row.key], row.key);
  };
  const save = (row, value) => {
    review(view.key, row.key, role.name, value);
    if (row.status === 'review' && !rvOf(row.key)) next([row.key], row.key);
  };
  const openDoc = (docId, page, field, hint = null) => setViewer({
    docId,
    page,
    field,
    hint
  });
  // 값 없는 항목은 기본으로 접어 둔다. 계산에 쓰는 4개는 비어 있어도 고칠 수 있게 늘 보인다.
  const emptyCount = view.rows.filter(r => r.status === 'empty' && !r.edit).length;
  const visible = view.rows.filter(r => showEmpty || r.status !== 'empty' || r.edit);
  const viewerDoc = viewer && view.docs.find(d => d.doc_id === viewer.docId);
  return <ContractTermsView locked={locked} reopen={reopen} setReopen={setReopen} relock={() => lockDeal(view.key)} choose={choose} confirm={confirm} confirmAll={confirmAll} cur={cur} emptyCount={emptyCount} focusNext={focusNext} open={open} openDoc={openDoc} peersOf={peersOf} pickValue={pickValue} role={role} rvOf={rvOf} s={s} save={save} setOpen={setOpen} setShowEmpty={setShowEmpty} setViewer={setViewer} showEmpty={showEmpty} view={view} viewer={viewer} viewerDoc={viewerDoc} views={views} visible={visible} />;
}
export default ContractTerms;
