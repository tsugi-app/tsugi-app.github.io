import { useEffect } from 'react';
import { SnackbarRegion } from './components/Snackbar';
import { Tabs } from './components/Tabs';
import { Icon } from './components/Icon';
import { useContent } from './lib/content';
import { useRoute } from './lib/router';
import type { Content } from './lib/types';
import { Discover } from './screens/Discover';
import { MapScreen } from './screens/MapScreen';
import { Place } from './screens/Place';
import { Privacy } from './screens/Privacy';
import { Saved } from './screens/Saved';
import { Settings } from './screens/Settings';

// 화면마다 자기 앱 바를 그린다. 상세는 탭 바 대신 하단 액션 바를 쓰고, 설정·처리방침은 탭 바를 숨긴다 (docs/DESIGN.md §3).
export function App({ initial }: { initial: Content }) {
  const route = useRoute();
  const content = useContent(initial);
  const isPlace = route.name === 'place';
  // 상세·설정·처리방침은 하위 화면이라 탭 바를 숨긴다.
  const isSub = isPlace || route.name === 'settings' || route.name === 'privacy';
  const placeId = isPlace ? route.id : '';
  // 지도 보기는 화면 높이를 꽉 채우므로 탭 바 아래 여백을 따로 두지 않는다.
  const isMapView = route.name === 'map' && route.query.get('view') !== 'list';

  useEffect(() => {
    if (placeId || route.name === 'privacy') window.scrollTo(0, 0);
  }, [placeId, route.name]);

  return (
    <div className={`app${isPlace ? ' has-action-bar' : ''}${isMapView ? ' is-map' : ''}`}>
      {route.name === 'discover' && <Discover content={content} query={route.query} />}
      {route.name === 'place' && <Place content={content} id={route.id} />}
      {route.name === 'map' && <MapScreen content={content} query={route.query} />}
      {route.name === 'saved' && <Saved content={content} query={route.query} />}
      {route.name === 'settings' && <Settings />}
      {route.name === 'privacy' && <Privacy />}
      {!isSub && <Tabs route={route} />}
      <SnackbarRegion />
    </div>
  );
}

// 콘텐츠를 끝내 받지 못했을 때 (웹만, 첫 방문에 연결이 끊긴 경우). 빈 상태 패턴을 그대로 쓴다 (docs/DESIGN.md §3).
export function LoadFailed() {
  return (
    <div className="app">
      <div className="empty" role="alert">
        <Icon name="discover" size={48} />
        <p>장소를 불러오지 못했어요. 연결을 확인하고 다시 불러와 주세요.</p>
        <button className="btn btn--neutral-weak" onClick={() => window.location.reload()}>
          다시 불러오기
        </button>
      </div>
    </div>
  );
}
