import useHomeMap from '../../hooks/operations/useHomeMap.js';
import HomeMapView from './HomeMapView.jsx';
import { withStyles } from '../../styles/StyleScope.jsx';
import styles from './operations.module.css';
function HomeMap() {
  const model = useHomeMap();
  return <HomeMapView {...model} />;
}
export default withStyles(HomeMap, [styles]);
