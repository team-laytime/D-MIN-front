import styled from "@emotion/styled";
import { STATUS } from "../../utils/views/Admin.js";
const Badge = ({
  status
}) => {
  return <AdminState className={`am-state am-${status}`}>{STATUS[status]}</AdminState>;
};
export default Badge;
const AdminState = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: calc(12px * var(--fs));
  font-weight: 550;
  white-space: nowrap;

  &::before {
    content: '';
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: currentColor;
    flex: none;
  }
  &::before {
    display: none;
  }
  &:where(.am-active) {
    color: var(--am-green);
  }
  &:where(.am-pending) {
    color: var(--sk-orange);
  }
  &:where(.am-rejected) {
    color: var(--am-danger);
  }
  &:where(.am-inactive), &:where(.am-unchecked) {
    color: var(--am-sub);
  }
`;
