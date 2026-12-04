import styled from "@emotion/styled";
// 문서 속 선박 이름은 선박 카드로 이어진다(메일 첨부 미리보기에서는 글자만).
function VesselLink({
  simId,
  vid,
  name,
  onVessel
}) {
  if (!onVessel) return <b>{name}</b>;
  return <ReportObj type="button" className={"rpt-obj"} title="계획 일정 열기" onClick={() => onVessel(simId, vid)}>{name}</ReportObj>;
}

/** 보고서 본문. m = buildCandidateReport() 결과. 체선료 지불 부서 메일의 첨부로도 쓴다. */
export default VesselLink;
const ReportObj = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-color: var(--line-3);
  text-underline-offset: 3px;
  cursor: pointer;

  &:hover {
    color: var(--accent);
    text-decoration-color: var(--accent);
  }
`;
