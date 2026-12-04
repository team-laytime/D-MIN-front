import styled from "@emotion/styled";
import { PEOPLE } from '../../utils/views/VesselDrawer.js';
function Mentions({
  text
}) {
  return text.split(new RegExp(`(@(?:${PEOPLE.join('|')}))`)).map((part, i) => part.startsWith('@') && PEOPLE.includes(part.slice(1)) ? <VdMention key={i} className={'vd-mention'}>{part}</VdMention> : part);
}
export default Mentions;
const VdMention = styled.b`
  color: var(--accent);
`;
