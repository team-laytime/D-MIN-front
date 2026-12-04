import styled from "@emotion/styled";
const HomeTimeDock = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
  min-height: 65px;
  padding: 8px 12px 8px 8px;
  border-top: 1px solid var(--line-2);
  background: var(--bg-3);

  @media (max-width: 1360px) {
    & {
      gap: 6px;
      padding-right: 9px;
    }
  }
  @media (max-height: 820px) {
    & {
      min-height: 60px;
    }
  }
`;
export default HomeTimeDock;
