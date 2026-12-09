import CtSrcHead from "./primitives/CtSrcHead.jsx";
import styled from "@emotion/styled";
import { useRef, useEffect } from "react";
import { CONFIRM } from "../../utils/views/ContractTerms.js";
import Source from "./Source.jsx";
import { Button } from "@blueprintjs/core";
import { norm, KIND, fmtValue, REASON } from "../../utils/contract.js";
import Val from "./Val.jsx";
import Editor from "./Editor.jsx";
import Crop from "./Crop.jsx";
function Detail({
  row,
  rv,
  locked,
  cur,
  peers,
  autoFocus,
  onConfirm,
  onConfirmAll,
  onPick,
  onSave,
  onOpen
}) {
  const ref = useRef(null);
  // 앞 항목을 확인하고 넘어왔으면 이 항목의 첫 동작(값을 넣어야 하는 행은 입력 칸)에 초점: 키보드로 이어서 검토
  useEffect(() => {
    if (autoFocus) ref.current?.querySelector('.ct-actions button:not([disabled]), .ct-actions input, .ct-actions select')?.focus();
  }, [autoFocus]);
  // 문서 값 고르기: 문서 간 불일치 · C/P 요율 미확인 · 못 읽은 칸을 다른 문서 값으로 임시로 채운 경우
  const saved = rv && 'value' in rv ? rv.value : row.value;
  // 저장된 값이 바뀌면(저장 · 되돌리기) 입력 칸을 새로 그려 옛 입력을 지운다
  const pick = row.reason === 'diff' || row.reason === 'rate' || row.reason === 'unread' && row.value != null;
  // 값이 없으니 「일치」가 아니라 받은 값을 넣어 끝낸다(계산에 쓰는 칸)
  const fill = row.edit && row.value == null && (row.reason === 'missing' || row.reason === 'unread');
  const todo = row.status === 'review' && !rv && !locked;
  const verb = CONFIRM[row.reason] ?? '원문과 일치';
  return <CtDetailBody className={"ct-detail-body"} ref={ref}>
      {row.note && <CtNote className={"ct-note"}>{row.note}</CtNote>}
      {row.sources.map(s => <Source key={s.doc_id ?? s.clause} s={s} row={row} cur={cur} pick={pick} onOpen={onOpen} />)}
      {/* 이 항목: 원본과 맞으면 확인, 다르면 그 자리에서 값을 고친다 */}
      <CtActions className={"ct-actions"}>
        {todo && !pick && !fill && <Button intent="primary" icon="tick" text={verb} onClick={onConfirm} />}
        {todo && fill && <span className={"c-amber small"}>값을 넣어 저장하면 검토가 끝납니다.</span>}
        {todo && pick && row.sources.filter(s => s.value != null && !s.clause).map(s => <Button key={s.doc_id} intent={norm(s.value) === norm(row.value) ? 'primary' : 'none'} icon="tick" text={`${KIND[s.kind]} 값 적용`} onClick={() => onPick(s)} />)}
        {rv && 'value' in rv && <span className={"faint small"}>자동 추출 값 <Val text={fmtValue(row, row.value, cur)} /></span>}
        <CtEditOr className={"ct-edit-or faint small"}>{todo && !fill ? '원본과 다르면' : ''}</CtEditOr>
        {locked ? <span className={"faint small"}>검토가 끝나 잠긴 청구 계산 값입니다. 고치려면 위의 「다시 열기」를 누르세요.</span> : <Editor key={JSON.stringify(saved) ?? ''} row={row} current={saved} onSave={onSave} />}
        {!row.edit && <span className={"faint small"}>고친 값은 「직접 수정」으로 남습니다. 계산에는 「계산」 표시가 있는 4개만 쓰입니다.</span>}
      </CtActions>
      {/* 같은 쪽 · 같은 이유의 다른 검토 필수: 한꺼번에 확인(다른 값이 있으면 그 행을 열어 고친다) */}
      {todo && !pick && !fill && peers.length > 0 && <CtPeers className={"ct-peers"}>
          <CtSrcHead className={"ct-src-head"}>{row.reason === 'scan' || row.reason === 'calc' ? `같은 이유(${REASON[row.reason]})의 다른 항목 ${peers.length}건` : `같은 쪽(${row.src.page}쪽)의 다른 검토 필수 ${peers.length}건`} · 다른 값이 있으면 그 행을 열어 고칩니다</CtSrcHead>
          <ul>
            {peers.map(r => {
          const v = fmtValue(r, r.value, cur);
          return <li key={r.key}>
                  <CtPeerLabel className={"ct-peer-label"}>{r.label}</CtPeerLabel>
                  <span><Val text={v} /></span>
                  {r.src?.ev?.boxes && <Crop s={r.src} small onOpen={() => onOpen(r.src.doc_id, r.src.page)} />}
                </li>;
        })}
          </ul>
          <CtActions className={"ct-actions"}><Button icon="tick-circle" text={`${verb}: 이 항목과 위 ${peers.length}건 모두 (${peers.length + 1}건)`} onClick={onConfirmAll} /></CtActions>
        </CtPeers>}
    </CtDetailBody>;
}

// 원본 전체 보기: PDF(스캔본 · 글자층)는 쪽 이미지 위에 근거 위치를 칠하고, recap(텍스트 · 메일)은 본문의 근거 문장을 굵게 · 밑줄로.
// 표시 범위는 이 항목 · 검토 필수 · 전체 · 끄기. 칠한 곳을 누르면 그 항목의 값과 상태가 뜬다.
// 쪽 이미지는 버튼, Ctrl/⌘ + 휠(트랙패드 핀치), 두 번 누르기로 확대하고, 확대하면 끌어서 옮긴다.
export default Detail;
const CtDetailBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;
const CtNote = styled.p`
  margin: 0;
  color: var(--fg-2);
  font-size: calc(12px * var(--fs));
`;
const CtActions = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;
const CtEditOr = styled.span`
  &:empty {
    display: none;
  }
`;
const CtPeers = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--line);

  & ul {
    margin: 6px 0 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  & li {
    display: grid;
    grid-template-columns: 160px 200px minmax(0, 420px);
    gap: 10px;
    align-items: center;
  }
`;
const CtPeerLabel = styled.span`
  color: var(--fg-2);
`;
