import useHomeMap from '../../hooks/operations/useHomeMap.js';
import HomeMapView from './HomeMapView.jsx';
function HomeMap() {
  const model = useHomeMap();
  return <HomeMapView {...model} />;
}
export default HomeMap;
