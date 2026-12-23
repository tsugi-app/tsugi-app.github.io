// 채널 분기는 이 파일과 analytics.ts 두 곳에서만 한다.
// 토스 채널은 앱인토스 SDK(@apps-in-toss/web-framework)를 쓴다. 웹 번들에 SDK가 실리지 않게 언제나 동적 import로 부른다.
import { goBack, parse } from './router';
import type { ThemePref } from './storage';

export type Channel = 'web' | 'toss';

export const CHANNEL: Channel = import.meta.env.VITE_CHANNEL === 'toss' ? 'toss' : 'web';

export const WEB_BASE_URL = 'https://tsugi-app.github.io';

// 다크 모드는 웹만 지원한다. 앱인토스는 다크 모드를 지원하지 않아 라이트로 고정한다.
export const SUPPORTS_THEME = CHANNEL === 'web';

// 앱 바 워드마크 왼쪽 아이콘은 웹만. 앱인토스는 토스 상단 바가 앱 이름·아이콘을 따로 보여 줄 수 있어 겹치지 않게 뺀다.
export const SHOW_WORDMARK_ICON = CHANNEL === 'web';

// 화면 안 뒤로 가기 버튼은 웹만. 앱인토스는 토스 상단 바의 뒤로 가기만 보여야 한다(같이 보이면 검수 반려).
export const SHOW_IN_APP_BACK = CHANNEL === 'web';

// 저장 목록 보관 링크는 웹만. 사파리 7일 삭제 대비용이고, 토스 안에서 웹 주소로 내보내면 자사 서비스 이동 유도로 볼 수 있다.
// 앱인토스 SDK 3.1 이상은 localStorage를 미니앱 origin(<appName>.apps.tossmini.com)에 유지한다.
export const SUPPORTS_KEEP_LINK = CHANNEL === 'web';

// 캘린더 파일(.ics) 내려받기는 웹만. 토스 미니앱 안에서는 파일을 내려받아 다른 앱으로 넘길 수 없다.
export const SUPPORTS_CALENDAR = CHANNEL === 'web';

export const TOSS_APP_NAME = 'tsugi';

// 인앱 광고(배너)는 토스 채널만. 웹에는 광고를 넣지 않는다.
// 광고 그룹 ID는 앱인토스 콘솔 → 인앱 광고에서 발급. 비어 있으면 그 자리는 아무것도 그리지 않는다.
export type AdSlot = 'discover' | 'place';
const AD_GROUP_ID: Record<AdSlot, string> = {
  discover: 'ait.v2.live.8f075f068cbc4a2e', // 발견목록_배너
  place: 'ait.v2.live.ce328e6539fb453c', // 장소상세_배너
};
export const SHOW_ADS = CHANNEL === 'toss';

const toss = () => import('@apps-in-toss/web-framework');

// 앱 시작 때 한 번. 토스 채널에서만:
//   - 공유 링크(intoss://tsugi?p=<placeId>)로 들어오면 해당 장소 화면으로 보낸다.
//   - 핀치 확대를 막는다 (지도는 maplibre가 자체 제스처로 확대한다).
//   - 시스템·상단 바 뒤로 가기를 받아 앱 안에서 한 단계 뒤로, 첫 화면(발견)이면 미니앱을 닫는다.
export function setupChannel(): void {
  if (CHANNEL !== 'toss') return;
  const placeId = new URLSearchParams(window.location.search).get('p');
  if (placeId) window.history.replaceState(null, '', `${window.location.pathname}#/p/${encodeURIComponent(placeId)}`);
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
  void toss()
    .then(({ graniteEvent, Screen }) => {
      graniteEvent.addEventListener('backEvent', {
        onEvent: () => {
          if (parse(window.location.hash).name === 'discover') void Screen.close();
          else goBack();
        },
      });
    })
    .catch(() => {});
}

// 설정(시스템·라이트·다크)과 기기 설정을 합쳐 <html data-theme>을 단다.
// 브라우저 상단 색(theme-color)은 tokens.css의 바탕색을 읽어 맞춘다 (색 코드를 여기 쓰지 않는다).
let themePref: ThemePref = 'system';
let listening = false;

export function applyColorMode(pref: ThemePref): void {
  if (!SUPPORTS_THEME) return;
  themePref = pref;
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const sync = () => {
    const dark = themePref === 'dark' || (themePref === 'system' && media.matches);
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'light');
    const bg = getComputedStyle(root).getPropertyValue('--color-bg-layer-floating').trim();
    if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  };
  sync();
  if (!listening) {
    media.addEventListener('change', sync);
    listening = true;
  }
}

// 콘텐츠(content.json)를 읽는 곳 (lib/content.ts가 쓴다).
//   웹: 같은 배포의 /content.json 하나만 읽는다. JS 번들에는 싣지 않는다 — 실으면 같은 내용을 두 번 받고,
//       카드만 바뀐 날에도 JS 파일 이름이 바뀌어 다시 온 사람이 앱 전체를 새로 받는다.
//       index.html이 미리 받기 시작한다(vite.config.ts의 preload, 장소 페이지는 scripts/build-share.mjs).
//   토스: .ait에 든 내장본(BUNDLED_CONTENT)으로 바로 그리고, Pages의 파일이 더 새로우면 바꾼다.
export const CONTENT_URL = CHANNEL === 'toss' ? `${WEB_BASE_URL}/content.json` : '/content.json';
export const BUNDLED_CONTENT = CHANNEL === 'toss' ? () => import('../../public/content.json').then((m) => m.default) : null;

// 오프라인 캐시(서비스 워커, scripts/sw.js)는 웹만. 한 번 연 화면·콘텐츠·그림을 기기에 두어 연결이 끊겨도 뜬다.
// 토스는 .ait가 기기에 있어 필요 없다. 개발 서버에서는 켜지 않는다(캐시가 고친 코드를 가린다).
export function registerOffline(): void {
  if (CHANNEL !== 'web' || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
    // 카드 그림도 미리 받아 둔다. 데이터 절약 모드면 본 그림만 캐시에 남긴다.
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage('warm-images')).catch(() => {});
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

// 장소 이미지. 토스 번들엔 빌드 시점 이미지만 들어 있어서, .ait를 올린 뒤 생긴 카드는
// 번들에 파일이 없다. content.json처럼 Pages에서 받는다.
export function imageUrl(file: string): string {
  return CHANNEL === 'toss' ? `${WEB_BASE_URL}/images/${file}` : `/images/${file}`;
}

// 장소·주제 공유는 미리보기(OG)가 붙는 정적 페이지 주소로 만든다 (scripts/build-share.mjs가 생성).
//   /p/<placeId>/ , /c/<도시|동네|취향>/ , /k/?keep=… (저장 목록 링크)
export function sharePageUrl(path: string): string {
  return `${WEB_BASE_URL}${path}`;
}

// 공유 시트가 있으면 쓰고, 없으면 클립보드에 복사한다. 결과를 사람이 읽을 문장으로 돌려준다.
export async function shareOrCopy(
  url: string,
  title: string,
  copied = '링크를 복사했어요. 메모나 카톡 나에게 보내기에 붙여 두세요.',
): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return '공유했어요.';
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return '';
  }
  try {
    await navigator.clipboard.writeText(url);
    return copied;
  } catch {
    window.prompt('아래 링크를 복사해 두세요.', url);
    return '';
  }
}

// 배너 SDK 초기화는 한 번만. 실패하거나 지원하지 않는 토스 버전이면 false이고, 이번 실행에서는 다시 시도하지 않는다.
let adsReady: Promise<boolean> | null = null;
function initAds(): Promise<boolean> {
  adsReady ??= toss()
    .then(
      ({ TossAds }) =>
        new Promise<boolean>((resolve) => {
          if (!TossAds.initialize.isSupported()) return resolve(false);
          TossAds.initialize({
            callbacks: { onInitialized: () => resolve(true), onInitializationFailed: () => resolve(false) },
          });
        }),
    )
    .catch(() => false);
  return adsReady;
}

// 광고 에러 처리 (앱인토스 광고 운영 정책, 2026-12-26 시행). 광고가 안 나와도 화면은 그대로 쓸 수 있어야 한다.
//   1005(광고가 제한된 지면): 이번 실행에서는 그 자리에 다시 요청하지 않는다.
//   그 밖의 실패(재고 없음·네트워크·응답 없음): 화면을 오가도 AD_RETRY_MS가 지나야 다시 요청한다.
const AD_RESTRICTED = 1005;
const AD_RETRY_MS = 60_000;
const AD_TIMEOUT_MS = 10_000;
const adRetryAt: Partial<Record<AdSlot, number>> = {};

// 배너를 el에 붙인다. 광고가 그려지면 onShown, 어떤 이유로든 못 그리면 onEmpty를 한 번 부른다.
// 그려진 뒤에도 SDK가 앱 복귀 때 새 광고로 바꾸다 실패하면 onEmpty가 온다. 돌려받은 함수로 뗀다.
export function attachAdBanner(slot: AdSlot, el: HTMLElement, onShown: () => void, onEmpty: () => void): () => void {
  const id = AD_GROUP_ID[slot];
  if (!SHOW_ADS || !id || Date.now() < (adRetryAt[slot] ?? 0)) {
    onEmpty();
    return () => {};
  }
  let detach: (() => void) | null = null;
  let done = false;
  // 실패한 배너도 떼어 낸다. 붙여 두면 앱으로 돌아올 때마다 SDK가 다시 요청한다.
  const stop = () => {
    done = true;
    clearTimeout(timer);
    try {
      detach?.();
    } catch {
      // 떼다가 난 오류는 화면에 영향을 주지 않는다.
    }
    detach = null;
  };
  const fail = (code?: number) => {
    if (done) return;
    adRetryAt[slot] = code === AD_RESTRICTED ? Infinity : Date.now() + AD_RETRY_MS;
    stop();
    onEmpty();
  };
  // SDK가 아무 콜백도 주지 않을 때.
  const timer = setTimeout(() => fail(), AD_TIMEOUT_MS);
  void (async () => {
    const ready = await initAds();
    if (done) return;
    if (!ready) return fail();
    const { TossAds } = await toss();
    if (done) return;
    if (!TossAds.attachBanner.isSupported()) return fail();
    const banner = TossAds.attachBanner(id, el, {
      theme: 'light',
      variant: 'card',
      tone: 'grey',
      callbacks: {
        onAdRendered: () => {
          if (done) return;
          clearTimeout(timer);
          onShown();
        },
        onNoFill: () => fail(),
        onAdFailedToRender: (payload) => fail(payload?.error?.code),
      },
    });
    // 부착하는 도중에 이미 실패했으면(콜백이 먼저 온 경우) 바로 뗀다.
    if (done) banner.destroy();
    else detach = () => banner.destroy();
  })().catch(() => fail());
  return stop;
}

// 토스 채널의 핵심 행동 기록. 앱인토스 콘솔의 전환 지표(핵심 지표)가 이 이벤트로 계산된다.
// 보내는 값은 이벤트 이름과 장소 id·화면뿐이다. 웹은 아무것도 하지 않는다.
export function logTossEvent(name: string, params: Record<string, string | number | boolean | undefined>): void {
  if (CHANNEL !== 'toss') return;
  void toss()
    .then(({ Analytics }) => Analytics.log({ log_name: name, log_type: 'event', params }))
    .catch(() => {});
}

// 장소 공유. 웹은 미리보기가 붙는 정적 페이지 주소를, 토스는 토스 앱에서 열리는 공유 링크(intoss://)를 쓴다.
export async function sharePlace(placeId: string, title: string): Promise<string> {
  if (CHANNEL !== 'toss') return shareOrCopy(sharePageUrl(`/p/${placeId}/`), title);
  try {
    const { Share } = await toss();
    const link = await Share.createLink({
      path: `intoss://${TOSS_APP_NAME}?p=${encodeURIComponent(placeId)}`,
      ogImageUrl: `${WEB_BASE_URL}/icon-1024.png`,
    });
    await Share.sendMessage({ message: `${title}\n${link}` });
    return '';
  } catch {
    return '공유하지 못했어요. 잠시 뒤 다시 해 주세요.';
  }
}

// 바깥 링크(구글 지도·공식 페이지·출처). 토스는 미니앱 안에서 다른 사이트를 띄우면 안 돼서 기기 브라우저로 연다.
export function openExternal(url: string): void {
  if (CHANNEL === 'toss') {
    void toss()
      .then(({ Device }) => Device.openURL(url))
      .catch(() => {});
    return;
  }
  window.open(url, '_blank', 'noopener');
}

// 내 위치. 웹은 브라우저 위치 API, 토스는 앱인토스 SDK 위치 API (docs/MAP_PLAN.md §5).
// 위치는 부른 쪽 화면 상태에만 두고 저장하지 않는다.
export type PositionResult =
  | { ok: true; lat: number; lng: number; accuracy: number }
  | { ok: false; reason: 'unsupported' | 'denied' | 'failed' };

export async function getPosition(): Promise<PositionResult> {
  if (CHANNEL === 'toss') {
    try {
      const { Device, Accuracy, PermissionError } = await toss();
      // 버튼을 누른 뒤에만 여기 온다. 아직 동의 전이면 토스 권한 창으로 먼저 묻는다.
      let status = await Device.getLocation.getPermission();
      if (status === 'notDetermined') status = await Device.getLocation.openPermissionDialog();
      if (status !== 'allowed') return { ok: false, reason: 'denied' };
      try {
        const loc = await Device.getLocation({ accuracy: Accuracy.Balanced });
        return { ok: true, lat: loc.coords.latitude, lng: loc.coords.longitude, accuracy: loc.coords.accuracy };
      } catch (e) {
        const code = (e as { code?: string }).code ?? '';
        const denied = e instanceof PermissionError || ['PERMISSION_DENIED', 'OS_PERMISSION_DENIED', 'NOT_ALLOWED'].includes(code);
        return { ok: false, reason: denied ? 'denied' : 'failed' };
      }
    } catch {
      return { ok: false, reason: 'unsupported' };
    }
  }
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve({ ok: false, reason: 'unsupported' });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ ok: true, lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => resolve({ ok: false, reason: err.code === err.PERMISSION_DENIED ? 'denied' : 'failed' }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

// 지도는 이름+주소로 검색한다. 좌표는 근사값일 수 있어 주소가 없을 때만 쓴다.
export function googleMapsUrl(place: { name: { ko: string; ja?: string }; address?: string; geo: { lat: number; lng: number } }): string {
  const name = place.name.ja ?? place.name.ko;
  const q = place.address ? `${name} ${place.address}` : `${name} ${place.geo.lat},${place.geo.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
