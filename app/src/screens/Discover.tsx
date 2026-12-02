import { Fragment, useEffect, useMemo } from 'react';
import { AdBanner } from '../components/AdBanner';
import { AppBar } from '../components/AppBar';
import { ChipRow } from '../components/ChipRow';
import { Icon } from '../components/Icon';
import { PlaceCard } from '../components/PlaceCard';
import { cardTypeOf } from '../components/PlaceParts';
import { TripDates } from '../components/TripDates';
import { track } from '../lib/analytics';
import { areaFilter, type PlaceView, viewOf } from '../lib/content';
import { effectiveEnd, endsSoon, todayTokyo, type Trip } from '../lib/dates';
import { distanceLabel, distanceM, NEAR_MAX_M } from '../lib/geo';
import { go, hrefTo } from '../lib/router';
import { setLastCity, useLastCity } from '../lib/storage';
import { CITY_LABEL, citiesWithPlaces, cityOf, type City, type Content, HOOD_LABEL, type Tag, TAG_LABEL } from '../lib/types';

interface Props {
  content: Content;
  query: URLSearchParams;
}

const AD_AFTER = 5;

// 필터 상태는 URL(#/?city=&hood=&tag=&near=&from=&to=&c=)에만 있다. 진입 링크가 곧 필터다.
// 도시·동네·취향·근처 조건 없이 들어오면(탭 바의 「발견」) 마지막에 칩으로 고른 도시로 시작한다. 조건이 붙은 링크는 그대로 따른다.
// near=<placeId>는 「○○ 근처」: 그 장소에서 직선 NEAR_MAX_M 안쪽만 가까운 순으로 보여 주고, 도시·동네 칩 대신 기준 칩 하나를 둔다.
export function Discover({ content, query: rawQuery }: Props) {
  const today = todayTokyo();
  const lastCity = useLastCity();
  const query = useMemo(() => {
    if (!lastCity || ['city', 'hood', 'tag', 'near'].some((k) => rawQuery.get(k))) return rawQuery;
    if (!citiesWithPlaces(content.places).includes(lastCity as City)) return rawQuery;
    const q = new URLSearchParams(rawQuery);
    q.set('city', lastCity);
    return q;
  }, [rawQuery, lastCity, content]);
  const area = useMemo(() => areaFilter(content.places, query), [content, query]);
  const { city, hood } = area;
  const tag = (query.get('tag') ?? '') as Tag | '';
  const from = query.get('from');
  const to = query.get('to');
  const trip = useMemo<Trip | undefined>(() => (from && to ? { from, to } : undefined), [from, to]);
  const nearId = query.get('near');
  const anchor = useMemo(() => (nearId ? content.places.find((p) => p.id === nearId) : undefined), [content, nearId]);

  useEffect(() => {
    track('discovery_viewed', {
      city: city || undefined,
      hood: hood || undefined,
      tag: tag || undefined,
      hasTrip: !!trip,
      hasNear: !!anchor,
    });
  }, [city, hood, tag, trip, anchor]);

  // 끝난 소식만 남은 곳은 빼고, 살아 있는 소식이 있으면 "새 소식"(그중 곧 끝나는 것은 따로), 없으면 "편집 추천"으로 나눈다.
  const { soon, fresh, editorial, distance } = useMemo(() => {
    const soon: PlaceView[] = [];
    const fresh: PlaceView[] = [];
    const editorial: PlaceView[] = [];
    const meters = new Map<string, number>();
    const end = new Map<string, string>();
    for (const p of content.places) {
      if (tag && !p.tags.includes(tag)) continue;
      if (anchor) {
        if (p.id === anchor.id || cityOf(p) !== cityOf(anchor)) continue;
        const m = distanceM(anchor.geo, p.geo);
        if (m > NEAR_MAX_M) continue;
        meters.set(p.id, m);
      } else if (!area.match(p)) continue;
      const v = viewOf(content, p.id)!;
      const card = cardTypeOf(v, today, trip);
      if (card.ended) continue;
      if (!card.update) editorial.push(v);
      else if (endsSoon(card.update, today, trip)) {
        end.set(p.id, effectiveEnd(card.update));
        soon.push(v);
      } else fresh.push(v);
    }
    // 기준 장소가 있으면 가까운 순, 없으면 곧 끝나는 묶음만 먼저 끝나는 순.
    const byNear = (a: PlaceView, b: PlaceView) => meters.get(a.place.id)! - meters.get(b.place.id)!;
    if (anchor) for (const l of [soon, fresh, editorial]) l.sort(byNear);
    else soon.sort((a, b) => end.get(a.place.id)!.localeCompare(end.get(b.place.id)!));
    const distance = (v: PlaceView) => (anchor ? distanceLabel(anchor.geo, v.place.geo) : undefined);
    return { soon, fresh, editorial, distance };
  }, [content, area, tag, today, trip, anchor]);

  const setParams = (patch: Record<string, string>) => {
    const q = new URLSearchParams(query);
    for (const [k, v] of Object.entries(patch)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    go(`/?${q.toString()}`);
  };
  const setParam = (k: string, v: string) => setParams({ [k]: v });
  const pickCity = (c: City | '') => {
    setLastCity(c);
    setParams({ city: c, hood: '' });
  };

  const pairName = (v: PlaceView) =>
    v.take?.pairWith ? content.places.find((p) => p.id === v.take!.pairWith)?.name.ko : undefined;

  // 배너는 목록 전체에서 다섯 번째 카드 뒤에 한 번만 (토스 채널만, components/AdBanner.tsx). 카드가 다섯 곳보다 적으면 없다.
  const list = (items: PlaceView[], offset: number) => (
    <ul className="place-list">
      {items.map((v, i) => (
        <Fragment key={v.place.id}>
          <li>
            <PlaceCard view={v} today={today} trip={trip} pairName={pairName(v)} distance={distance(v)} />
          </li>
          {offset + i === AD_AFTER - 1 && (
            <li>
              <AdBanner slot="discover" />
            </li>
          )}
        </Fragment>
      ))}
    </ul>
  );

  const sections = [
    { key: 'soon', title: trip ? '여행 중에 끝나요' : '곧 끝나요', items: soon },
    { key: 'fresh', title: trip ? '여행 기간 중 새 소식' : '지금 새 소식', items: fresh },
    { key: 'editorial', title: '편집 추천', items: editorial },
  ].filter((x) => x.items.length > 0);
  const total = sections.reduce((n, x) => n + x.items.length, 0);

  return (
    <>
      <AppBar
        right={
          <a className="icon-btn" href={hrefTo('/settings')} aria-label="설정">
            <Icon name="settings" />
          </a>
        }
      />
      <section>
        {anchor && (
          <div className="chip-row" role="group" aria-label="기준 장소">
            <button className="chip" aria-pressed onClick={() => setParam('near', '')}>
              <Icon name="pin" size={16} />
              {anchor.name.ko} 근처
            </button>
          </div>
        )}
        {/* 도시 → 동네는 한 줄에서 잇는다. 도시를 고르면 그 줄이 「‹ 도시」 칩 + 그 도시의 동네로 바뀌고, 도시 칩을 누르면 도시 목록으로 돌아간다. */}
        {!anchor && area.cities.length > 1 && !city && (
          <ChipRow label="도시">
            <button className="chip" aria-pressed>
              전체
            </button>
            {area.cities.map((c) => (
              <button key={c} className="chip" aria-pressed={false} onClick={() => pickCity(c)}>
                {CITY_LABEL[c]}
              </button>
            ))}
          </ChipRow>
        )}
        {!anchor && city && (area.cities.length > 1 || area.hoods.length > 0) && (
          <ChipRow label="동네">
            {area.cities.length > 1 ? (
              <>
                <button className="chip" aria-pressed aria-label={`${CITY_LABEL[city]}, 도시 다시 고르기`} onClick={() => pickCity('')}>
                  <Icon name="back" size={16} />
                  {CITY_LABEL[city]}
                </button>
                {area.hoods.length > 0 && <span className="chip-sep" aria-hidden />}
              </>
            ) : (
              <button className="chip" aria-pressed={!hood} onClick={() => setParams({ city, hood: '' })}>
                전체
              </button>
            )}
            {area.hoods.map((h) => (
              <button key={h} className="chip" aria-pressed={hood === h} onClick={() => setParams({ city, hood: hood === h ? '' : h })}>
                {HOOD_LABEL[h]}
              </button>
            ))}
          </ChipRow>
        )}
        <ChipRow label="취향">
          {(Object.keys(TAG_LABEL) as Tag[]).map((t) => (
            <button key={t} className="chip" aria-pressed={tag === t} onClick={() => setParam('tag', tag === t ? '' : t)}>
              {TAG_LABEL[t]}
            </button>
          ))}
        </ChipRow>
        <TripDates
          from={from}
          to={to}
          today={today}
          onChange={(f, t) => setParams({ from: f, to: t })}
          onClear={() => setParams({ from: '', to: '' })}
        />
        <div className="divider-band" />

        {total === 0 && (
          <div className="empty">
            <Icon name="discover" size={48} />
            <p>{anchor ? `${anchor.name.ko} 근처엔 아직 후보가 없어요.` : '이 조건엔 아직 후보가 없어요.'}</p>
            <button
              className="btn btn--neutral-weak"
              onClick={() => {
                setLastCity('');
                setParams({ city: '', hood: '', tag: '', near: '' });
              }}
            >
              {anchor ? '근처·취향 조건 풀기' : '동네·취향 조건 풀기'}
            </button>
          </div>
        )}

        {sections.map((x, i) => (
          <Fragment key={x.key}>
            <h2 className="list-header">
              {x.title}
              <small>{x.items.length}곳</small>
            </h2>
            {list(
              x.items,
              sections.slice(0, i).reduce((n, y) => n + y.items.length, 0),
            )}
          </Fragment>
        ))}
      </section>
    </>
  );
}
