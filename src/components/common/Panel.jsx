import { useCssClassNames } from "../../styles/StyleScope.jsx";
function Panel({
  code,
  title,
  desc,
  actions,
  pad = false,
  className = '',
  bodyClass = '',
  style,
  children,
  ...rest
}) {
  const cx = useCssClassNames([]);
  return <section className={cx(`panel ${className}`)} style={style} {...rest}>
      {(code || title || actions) && <header className={cx("panel-head")}>
          {code && <span className={cx("panel-code")}>{code}</span>}
          {title && <h2 className={cx("panel-title")}>{title}</h2>}
          {desc && <span className={cx("panel-desc")}>{desc}</span>}
          {actions && <div className={cx("panel-actions")}>{actions}</div>}
        </header>}
      <div className={cx(`panel-body ${pad ? 'pad' : ''} ${bodyClass}`)}>{children}</div>
    </section>;
}
export default Panel;
