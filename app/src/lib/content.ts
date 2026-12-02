import { useEffect, useState } from 'react';
import { BUNDLED_CONTENT, CONTENT_URL } from './channel';
import {
  type City,
  type Content,
  type Hood,
  type Place,
  type Take,
  type Update,
  CITIES,
  HOOD_CITY,
  HOODS,
  cityOf,
  citiesWithPlaces,
} from './types';

async function fetchContent(init?: RequestInit): Promise<Content> {
  const r = await fetch(CONTENT_URL, init);
  if (!r.ok) throw new Error(`content.json ${r.status}`);
  return (await r.json()) as Content;
}

// 처음 그릴 콘텐츠. main.tsx가 이걸 받은 뒤에 화면을 그린다 (로딩 표시를 두지 않는다, docs/DESIGN.md §3).
//   웹: 같은 배포의 content.json. 연결이 잠깐 끊겼을 수 있어 한 번 더 해 본다.
//   토스: 번들 내장본.
export async function loadContent(): Promise<Content> {
  if (BUNDLED_CONTENT) return (await BUNDLED_CONTENT()) as unknown as Content;
  try {
    return await fetchContent();
  } catch {
    await new Promise((ok) => setTimeout(ok, 1000));
    return fetchContent();
  }
}

// 토스는 내장본으로 그린 뒤 Pages의 최신본이 더 새로우면 교체한다. 웹은 처음 받은 것이 곧 최신본이다.
export function useContent(initial: Content): Content {
  const [content, setContent] = useState<Content>(initial);
  useEffect(() => {
    if (!BUNDLED_CONTENT) return;
    const ctrl = new AbortController();
    fetchContent({ signal: ctrl.signal, cache: 'no-cache' })
      .then((c) => {
        if (c.builtAt > initial.builtAt) setContent(c);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [initial]);
  return content;
}

export interface PlaceView {
  place: Place;
  updates: Update[];
  take?: Take;
}

export function viewOf(c: Content, placeId: string): PlaceView | undefined {
  const place = c.places.find((p) => p.id === placeId);
  if (!place) return undefined;
  return {
    place,
    updates: c.updates.filter((u) => u.placeId === placeId),
    take: c.takes.find((t) => t.placeId === placeId),
  };
}

// 도시·동네 필터 (#/?city=&hood=, #/map?city=&hood=). 발견·지도 탭이 같이 쓴다.
// - 칩에는 장소가 하나라도 있는 도시·동네만 나온다.
// - 도시가 하나뿐이면 도시 칩 줄은 숨기고 그 도시로 본다.
// - ?hood=만 있는 옛 링크(공유 페이지 포함)는 동네에서 도시를 알아낸다.
export interface AreaFilter {
  city: City | '';
  hood: Hood | '';
  /** 도시 칩 (장소가 있는 도시). 2개 이상일 때만 보여 준다. */
  cities: City[];
  /** 지금 도시의 동네 칩. 도시를 고르기 전엔 비어 있다. */
  hoods: Hood[];
  match: (p: Place) => boolean;
}

export function areaFilter(places: Place[], query: URLSearchParams): AreaFilter {
  const qHood = query.get('hood') as Hood | null;
  const qCity = query.get('city') as City | null;
  const hood: Hood | '' = qHood && HOODS.includes(qHood) ? qHood : '';
  const cities = citiesWithPlaces(places);
  const city: City | '' =
    (qCity && CITIES.includes(qCity) ? qCity : '') || (hood ? HOOD_CITY[hood] : '') || (cities.length === 1 ? cities[0] : '');
  const hoods = city ? HOODS.filter((h) => HOOD_CITY[h] === city && places.some((p) => p.hood === h)) : [];
  return {
    city,
    hood,
    cities,
    hoods,
    match: (p) => (!city || cityOf(p) === city) && (!hood || p.hood === hood),
  };
}
