// 새 소식 피드(Atom)를 만든다. vite build 뒤에 돈다. 알림·뉴스레터가 없어서 구독은 이것뿐이다.
//   /feed.xml          전체
//   /feed/<도시>.xml    도시별 (소식이 있는 도시만)
// 끝나지 않은 소식만 싣고, 항목 날짜는 소식 파일이 리포에 처음 들어온 날(git 기록)이다.
// 기록을 다 받지 않은 체크아웃(CI의 얕은 클론)에서는 시작일(아직 시작 전이면 오늘)로 대신한다 —
// 배포 워크플로(deploy-pages.yml)는 fetch-depth: 0으로 기록을 다 받는다.
// 확인일 같은 checks/ 내용은 싣지 않는다. 앱인토스 번들에는 필요 없어서 만들지 않는다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { effectiveEnd, LABELS as labels, periodText, readDir, ROOT, todayTokyo } from './lib.mjs';

if (process.env.VITE_CHANNEL === 'toss') {
  console.log('피드: toss 채널이라 건너뜀');
  process.exit(0);
}

const BASE = 'https://tsugi-app.github.io'; // scripts/build-share.mjs의 BASE와 같아야 한다
const SITE = '츠기';
const DIST = join(ROOT, 'app', 'dist');
const MAX = 60;
const TYPE_LABEL = { new: '새로 오픈', limited: '기간 한정', changed: '최근 변화' }; // app/src/lib/types.ts와 같게

if (!existsSync(DIST)) throw new Error('app/dist가 없다 — vite build 뒤에 실행한다');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

// 소식 파일 → 처음 커밋된 시각. 기록이 얕으면 모든 파일이 마지막 커밋에 생긴 것처럼 보이므로 쓰지 않는다.
function addedDates() {
  const map = new Map();
  try {
    if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') return map;
    let date = '';
    // 새 커밋부터 나오므로 같은 파일은 뒤에 나온(더 오래된) 값이 남는다.
    for (const line of git('log', '--diff-filter=A', '--name-only', '--format=@%aI', '--', 'content/updates').split('\n')) {
      if (line.startsWith('@')) date = line.slice(1);
      else if (line.trim()) map.set(line.trim().replace(/^content\//, ''), date);
    }
  } catch {
    // git이 없거나 리포가 아니면 시작일로 대신한다
  }
  return map;
}

const today = todayTokyo();
const added = addedDates();
const places = new Map(readDir('places').map(({ data }) => [data.id, data]));
const takes = new Map(readDir('takes').map(({ data }) => [data.placeId, data]));

const entries = readDir('updates')
  .filter(({ data: u }) => places.has(u.placeId) && effectiveEnd(u) >= today)
  .map(({ file, data: u }) => {
    const start = u.start <= today ? u.start : today;
    return { u, place: places.get(u.placeId), published: added.get(file) ?? `${start}T00:00:00+09:00` };
  })
  .sort((a, b) => Date.parse(b.published) - Date.parse(a.published) || a.u.id.localeCompare(b.u.id));

function feed({ path, title, items }) {
  // 피드의 갱신 시각은 가장 새 항목의 날짜 (빌드할 때마다 바뀌지 않게).
  const updated = items[0]?.published ?? `${today}T00:00:00+09:00`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ko">
<title>${esc(title)}</title>
<subtitle>이미 짠 일본 여행 일정에 끼울 한 곳</subtitle>
<id>${BASE}${path}</id>
<link rel="self" type="application/atom+xml" href="${BASE}${path}" />
<link rel="alternate" type="text/html" href="${BASE}/" />
<updated>${new Date(updated).toISOString()}</updated>
<author><name>${SITE}</name></author>
${items
  .slice(0, MAX)
  .map(({ u, place, published }) => {
    const hood = labels.hood[place.hood]?.ko ?? '';
    const why = takes.get(place.id)?.why;
    const when = new Date(published).toISOString();
    return `<entry>
<id>tag:tsugi-app.github.io,2026:update/${esc(u.id)}</id>
<title>${esc(`[${TYPE_LABEL[u.type]}] ${place.name.ko} · ${hood} (${periodText(u, today)})`)}</title>
<link rel="alternate" type="text/html" href="${BASE}/p/${esc(place.id)}/" />
<published>${when}</published>
<updated>${when}</updated>
<category term="${esc(hood)}" />
<summary>${esc([why, u.note].filter(Boolean).join(' — '))}</summary>
</entry>`;
  })
  .join('\n')}
</feed>
`;
}

writeFileSync(join(DIST, 'feed.xml'), feed({ path: '/feed.xml', title: `${SITE} — 새 소식`, items: entries }));
mkdirSync(join(DIST, 'feed'), { recursive: true });
let n = 1;
for (const [k, label] of Object.entries(labels.city)) {
  const items = entries.filter((e) => labels.hood[e.place.hood]?.city === k);
  if (!items.length) continue;
  writeFileSync(join(DIST, 'feed', `${k}.xml`), feed({ path: `/feed/${k}.xml`, title: `${SITE} — ${label} 새 소식`, items }));
  n++;
}
console.log(`피드 ${n}개 생성 (소식 ${entries.length}건, 날짜 출처: ${added.size ? 'git 기록' : '시작일'})`);
