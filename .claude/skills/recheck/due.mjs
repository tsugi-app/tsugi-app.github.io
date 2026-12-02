// 재확인 대상 카드와 카드별 파일·소식 상태를 한 번에 보여 준다. 읽기만 한다.
// 쓰기: node .claude/skills/recheck/due.mjs [--within <일>] [placeId ...]
//   (옵션 없음)  recheckBy가 지난 카드 — validate.mjs의 「재확인 필요」 경고와 같은 목록
//   --within 3   오늘부터 3일 안에 recheckBy가 오는 카드까지 포함 (0이면 오늘까지)
//   placeId      기한과 상관없이 그 카드만 본다
import { LABELS, isDate, readDir, todayTokyo } from '../../../scripts/lib.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--within');
const within = at >= 0 ? Number(args[at + 1]) : null;
const only = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
if (within !== null && (!Number.isInteger(within) || within < 0)) {
  console.error('--within 뒤에는 0 이상의 날 수');
  process.exit(1);
}

const today = todayTokyo();
const limit = within === null ? null : new Date(Date.parse(today) + within * 864e5).toISOString().slice(0, 10);
const isDue = (d) => isDate(d) && (d < today || (limit !== null && d <= limit));

const places = new Map(readDir('places').map((p) => [p.data.id, p.data]));
const takes = new Map(readDir('takes').map((t) => [t.data.placeId, t.data]));
const updates = readDir('updates');

const state = (u) => (u.start > today ? '예정' : u.end && u.end < today ? '종료' : '진행');

const due = readDir('checks')
  .map((c) => c.data)
  .filter((c) => (only.length ? only.includes(c.placeId) : isDue(c.recheckBy)))
  .sort((a, b) => (a.recheckBy ?? '').localeCompare(b.recheckBy ?? '') || a.placeId.localeCompare(b.placeId));

for (const c of due) {
  const p = places.get(c.placeId);
  const hood = LABELS.hood[p?.hood];
  const late = !c.recheckBy ? '기한 없음' : c.recheckBy < today ? '지남' : c.recheckBy === today ? '오늘' : '예정';
  console.log(`\n■ ${c.placeId} — ${p?.name?.ko ?? '?'} (${LABELS.city[hood?.city] ?? '?'} ${hood?.ko ?? '?'})`);
  console.log(`  recheckBy ${c.recheckBy ?? '-'} (${late}) · checkedAt ${c.checkedAt} · ${c.checkedBy}${takes.get(c.placeId)?.evergreen ? ' · evergreen' : ''}`);
  console.log(`  공식  ${p?.official ?? '없음'}`);
  const mine = updates.filter((u) => u.data.placeId === c.placeId).sort((a, b) => a.data.start.localeCompare(b.data.start));
  if (!mine.length) console.log('  소식  없음');
  for (const { file, data: u } of mine)
    console.log(`  소식  [${state(u)}] ${u.type} ${u.start}~${u.end ?? ''}  content/${file}`);
  for (const m of p?.media ?? []) console.log(`  관련 글  ${m.date} ${m.url}`);
  for (const s of c.uncertain ?? []) console.log(`  미확인  ${s}`);
}

console.log(`\n오늘(도쿄) ${today} · 대상 ${due.length}곳${limit ? ` (${limit}까지 포함)` : ''}`);
