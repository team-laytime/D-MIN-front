import { useCssClassNames } from "../../styles/StyleScope.jsx";
const St = ({
  tone,
  children,
  className = ''
}) => {
  const cx = useCssClassNames([]);
  return <span className={cx(`st ${tone} ${className}`)}>{children}</span>;
};
export default St;
