import { PEOPLE } from '../../utils/views/VesselDrawer.js';
import { useCssClassNames, withStyles } from '../../styles/StyleScope.jsx';
import styles from './vessels.module.css';
function Mentions({
  text
}) {
  const cx = useCssClassNames([styles]);
  return text.split(new RegExp(`(@(?:${PEOPLE.join('|')}))`)).map((part, i) => part.startsWith('@') && PEOPLE.includes(part.slice(1)) ? <b key={i} className={cx('vd-mention')}>{part}</b> : part);
}
export default withStyles(Mentions, [styles]);
