import styled from "@emotion/styled";
function Details({
  rows
}) {
  return <VesselDrawerKv className={"vessel-drawer-kv"}>
      <tbody>{rows.filter(Boolean).map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
    </VesselDrawerKv>;
}
export default Details;
const VesselDrawerKv = styled.table`
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: calc(11.5px * var(--fs));
  line-height: 1.6;

  & th {
    width: 96px;
    padding: 7px 10px;
    vertical-align: top;
    border-right: 1px solid var(--line);
    background: var(--bg-3);
    color: var(--fg-2);
    font-weight: 400;
    text-align: left;
  }
  & td {
    padding: 7px 10px;
    overflow-wrap: anywhere;
    vertical-align: top;
  }
  & tr + tr > * {
    border-top: 1px solid var(--line);
  }
  & .num {
    font-size: calc(10.5px * var(--fs));
  }
  & .mono {
    font-size: calc(10.5px * var(--fs));
  }
  & .keep {
    overflow-wrap: normal;
    word-break: keep-all;
  }
`;
