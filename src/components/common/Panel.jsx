import styled from "@emotion/styled";
function Panel({
  bodyAs: Body = "div",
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
  return <CommonPanel className={`panel ${className}`} style={style} {...rest}>
      {(code || title || actions) && <CommonPanelHead className={"panel-head"}>
          {code && <CommonPanelCode className={"panel-code"}>{code}</CommonPanelCode>}
          {title && <CommonPanelTitle className={"panel-title"}>{title}</CommonPanelTitle>}
          {desc && <CommonPanelDesc className={"panel-desc"}>{desc}</CommonPanelDesc>}
          {actions && <PanelActions className={"panel-actions"}>{actions}</PanelActions>}
        </CommonPanelHead>}
      <CommonPanelBody className={`panel-body ${pad ? 'pad' : ''} ${bodyClass}`} as={Body}>{children}</CommonPanelBody>
    </CommonPanel>;
}
export default Panel;
const PanelActions = styled.div`
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;

  & .cmp-chk {
    margin: 0 8px 0 0;
    font-size: calc(11.5px * var(--fs));
  }
`;
const CommonPanel = styled.section`
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg-2);
  border: 1px solid var(--line);

  &::before {
    content: '';
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
    z-index: 1;
  }
  &::after {
    content: '';
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
    z-index: 1;
  }
  &::before {
    top: -1px;
    left: -1px;
    border-top: 1px solid var(--line-3);
    border-left: 1px solid var(--line-3);
  }
  &::after {
    bottom: -1px;
    right: -1px;
    border-bottom: 1px solid var(--line-3);
    border-right: 1px solid var(--line-3);
  }
`;
const CommonPanelHead = styled.header`
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  padding: 0 10px 0 12px;
  border-bottom: 1px solid var(--line);
  background: var(--bg-3);
`;
const CommonPanelCode = styled.span`
  font-family: var(--mono);
  font-size: calc(10.5px * var(--fs));
  letter-spacing: 0.08em;
  color: var(--accent);
  white-space: nowrap;
`;
const CommonPanelTitle = styled.h2`
  font-size: calc(13px * var(--fs));
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
`;
const CommonPanelDesc = styled.span`
  font-size: calc(11.5px * var(--fs));
  color: var(--fg-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
`;
const CommonPanelBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;

  &.pad {
    padding: 12px;
  }
`;
