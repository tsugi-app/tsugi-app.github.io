import { type ReactNode, useEffect, useMemo } from 'react';
import { AdBanner } from '../components/AdBanner';
import { AppBar } from '../components/AppBar';
import { Icon, type IconName } from '../components/Icon';
import { cardTypeOf, dday, SaveButton, Thumb, typeVars } from '../components/PlaceParts';
import { showSnackbar } from '../components/Snackbar';
import { track, trackPlaceOpened } from '../lib/analytics';
import { googleMapsUrl, openExternal, sharePageUrl, sharePlace, SUPPORTS_CALENDAR } from '../lib/channel';
import { type PlaceView, viewOf } from '../lib/content';
import { daysLeft, formatDate, isUpdateActive, todayTokyo } from '../lib/dates';
import { distanceLabel, nearby } from '../lib/geo';
import { buildIcs, saveIcs } from '../lib/ics';
import { hrefTo } from '../lib/router';
import {
  areaLabel,
  cityOf,
  type Content,
  HOOD_LABEL,
  type Media,
  MEDIA_LABEL,
  type MediaKind,
  type Place as PlaceData,
  TAG_LABEL,
  TYPE_LABEL,
  type Update,
} from '../lib/types';

interface Props {
  content: Content;
  id: string;
}

// 「어떻게 끼워 넣을까」에 보여 줄 근처 장소 수 (짝 장소 포함).
const NEARBY_SHOWN = 3;

// 상세는 기획안의 5블록 순서를 그대로 따른다. 빈 블록은 숨기지 않고 "확인 중"으로 보인다.
export function Place({ content, id }: Props) {
  const view = viewOf(content, id);
  // viewOf는 그릴 때마다 새 객체를 주므로 의존성에는 있는지 여부만 둔다 (다시 그려도 한 번만 기록).
  const found = !!view;
  useEffect(() => {
    if (view) trackPlaceOpened(id, cardTypeOf(view, todayTokyo()).type);
  }, [id, found]);

  if (!view) {
    return (
      <>
        <AppBar back title={<h1 className="app-bar-title">장소</h1>} />
        <div className="empty">
          <Icon name="place" size={48} />
          <p>이 장소의 정보가 아직 없어요.</p>
          <a className="btn btn--neutral-weak" href={hrefTo('/')}>
            다른 곳 둘러보기
          </a>
        </div>
      </>
    );
  }
  return <PlaceDetail view={view} content={content} />;
}

function Block({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="block">
      <h2 className="block-title">{title}</h2>
      {children ? <div className="block-body">{children}</div> : <p className="block-body pending">확인 중</p>}
    </section>
  );
}

function PlaceDetail({ view, content }: { view: PlaceView; content: Content }) {
  const today = todayTokyo();
  const { place, take } = view;
  const { type } = cardTypeOf(view, today);
  // 끝나지 않은 소식을 시작일 순으로 모두 보여 준다 (예: 지금 전시 + 다음 전시).
  const current = view.updates.filter((u) => isUpdateActive(u, today)).sort((a, b) => a.start.localeCompare(b.start));
  const pair = take?.pairWith ? content.places.find((p) => p.id === take.pairWith) : undefined;
  // 같은 도시에서 가까운 곳(직선 NEAR_MAX_M 안쪽, 끝난 곳 제외). 편집자가 고른 짝 장소 다음에 놓고, 합쳐 세 곳까지 보여 준다.
  const { near, more } = useMemo(() => {
    const others = content.places
      .filter((p) => p.id !== place.id && p.id !== pair?.id && cityOf(p) === cityOf(place))
      .map((p) => viewOf(content, p.id)!)
      .map((v) => ({ ...cardTypeOf(v, today), place: v.place, geo: v.place.geo }))
      .filter((x) => !x.ended);
    const all = nearby(others, place.geo);
    const shown = all.slice(0, pair ? NEARBY_SHOWN - 1 : NEARBY_SHOWN);
    return { near: shown, more: all.length > shown.length };
  }, [content, place, pair, today]);

  const share = async () => {
    showSnackbar(await sharePlace(place.id, `${place.name.ko} — 츠기`));
  };

  const status = (u: Update) => {
    if (u.start > today) return '시작 전';
    const n = daysLeft(u, today);
    return n === null ? null : dday(n);
  };

  // 끝나는 날이 정해진 소식 중 가장 먼저 끝나는 것. 그 마지막 날을 캘린더 파일로 내려받을 수 있다(웹만).
  const closing = SUPPORTS_CALENDAR
    ? current.filter((u) => u.end).sort((a, b) => a.end!.localeCompare(b.end!))[0]
    : undefined;
  const addLastDay = (u: Update) => {
    const link = sharePageUrl(`/p/${place.id}/`);
    saveIcs(
      `tsugi-${place.id}.ics`,
      buildIcs({
        uid: `${u.id}-last`,
        date: u.end!,
        title: `${place.name.ko} ${TYPE_LABEL[u.type]} 마지막 날`,
        location: place.address ?? place.name.ja,
        description: [u.note, link].filter(Boolean).join('\n'),
        url: link,
      }),
    );
    track('calendar_added', { placeId: place.id, from: 'detail' });
    showSnackbar('캘린더 파일을 받았어요. 열어서 일정에 넣어 주세요.');
  };

  const when =
    current.length > 0 ? (
      <>
        <ul className="when-list">
          {current.map((u) => (
            <li key={u.id}>
              <span className="badge" style={typeVars(u.type)}>
                {TYPE_LABEL[u.type]}
                {status(u) && ` ${status(u)}`}
              </span>
              <span>
                {formatDate(u.start)}
                {u.end ? ` ~ ${formatDate(u.end)}` : ''}
              </span>
              {u.note && <span className="when-note">{u.note}</span>}
            </li>
          ))}
        </ul>
        {take?.evergreen && <p className="block-note">소식이 끝난 뒤에도 갈 수 있어요.</p>}
        {closing && (
          <button className="btn btn--sm btn--neutral-weak block-action" onClick={() => addLastDay(closing)}>
            <Icon name="calendar" size={16} />
            마지막 날({formatDate(closing.end!)}) 캘린더에 넣기
          </button>
        )}
      </>
    ) : take?.evergreen ? (
      '상시 방문할 수 있어요'
    ) : undefined;

  return (
    <>
      <AppBar
        back
        title={<h1 className="app-bar-title">{place.name.ko}</h1>}
        right={
          <button className="icon-btn" aria-label="공유" onClick={share}>
            <Icon name="share" />
          </button>
        }
      />
      <article>
        <Thumb place={place} type={type} variant="hero" />
        <header className="detail-head">
          <div className="badges">
            <span className="badge" style={typeVars(type)}>
              {TYPE_LABEL[type]}
            </span>
            <span className="meta">
              {areaLabel(place)}
              {place.tags.map((t) => (
                <span key={t} className="meta-sep">
                  {TAG_LABEL[t]}
                </span>
              ))}
            </span>
          </div>
          <h2 className="detail-name">{place.name.ko}</h2>
          {(place.name.ja || place.address) && (
            <p className="detail-sub ja">
              {place.name.ja}
              {place.name.ja && place.address && <br />}
              {place.address}
            </p>
          )}
          {place.official && (
            <p className="detail-sub">
              <a
                className="link"
                href={place.official}
                onClick={(e) => {
                  e.preventDefault();
                  track('source_opened', { placeId: place.id });
                  openExternal(place.official!);
                }}
              >
                공식 출처 보기
              </a>
            </p>
          )}
        </header>

        <Block title="왜 갈까">{take?.why}</Block>
        <Block title="누구에게 맞을까">
          {take && (take.forWhom || take.notFor) && (
            <>
              {take.forWhom}
              {take.notFor && <p className="block-note">기대와 다를 수 있는 사람 · {take.notFor}</p>}
            </>
          )}
        </Block>
        <Block title="언제 갈 수 있을까">{when}</Block>
        <Block title="무엇이 다를까">{take?.differsFrom}</Block>
        <Block title="어떻게 끼워 넣을까">
          {(pair || near.length > 0) && (
            <div className="pair-list">
              {pair && (
                <a className="pair-link" href={hrefTo(`/p/${pair.id}`)}>
                  <Thumb place={pair} type="editorial" variant="mini" />
                  <span className="pair-link-text">
                    <span className="meta">근처 한 곳 · {HOOD_LABEL[pair.hood]}</span>
                    <b>{pair.name.ko}</b>
                  </span>
                  <Icon name="forward" size={20} />
                </a>
              )}
              {near.map(({ item }) => (
                <a key={item.place.id} className="pair-link" href={hrefTo(`/p/${item.place.id}`)}>
                  <Thumb place={item.place} type={item.type} variant="mini" />
                  <span className="pair-link-text">
                    <span className="meta">
                      {distanceLabel(place.geo, item.place.geo)} · {HOOD_LABEL[item.place.hood]}
                    </span>
                    <b>{item.place.name.ko}</b>
                  </span>
                  <Icon name="forward" size={20} />
                </a>
              ))}
              {more && (
                // 발견 화면 맨 위의 「○○ 근처」 칩부터 보이게 올려 두고 넘어간다.
                <a className="btn btn--sm btn--neutral-weak" href={hrefTo(`/?near=${place.id}`)} onClick={() => window.scrollTo(0, 0)}>
                  이 근처 더 보기
                </a>
              )}
            </div>
          )}
        </Block>
        {place.media && place.media.length > 0 && <MediaBlock place={place} media={place.media} />}
        <AdBanner slot="place" />
      </article>

      <div className="action-bar">
        <div className="action-bar-inner">
          <SaveButton place={place} from="detail" size={26} />
          <span className="action-bar-sep" aria-hidden />
          <button
            className="btn btn--lg btn--brand-solid btn--grow"
            onClick={() => {
              track('map_opened', { placeId: place.id, from: 'detail' });
              openExternal(googleMapsUrl(place));
            }}
          >
            <Icon name="pin" size={20} />
            지도에서 열기
          </button>
        </div>
      </div>
    </>
  );
}

const MEDIA_ICON: Record<MediaKind, IconName> = { youtube: 'video', instagram: 'photo', blog: 'article' };

// 다른 사람이 올린 영상·글. 퍼오지 않고 링크 카드로만 보여 준다 (외부 서비스를 불러오지 않는다).
// 콘텐츠가 있을 때만 나오는 블록이라 "확인 중"을 쓰지 않는다.
function MediaBlock({ place, media }: { place: PlaceData; media: Media[] }) {
  return (
    <section className="block">
      <h2 className="block-title">영상·글로 미리 보기</h2>
      <ul className="media-list">
        {media.map((m) => (
          <li key={m.url}>
            <a
              className="media-link"
              href={m.url}
              onClick={(e) => {
                e.preventDefault();
                track('media_opened', { placeId: place.id, kind: m.kind });
                openExternal(m.url);
              }}
            >
              <span className="media-link-icon">
                <Icon name={MEDIA_ICON[m.kind]} size={20} />
              </span>
              <span className="media-link-text">
                <b>{m.title}</b>
                <span className="meta">
                  {MEDIA_LABEL[m.kind]} · {m.author} · {m.date.replaceAll('-', '.')}
                </span>
              </span>
              <Icon name="forward" size={20} />
            </a>
          </li>
        ))}
      </ul>
      <p className="block-note">다른 사람이 올린 글이에요. 누르면 해당 사이트로 이동해요</p>
    </section>
  );
}
