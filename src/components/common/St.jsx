import StatusIndicator from "./StatusIndicator.jsx";
const St = ({
  tone,
  children,
  className = ''
}) => {
  return <StatusIndicator className={`st ${tone} ${className}`}>{children}</StatusIndicator>;
};
export default St;
