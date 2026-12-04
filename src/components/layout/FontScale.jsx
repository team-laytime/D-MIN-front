import styled from "@emotion/styled";
import { useFontScale, FONT_SCALES, setFontScale } from "../../stores/theme.js";
import { Tooltip } from "@blueprintjs/core";
function FontScale() {
  const cur = useFontScale();
  return <FontScaleElement className={"font-scale"} role="group" aria-label="글씨 크기">
      <span className={"faint tiny"}>글씨</span>
      {FONT_SCALES.map((f, i) => <Tooltip key={f.id} content={`글씨 ${f.label}`} placement="bottom">
          <button type="button" className={cur === f.id ? 'on' : ''} style={{
        fontSize: 11 + i * 2.5
      }} aria-pressed={cur === f.id} aria-label={`글씨 ${f.label}`} onClick={() => setFontScale(f.id)}>가</button>
        </Tooltip>)}
    </FontScaleElement>;
}
export default FontScale;
const FontScaleElement = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-right: 4px;

  & .faint {
    margin-right: 4px;
  }
  & button {
    min-width: 26px;
    height: 26px;
    padding: 0 4px;
    border: 1px solid var(--line-2);
    background: var(--bg-2);
    color: var(--fg-2);
    font-family: var(--sans);
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
  }
  & button + button {
    border-left: 0;
  }
  & button.on {
    border-color: var(--accent);
    background: var(--accent-wash);
    color: var(--accent);
  }
  & button:hover {
    color: var(--fg);
  }
`;
