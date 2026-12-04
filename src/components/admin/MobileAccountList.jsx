import AdminAwaiting from "./primitives/AdminAwaiting.jsx";
import styled from "@emotion/styled";
import Badge from "./Badge.jsx";
import { ROLE_LABELS } from "../../api/accounts.js";
import { Icon } from "@blueprintjs/core";
function MobileAccountList({
  accounts,
  selectedId,
  selectAccount,
  emptyText
}) {
  if (!accounts.length) return <AdminEmptyDiv className={"am-empty"} role="status">{emptyText}</AdminEmptyDiv>;
  return <AdminMobileList className={"am-mobile-list"} aria-label="계정 목록">{accounts.map(account => <AdminMobileRowAdminRowSelect type="button" className={`am-mobile-row am-row-select ${account.id === selectedId ? 'selected' : ''}`} key={account.id} aria-haspopup="dialog" aria-label={`${account.name} ${account.id} 계정 상세`} onClick={e => selectAccount(account, e.currentTarget)}><div><b>{account.name}</b><small>{account.id}</small></div><Badge status={account.status} /><p>{ROLE_LABELS[account.role]}<span>{account.team}</span></p>{account.role === 'scheduler' && account.status === 'pending' && !account.managerApproved && <AdminAwaiting className={"am-awaiting"}>팀장 승인 필요</AdminAwaiting>}<Icon icon="chevron-right" size={14} /></AdminMobileRowAdminRowSelect>)}</AdminMobileList>;
}
export default MobileAccountList;
const AdminEmptyDiv = styled.div`
  padding: 48px 24px !important;
  text-align: center;
  color: var(--am-sub);
`;
const AdminMobileList = styled.div`
  display: grid;
`;
const AdminMobileRowAdminRowSelect = styled.button`
  text-align: left;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--am-ink);
  white-space: nowrap;

  & b {
    font-size: calc(14px * var(--fs));
    font-weight: 650;
  }
  & small {
    letter-spacing: 0.01em;
    font-variant-numeric: tabular-nums;
  }
  & {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: 10px 12px;
    width: 100%;
    min-height: 104px;
    padding: 16px 36px 16px 16px;
    white-space: normal;
    border-bottom: 1px solid var(--am-row);
  }
  &.selected {
    background: var(--am-selected);
  }
  & b {
    font-size: calc(15px * var(--fs));
  }
  & small {
    display: block;
    color: var(--am-sub);
    font-size: calc(12px * var(--fs));
    margin-top: 2px;
  }
  & p {
    grid-column: 1 / -1;
    margin: 0;
    color: var(--am-body);
    font-size: calc(13px * var(--fs));
    line-height: 1.6;
  }
  & p span {
    display: block;
    color: var(--am-sub);
  }
  & > .am-awaiting {
    grid-column: 1 / -1;
    margin: 0;
  }
  & > .bp6-icon {
    position: absolute;
    right: 12px;
    top: 22px;
    color: var(--am-sub);
  }
  @media (max-width: 700px) {
    & p span {
      word-break: keep-all;
    }
  }
  @media (min-width: 701px) and (max-width: 1100px) {
    & {
      grid-template-columns: 150px minmax(0, 1fr) auto;
      min-height: 88px;
      gap: 4px 12px;
    }
  }
  @media (min-width: 701px) and (max-width: 1100px) {
    & > div {
      grid-column: 1;
      grid-row: 1 / span 2;
    }
  }
  @media (min-width: 701px) and (max-width: 1100px) {
    & p {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
  }
  @media (min-width: 701px) and (max-width: 1100px) {
    & > .am-state {
      grid-column: 3;
      grid-row: 1;
    }
  }
  @media (min-width: 701px) and (max-width: 1100px) {
    & > .am-awaiting {
      grid-column: 3;
      grid-row: 2;
    }
  }
  &.selected > .bp6-icon {
    color: var(--accent);
  }
`;
