import styled from "@emotion/styled";
const Vd2Body = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px 18px 20px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 20px;
  align-content: start;

  @container (max-width: 860px) {
    & {
      grid-template-columns: 1fr;
    }
  }
`;
export default Vd2Body;
