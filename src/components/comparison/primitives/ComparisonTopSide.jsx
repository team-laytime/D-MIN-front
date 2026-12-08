import styled from "@emotion/styled";
/** 후보 비교 표 옆 조건 변경 요청 칸. 표 높이에 맞추고 넘치면 스크롤 */
const ComparisonTopSide = styled.div`
  position: relative;
  min-height: 240px;

  & > .panel {
    position: absolute;
    inset: 0;
  }
  & > .panel > .panel-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  @media (max-width: 1180px) {
    & {
      position: static;
      min-height: 0;
    }
  }
  @media (max-width: 1180px) {
    & > .panel {
      position: static;
      max-height: 360px;
    }
  }
`;
export default ComparisonTopSide;
