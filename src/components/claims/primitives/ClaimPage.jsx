import styled from "@emotion/styled";
const ClaimPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  & > .dm-callout {
    margin: 0;
  }
  & .panel-actions {
    flex-wrap: wrap;
    white-space: nowrap;
    justify-content: flex-end;
  }
  & .chip {
    font-family: var(--sans);
    letter-spacing: 0;
  }
  & .stats {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  }
`;
export default ClaimPage;
