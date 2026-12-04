export default function FixList({ title, note, items, tone, empty }) {
  return (
    <div className={`fix-list ${tone}`}>
      <div className="fix-list-h"><b>{title}</b> <span className="num">{items ? `${items.length}건` : '기록 없음'}</span>{note && items?.length > 0 && <span className="tiny muted"> · {note}</span>}</div>
      {items?.length ? <ul>{items.map((r, i) => <li key={i}>{r}</li>)}</ul> : items && <p className="tiny muted">{empty}</p>}
    </div>
  )
}
