// 공유 미리보기용 정적 페이지를 만든다. vite build 뒤에 돈다.
//   /p/<placeId>/   장소 하나   → /#/p/<placeId>
//   /c/<도시|동네|취향>/  주제 하나   → /#/?city=…, /#/?hood=… 또는 /#/?tag=…
//   /k/?keep=…      저장 목록 링크 → /#/saved?keep=…
// 해시 주소는 카톡·X 미리보기 수집기가 읽지 못해서, 실제 경로에 OG 태그만 담은 페이지를 두고
// 사람이 열면 바로 앱 해시 경로로 넘긴다. 링크의 ?c=캠페인 은 그대로 넘긴다.
//
// 검색으로 들어오는 월별 랜딩도 여기서 만든다. 이쪽은 넘기지 않고 내용을 담는다(넘기면 검색에 잡히지 않는다).
//   /m/<YYYY-MM>/<도시|동네>/   그 달에 걸치는 소식 목록. 이번 달부터 LANDING_MONTHS개 달.
//   /sitemap.xml                첫 화면과 월별 랜딩 주소
// 화면 모양은 앱이 빌드한 CSS를 그대로 걸어 앱과 같은 클래스로 그린다(따로 스타일을 두지 않는다).
// 앱인토스 번들(VITE_CHANNEL=toss)에는 필요 없어서 만들지 않는다.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_PUBLIC, LABELS as labels, monthRange, monthsFrom, periodText, ROOT, todayTokyo, updatesInRange } from './lib.mjs';

if (process.env.VITE_CHANNEL === 'toss') {
  console.log('공유 페이지: toss 채널이라 건너뜀');
  process.exit(0);
}

const BASE = 'https://tsugi-app.github.io'; // app/src/lib/channel.ts의 WEB_BASE_URL과 같아야 한다
const SITE = '츠기';
const TAGLINE = '다음 일본 여행에 넣을 한 곳';
const DIST = join(ROOT, 'app', 'dist');
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

if (!existsSync(DIST)) throw new Error('app/dist가 없다 — vite build 뒤에 실행한다');

// 기본 미리보기 이미지는 앱 아이콘(정사각). vite가 app/public/icon-1024.png를 dist로 복사한다.
const DEFAULT_IMG = 'icon-1024.png';
const HAS_DEFAULT = existsSync(join(DIST, DEFAULT_IMG));

const content = JSON.parse(readFileSync(join(APP_PUBLIC, 'content.json'), 'utf8'));

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function page({ path, title, description, image, hash, noindex = false }) {
  const url = `${BASE}${path}`;
  // 장소 이미지가 없으면 앱 아이콘(app/public/icon-1024.png)을 쓴다. 그것도 없으면 이미지 없이 만든다.
  // 카카오톡·X·페이스북은 og:image로 SVG를 보여 주지 않으므로 SVG 이미지도 기본 이미지로 대신한다.
  const raster = image && !/\.svg$/i.test(image.file) ? image : undefined;
  const img = raster ? `${BASE}/images/${raster.file}` : HAS_DEFAULT ? `${BASE}/${DEFAULT_IMG}` : undefined;
  // hash에 이미 ?가 있으면 &로 이어 붙인다.
  const sep = hash.includes('?') ? '&' : '?';
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
${noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${esc(url)}" />`}
<link rel="icon" href="/icon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="${SITE}" />
<meta property="og:locale" content="ko_KR" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
${img ? `<meta property="og:image" content="${esc(img)}" />\n` : ''}<meta name="twitter:card" content="${raster ? 'summary_large_image' : 'summary'}" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<script>
  (function () {
    var q = location.search.slice(1);
    location.replace('/#${hash}' + (q ? '${sep}' + q : ''));
  })();
</script>
</head>
<body>
<h1>${esc(title)}</h1>
<p>${esc(description)}</p>
<p><a href="/#${esc(hash)}">츠기에서 보기</a></p>
</body>
</html>
`;
}

function write(path, html) {
  const dir = join(DIST, ...path.split('/').filter(Boolean));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}

let n = 0;

for (const p of content.places) {
  if (!SAFE_ID.test(p.id)) continue;
  const take = content.takes.find((t) => t.placeId === p.id);
  const hood = labels.hood[p.hood]?.ko ?? '';
  write(`/p/${p.id}/`, page({
    path: `/p/${p.id}/`,
    title: `${p.name.ko} · ${hood} — ${SITE}`,
    description: take?.why ?? `${hood}에서 ${TAGLINE}`,
    image: p.image,
    hash: `/p/${p.id}`,
  }));
  n++;
}

const topics = [
  // 도시·동네는 장소가 있는 곳만 만든다 (빈 주제 페이지를 공유하지 않게).
  ...Object.entries(labels.city)
    .map(([k, label]) => ({ k, label, param: 'city', match: (p) => labels.hood[p.hood]?.city === k, phrase: `${label}에서` }))
    .filter((t) => content.places.some(t.match)),
  ...Object.entries(labels.hood)
    .map(([k, { ko }]) => ({ k, label: ko, param: 'hood', match: (p) => p.hood === k, phrase: `${ko}에서` }))
    .filter((t) => content.places.some(t.match)),
  ...Object.entries(labels.tag).map(([k, label]) => ({ k, label, param: 'tag', match: (p) => p.tags.includes(k), phrase: `${label} 취향으로` })),
];

for (const t of topics) {
  const places = content.places.filter(t.match);
  const names = places.slice(0, 4).map((p) => p.name.ko).join(', ');
  write(`/c/${t.k}/`, page({
    path: `/c/${t.k}/`,
    title: `${t.phrase} 끼울 한 곳 — ${SITE}`,
    description: places.length ? `${places.length}곳 중에서 고르기: ${names}${places.length > 4 ? ' 외' : ''}` : `${t.phrase} ${TAGLINE}`,
    image: places.find((p) => p.image)?.image,
    hash: `/?${t.param}=${t.k}`,
  }));
  n++;
}

// 저장 목록 링크. 주소의 ?keep=…을 그대로 #/saved로 넘긴다. 사람마다 다른 목록이라 검색에는 싣지 않는다.
write('/k/', page({
  path: '/k/',
  title: `같이 볼 곳 — ${SITE}`,
  description: '일본 여행에 끼울 곳을 링크로 받았어요. 열어서 내 저장에 더해 보세요.',
  hash: '/saved',
  noindex: true,
}));

console.log(`공유 페이지 ${n + 1}개 생성 (장소 ${n - topics.length}, 주제 ${topics.length}, 저장 목록 1)`);

// ── 월별 랜딩 ──────────────────────────────────────────────
const LANDING_MONTHS = 3;
const HOOD_MIN = 3; // 동네 페이지는 소식이 이만큼 있을 때만 (얇은 페이지를 만들지 않는다)
const TYPE_LABEL = { new: '새로 오픈', limited: '기간 한정', changed: '최근 변화' }; // app/src/lib/types.ts와 같게
const today = todayTokyo();
const placeById = new Map(content.places.map((p) => [p.id, p]));
const takeById = new Map(content.takes.map((t) => [t.placeId, t]));
// 앱 화면과 같은 CSS(tokens + global)를 건다. vite가 이름에 해시를 붙이므로 내용으로 찾는다.
const ASSETS = join(DIST, 'assets');
const cssFile = existsSync(ASSETS)
  ? readdirSync(ASSETS).find((f) => f.endsWith('.css') && readFileSync(join(ASSETS, f), 'utf8').includes('.place-item'))
  : undefined;
if (!cssFile) throw new Error('app/dist/assets에서 앱 CSS를 찾지 못했다 — 월별 랜딩을 만들 수 없다');

const monthLabel = (ym) => `${Number(ym.slice(0, 4))}년 ${Number(ym.slice(5))}월`;
const areas = [
  ...Object.entries(labels.city).map(([k, label]) => ({ k, label, param: 'city', min: 1, match: (p) => labels.hood[p.hood]?.city === k })),
  ...Object.entries(labels.hood).map(([k, { ko, city }]) => ({ k, label: ko, param: 'hood', min: HOOD_MIN, city, match: (p) => p.hood === k })),
];

// 만들 페이지를 먼저 다 모은다 (서로 링크를 걸어야 해서).
const landings = [];
for (const ym of monthsFrom(today, LANDING_MONTHS)) {
  const { from, to } = monthRange(ym);
  const inMonth = updatesInRange(content.updates, from, to, today).filter((u) => placeById.has(u.placeId));
  for (const a of areas) {
    // 한 곳에 소식이 여럿이면 먼저 끝나는 것 하나만 싣는다 (목록은 장소 단위).
    const seen = new Set();
    const items = inMonth.filter((u) => a.match(placeById.get(u.placeId)) && !seen.has(u.placeId) && seen.add(u.placeId));
    if (items.length >= a.min) landings.push({ ym, area: a, items, from: from < today ? today : from, to, path: `/m/${ym}/${a.k}/` });
  }
}

function landingItem(u) {
  const p = placeById.get(u.placeId);
  const take = takeById.get(p.id);
  const vars = `--type-fg:var(--color-type-${u.type}-fg);--type-bg:var(--color-type-${u.type}-bg)`;
  const thumb = p.image
    ? `<div class="thumb thumb--list" style="${vars}"><img src="/images/${esc(p.image.file)}" alt="" loading="lazy" /></div>`
    : `<div class="thumb thumb--list is-placeholder" style="${vars}"><span class="thumb-label">${esc(labels.tag[p.tags[0]] ?? labels.hood[p.hood]?.ko ?? '')}</span></div>`;
  return `<li><article class="place-item">
<a class="place-item-link" href="/p/${esc(p.id)}/" aria-label="${esc(p.name.ko)} 자세히 보기"></a>
${thumb}
<div class="place-item-body">
<div class="place-item-meta-top"><span class="badge" style="${vars}">${TYPE_LABEL[u.type]}</span><span>${esc(labels.hood[p.hood]?.ko ?? '')}</span></div>
<h3 class="place-name">${esc(p.name.ko)}</h3>
${p.name.ja ? `<p class="place-name-ja ja">${esc(p.name.ja)}</p>` : ''}
${take?.why ? `<p class="place-why">${esc(take.why)}</p>` : ''}
<div class="place-item-foot"><span class="meta">${esc(periodText(u, today))}</span></div>
</div>
</article></li>`;
}

function landing(l) {
  const { ym, area, items } = l;
  const url = `${BASE}${l.path}`;
  const when = monthLabel(ym);
  const title = `${when} ${area.label} 기간 한정·새 소식 ${items.length}곳 — ${SITE}`;
  const names = [...new Set(items.map((u) => placeById.get(u.placeId).name.ko))];
  const description = `${when}에 ${area.label}에서 갈 수 있는 곳: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ' 외' : ''}`;
  const appHash = `/?${area.param}=${area.k}&from=${l.from}&to=${l.to}&c=m-${ym}`;
  const otherMonths = landings.filter((x) => x.area.k === area.k && x.ym !== ym);
  // 도시 페이지에서는 다른 도시와 이 도시의 동네로, 동네 페이지에서는 그 도시와 같은 도시의 다른 동네로 잇는다.
  const city = area.param === 'city' ? area.k : area.city;
  const otherAreas = landings.filter(
    (x) => x.ym === ym && x.area.k !== area.k && (x.area.param === 'city' || x.area.city === city),
  );
  const links = (list, text) => list.map((x) => `<a class="link" href="${x.path}">${esc(text(x))}</a>`).join(' · ');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(url)}" />
<link rel="icon" href="/icon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="alternate" type="application/atom+xml" title="${SITE} 새 소식" href="/feed.xml" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="${SITE}" />
<meta property="og:locale" content="ko_KR" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
${HAS_DEFAULT ? `<meta property="og:image" content="${BASE}/${DEFAULT_IMG}" />\n` : ''}<meta name="twitter:card" content="summary" />
<script>
  // 앱의 화면 테마 설정(tsugi:theme)과 기기 설정을 그대로 따른다 (lib/channel.ts applyColorMode와 같은 규칙).
  (function () {
    var pref = null;
    try { pref = localStorage.getItem('tsugi:theme'); } catch (e) {}
    if (pref === 'dark' || (pref !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.dataset.theme = 'dark';
  })();
</script>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
<link rel="stylesheet" href="/assets/${cssFile}" />
</head>
<body>
<div class="app has-action-bar">
<header class="app-bar">
<a class="wordmark" href="/"><img class="wordmark-icon" src="/icon.svg" alt="" width="28" height="28" /><b>${SITE}</b><span>${TAGLINE}</span></a>
</header>
<main>
<header class="detail-head">
<h1 class="detail-name">${esc(`${when} ${area.label}, 일정에 끼울 한 곳`)}</h1>
<p class="detail-sub">${esc(`${when}에 ${area.label}에서 갈 수 있는 기간 한정·새로 오픈 소식이에요. 끝난 소식은 매일 빠져요.`)}</p>
</header>
<h2 class="list-header">먼저 끝나는 순<small>${items.length}곳</small></h2>
<ul class="place-list">
${items.map(landingItem).join('\n')}
</ul>
<div class="divider-band"></div>
<section class="prose">
${otherMonths.length ? `<p>다른 달 · ${links(otherMonths, (x) => monthLabel(x.ym))}</p>` : ''}
${otherAreas.length ? `<p>다른 곳 · ${links(otherAreas, (x) => x.area.label)}</p>` : ''}
<p class="prose-meta">${today.replaceAll('-', '.')} 기준</p>
</section>
</main>
<div class="action-bar"><div class="action-bar-inner">
<a class="btn btn--lg btn--brand-solid btn--grow" href="/#${esc(appHash)}">내 여행 날짜로 골라 보기</a>
</div></div>
</div>
</body>
</html>
`;
}

for (const l of landings) write(l.path, landing(l));

// 검색 엔진에 알릴 주소. 넘기기만 하는 /p/·/c/·/k/ 페이지는 싣지 않는다.
const urls = ['/', ...landings.map((l) => l.path)];
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${BASE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`,
);
console.log(`월별 랜딩 ${landings.length}개 생성 (${monthsFrom(today, LANDING_MONTHS).join(', ')}), sitemap.xml ${urls.length}개 주소`);
