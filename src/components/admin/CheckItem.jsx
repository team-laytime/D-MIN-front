import styled from "@emotion/styled";
function CheckItem({
  label,
  checked,
  onChange
}) {
  return <AdminCheckLabel className={"am-check"}><span><input type="checkbox" checked={Boolean(checked)} onChange={e => onChange(e.target.checked)} />{label}</span><AdminActiveAdminUnchecked className={checked ? 'am-active' : 'am-unchecked'}>{checked ? '확인 완료' : '미확인'}</AdminActiveAdminUnchecked></AdminCheckLabel>;
}
export default CheckItem;
const AdminCheckLabel = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--am-s2);
  min-height: 40px;
  font-size: calc(13px * var(--fs));

  & > span:first-child {
    display: flex;
    align-items: center;
    gap: var(--am-s2);
  }
  & > span:last-child {
    font-size: calc(12px * var(--fs));
    flex: none;
  }
  & input {
    width: 16px;
    height: 16px;
    accent-color: var(--am-red);
    margin: 0;
  }
  & {
    padding: 0 2px;
  }
  & input {
    accent-color: var(--sk-red);
  }
`;
const AdminActiveAdminUnchecked = styled.span`
  &:where(.am-active) {
    color: var(--am-green);
  }
  &:where(.am-unchecked) {
    color: var(--am-sub);
  }
`;
