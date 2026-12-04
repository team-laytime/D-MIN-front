import { Classes } from "@blueprintjs/core";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
const Skel = ({
  w = '100%',
  h = 12,
  style,
  className = ''
}) => {
  const cx = useCssClassNames([]);
  return <span aria-hidden className={cx(`skel ${Classes.SKELETON} ${className}`)} style={{
    display: 'block',
    width: w,
    height: h,
    ...style
  }} />;
};
export default Skel;
