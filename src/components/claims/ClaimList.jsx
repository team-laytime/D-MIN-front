import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useDemurrage, setListStage, pickClaim } from "../../hooks/useDemurrage.js";
import { useState, useRef, useEffect } from "react";
import { listClaims, listReceipts, receive } from "../../api/demurrage.js";
import { norm, SORTS } from "../../utils/views/ClaimList.js";
import ClaimListView from "./ClaimListView.jsx";
function ClaimList() {
  const {
    go,
    role
  } = useApp();
  const {
    rev,
    tick,
    listStage
  } = useDemurrage();
  const [res, setRes] = useState({
    loading: true
  });
  const [receipts, setReceipts] = useState([]);
  const [status, setStatus] = useState('');
  const [stage, setStage] = useState(listStage);
  const [port, setPort] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(null); // { key, dir: 1 | -1 }
  const [retry, setRetry] = useState(0);
  const [text, setText] = useState('');
  const [drag, setDrag] = useState(false);
  const [adding, setAdding] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => {
    let live = true;
    setRes(r => ({
      ...r,
      loading: true,
      error: null
    }));
    listClaims().then(data => live && setRes({
      data
    }), e => live && setRes({
      error: e.message
    }));
    listReceipts().then(r => live && setReceipts(r));
    return () => {
      live = false;
    };
  }, [rev, retry, tick]);
  // 체선료 현황에서 처리 상태를 눌러 들어오면 그 상태로 거른다(한 번 쓰고 비움)
  useEffect(() => {
    if (listStage) {
      setStage(listStage);
      setListStage('');
    }
  }, [listStage]);
  const all = res.data ?? [];
  const needle = norm(q);
  const hit = c => !needle || [c.claim_id, c.vessel, c.owner].some(v => v && norm(v).includes(needle));
  const filtered = all.filter(c => (!status || c.status === status) && (!stage || c.stage === stage) && (!port || c.port === port) && hit(c));
  const rows = sort ? [...filtered].sort((a, b) => sort.dir * (((a[sort.key] ?? -Infinity) > (b[sort.key] ?? -Infinity)) - ((a[sort.key] ?? -Infinity) < (b[sort.key] ?? -Infinity)))) : filtered;
  const open = id => {
    pickClaim(id);
    go('claim');
  };
  const files = list => {
    if (list.length) receive([...list].map(f => ({
      name: f.name,
      size: f.size
    })), role.name);
    setDrag(false);
  };
  const paste = () => {
    receive([{
      text
    }], role.name);
    setText('');
  };
  const busy = receipts.filter(r => r.status === 'extracting').length;
  const toggleSort = key => setSort(s => !s || s.key !== key ? {
    key,
    dir: -1
  } : s.dir === -1 ? {
    key,
    dir: 1
  } : null);
  // 함수로 부른다(컴포넌트로 두면 누를 때마다 다시 만들어져 키보드 초점이 사라짐)
  const th = (k, children, r = false) => <th key={k} className={r ? 'r' : ''} aria-sort={sort?.key === k ? sort.dir === 1 ? 'ascending' : 'descending' : 'none'}>
      <ClaimSort type="button" className={"dm-sort"} onClick={() => toggleSort(k)} title={`${SORTS[k]}으로 정렬`}>
        {children}<ClaimSortMark className={"dm-sort-mark"} aria-hidden>{sort?.key === k ? sort.dir === 1 ? '▲' : '▼' : '↕'}</ClaimSortMark>
      </ClaimSort>
    </th>;
  return <ClaimListView adding={adding} all={all} busy={busy} drag={drag} fileRef={fileRef} files={files} open={open} paste={paste} port={port} q={q} receipts={receipts} res={res} rows={rows} setAdding={setAdding} setDrag={setDrag} setPort={setPort} setQ={setQ} setRetry={setRetry} setStage={setStage} setStatus={setStatus} setText={setText} sort={sort} stage={stage} status={status} text={text} th={th} />;
}
export default ClaimList;
const ClaimSort = styled.button`
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
`;
const ClaimSortMark = styled.span`
  color: var(--fg-3);
  font-size: 10px;

  th[aria-sort='ascending'] & {
    color: var(--accent);
  }
  th[aria-sort='descending'] & {
    color: var(--accent);
  }
`;
