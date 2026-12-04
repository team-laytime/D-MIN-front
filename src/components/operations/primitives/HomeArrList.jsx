import styled from "@emotion/styled";
const HomeArrList = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;

  & {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    align-content: start;
  }
  & {
    display: flex !important;
    flex-direction: column;
    gap: 6px;
  }
`;
export default HomeArrList;
