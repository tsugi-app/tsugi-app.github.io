import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const CONTENT = join(ROOT, 'content');
export const APP_PUBLIC = join(ROOT, 'app', 'public');

// 도시·동네 목록은 앱과 같은 파일(app/src/lib/labels.json)을 읽는다.
export const LABELS = JSON.parse(readFileSync(join(ROOT, 'app', 'src', 'lib', 'labels.json'), 'utf8'));
export const CITIES = Object.keys(LABELS.city);
export const HOODS = Object.keys(LABELS.hood);
export const TAGS = ['cafe', 'design', 'goods', 'walk', 'food'];
export const UPDATE_TYPES = ['new', 'limited', 'changed'];

export function readDir(kind) {
  const dir = join(CONTENT, kind);
  if (!existsSync(dir)) return []; // 비어 있는 폴더는 git에 남지 않는다
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const file = `${kind}/${f}`;
      try {
        return { file, data: JSON.parse(readFileSync(join(dir, f), 'utf8')) };
      } catch (e) {
        throw new Error(`${file}: JSON 파싱 실패 — ${e.message}`);
      }
    });
}

// Asia/Tokyo 기준 YYYY-MM-DD.
export function todayTokyo(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// ── 소식 기간 (app/src/lib/dates.ts와 같은 규칙. 바꾸면 같이 고친다) ──
export const FRESH_DAYS = 60;
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const effectiveEnd = (u) => u.end ?? addDays(u.start, FRESH_DAYS);
/** 소식 날짜 표기 M.D (formatDate와 같다). */
export const formatMd = (d) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
/** "12.5 ~ 1.17". 끝이 없으면 새로 오픈은 "12.5 오픈"(시작 전이면 "오픈 예정"), 그 밖에는 "12.5부터" — 앱 카드의 conditionText와 같은 말. */
export function periodText(u, today) {
  if (u.end) return `${formatMd(u.start)} ~ ${formatMd(u.end)}`;
  if (u.type === 'new') return `${formatMd(u.start)} 오픈${u.start > today ? ' 예정' : ''}`;
  return `${formatMd(u.start)}부터`;
}

/** 'YYYY-MM' → 그 달의 첫날·마지막 날. */
export function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}` };
}

/** 오늘이 든 달부터 n개 달. */
export function monthsFrom(today, n) {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7));
}

/** 기간(from~to)에 걸치고 오늘 아직 끝나지 않은 소식. 먼저 끝나는 순. */
export function updatesInRange(updates, from, to, today) {
  return updates
    .filter((u) => u.start <= to && effectiveEnd(u) >= from && effectiveEnd(u) >= today)
    .sort((a, b) => effectiveEnd(a).localeCompare(effectiveEnd(b)) || a.start.localeCompare(b.start));
}

// GitHub REST 호출 (레이더·감시가 같이 쓴다). 워크플로가 GITHUB_TOKEN·GITHUB_REPOSITORY를 넣어 준다.
export const GITHUB_REPO = process.env.GITHUB_REPOSITORY;
export const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

export async function gh(path, init = {}) {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path} → ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}
