import { useFontScale, FONT_SCALES, setFontScale } from "../../stores/theme.js";
import { Tooltip } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./layout.module.css";
function FontScale() {
  const cx = useCssClassNames([styles]);
  const cur = useFontScale();
  return <div className={cx("font-scale")} role="group" aria-label="글씨 크기">
      <span className={cx("faint tiny")}>글씨</span>
      {FONT_SCALES.map((f, i) => <Tooltip key={f.id} content={`글씨 ${f.label}`} placement="bottom">
          <button type="button" className={cx(cur === f.id ? 'on' : '')} style={{
        fontSize: 11 + i * 2.5
      }} aria-pressed={cur === f.id} aria-label={`글씨 ${f.label}`} onClick={() => setFontScale(f.id)}>가</button>
        </Tooltip>)}
    </div>;
}
export default withStyles(FontScale, [styles]);
