// content/ 네 폴더를 app/public/content.json 하나로 합치고 이미지를 복사한다.
// 클라이언트는 이 파일만 읽는다. 리사이즈는 이미지가 실제로 들어올 때(D3) 붙인다.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_PUBLIC, CONTENT, ROOT, readDir } from './lib.mjs';

const strip = ({ _note, ...rest }) => rest; // _note는 편집자 메모, 번들에서 제외

// builtAt은 content/를 마지막으로 고친 커밋 시각이다. 빌드할 때마다 바뀌면 매일 재빌드 때 content.json이 달라져
// 다시 온 사람이 같은 내용을 또 내려받는다. 토스 번들은 이 값이 더 큰 쪽을 최신본으로 본다(app/src/lib/content.ts).
// git 기록이 없거나(압축 파일로 받은 경우) 커밋하지 않은 콘텐츠가 있으면 지금 시각을 쓴다.
function contentBuiltAt() {
  try {
    const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (git('status', '--porcelain', '--', 'content', 'scripts/build-content.mjs')) return new Date().toISOString();
    const at = git('log', '-1', '--format=%cI', '--', 'content', 'scripts/build-content.mjs');
    if (at) return new Date(at).toISOString();
  } catch {
    // git 없음
  }
  return new Date().toISOString();
}

const content = {
  builtAt: contentBuiltAt(),
  places: readDir('places').map((x) => strip(x.data)),
  updates: readDir('updates').map((x) => strip(x.data)),
  takes: readDir('takes').map((x) => strip(x.data)),
  // checks/는 편집용 내부 기록이라 공개 파일에 싣지 않는다. 빈 배열은 옛 .ait(c.checks.find 호출) 호환용.
  checks: [],
};

mkdirSync(APP_PUBLIC, { recursive: true });
writeFileSync(join(APP_PUBLIC, 'content.json'), JSON.stringify(content));

const imgSrc = join(CONTENT, 'images');
const imgDst = join(APP_PUBLIC, 'images');
mkdirSync(imgDst, { recursive: true });
if (existsSync(imgSrc)) {
  for (const f of readdirSync(imgSrc)) {
    if (!f.startsWith('.')) copyFileSync(join(imgSrc, f), join(imgDst, f));
  }
}

console.log(`content.json 생성: 장소 ${content.places.length}, 소식 ${content.updates.length}`);
