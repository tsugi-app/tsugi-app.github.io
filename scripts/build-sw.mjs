// 오프라인 캐시용 서비스 워커(dist/sw.js)를 만든다. vite build 뒤에 돈다. 웹 채널만.
// scripts/sw.js의 두 목록(CORE·ASSETS)을 이번 빌드의 파일 이름으로 채운다.
// 앱 JS·CSS가 바뀌면 이 파일도 바뀌어 브라우저가 새 워커를 설치하고, 안 바뀌면(매일 재빌드) 그대로다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

if (process.env.VITE_CHANNEL === 'toss') {
  console.log('서비스 워커: toss 채널이라 건너뜀');
  process.exit(0);
}

const DIST = join(ROOT, 'app', 'dist');
if (!existsSync(join(DIST, 'index.html'))) throw new Error('app/dist가 없다 — vite build 뒤에 실행한다');

// 첫 화면이 바로 쓰는 JS·CSS (지도 묶음은 지도 탭에 들어갈 때 받고, 그때 캐시된다).
const entry = [...new Set([...readFileSync(join(DIST, 'index.html'), 'utf8').matchAll(/"(\/assets\/[^"]+)"/g)].map((m) => m[1]))];
if (entry.length === 0) throw new Error('app/dist/index.html에서 /assets/ 파일을 찾지 못했다');
const core = ['/', '/content.json', '/icon.svg', '/manifest.webmanifest', ...entry];
const assets = readdirSync(join(DIST, 'assets')).sort().map((f) => `/assets/${f}`);

let sw = readFileSync(join(ROOT, 'scripts', 'sw.js'), 'utf8');
for (const [mark, list] of [['/*CORE*/ []', core], ['/*ASSETS*/ []', assets]]) {
  if (!sw.includes(mark)) throw new Error(`scripts/sw.js에 ${mark} 자리가 없다`);
  sw = sw.replace(mark, JSON.stringify(list));
}
writeFileSync(join(DIST, 'sw.js'), sw);
console.log(`서비스 워커 생성: 설치 때 받는 파일 ${core.length}개, assets ${assets.length}개`);
