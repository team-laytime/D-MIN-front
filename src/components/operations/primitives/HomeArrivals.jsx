import styled from "@emotion/styled";
const HomeArrivals = styled.aside`
  flex: 0 0 360px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: 1px solid var(--line);
  background: var(--bg-2);

  & {
    flex: 1 1 auto;
    min-width: 300px;
  }
  & {
    container-type: inline-size;
    container-name: arrivals;
    flex: 1 1 360px;
    min-width: 300px;
  }
`;
export default HomeArrivals;
