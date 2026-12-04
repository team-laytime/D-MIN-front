import styled from "@emotion/styled";
function FixList({
  title,
  note,
  items,
  tone,
  empty
}) {
  return <FixListElement className={`fix-list ${tone}`}>
      <FixListH className={"fix-list-h"}><b>{title}</b> <span className={"num"}>{items ? `${items.length}건` : '기록 없음'}</span>{note && items?.length > 0 && <span className={"tiny muted"}> · {note}</span>}</FixListH>
      {items?.length ? <ul>{items.map((r, i) => <li key={i}>{r}</li>)}</ul> : items && <p className={"tiny muted"}>{empty}</p>}
    </FixListElement>;
}
export default FixList;
const FixListElement = styled.div`
  margin-top: 6px;
  padding: 6px 10px;
  border-left: 3px solid var(--line-3);
  background: var(--bg-3);

  &.ok {
    border-left-color: var(--green);
  }
  &.warn {
    border-left-color: var(--amber);
    background: var(--amber-wash);
  }
  & ul {
    margin: 4px 0 0;
    padding-left: 18px;
    display: grid;
    gap: 3px;
    font-size: calc(12px * var(--fs));
    line-height: 1.5;
    word-break: keep-all;
    overflow-wrap: anywhere;
    color: var(--fg-2);
  }
  & p {
    margin: 2px 0 0;
  }
`;
const FixListH = styled.div`
  font-size: calc(12px * var(--fs));
`;
