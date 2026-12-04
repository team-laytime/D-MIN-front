import styled from "@emotion/styled";
import { Classes } from "@blueprintjs/core";
const Skel = ({
  w = '100%',
  h = 12,
  style,
  className = ''
}) => {
  return <CommonSkel aria-hidden className={`skel ${Classes.SKELETON} ${className}`} style={{
    display: 'block',
    width: w,
    height: h,
    ...style
  }} />;
};
export default Skel;
const CommonSkel = styled.span`
  border-radius: 3px;

  &:where(.skel-fill) {
    position: absolute;
    inset: 0;
    height: auto !important;
    border-radius: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    & {
      animation: none !important;
    }
  }
`;
