import styled from "@emotion/styled";
const AdminFields = styled.dl`
  display: grid;
  gap: var(--am-s3);
  margin: 0;

  & > div {
    display: grid;
    grid-template-columns: 92px minmax(0, 1fr);
    gap: var(--am-s3);
    align-items: baseline;
  }
  & dt {
    color: var(--am-sub);
    font-size: calc(12px * var(--fs));
  }
  & dd {
    font-size: calc(14px * var(--fs));
    font-weight: 500;
    color: var(--am-ink);
    margin: 0;
    overflow-wrap: anywhere;
  }
`;
export default AdminFields;
