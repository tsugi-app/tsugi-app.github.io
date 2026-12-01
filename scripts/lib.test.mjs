import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthRange, monthsFrom, periodText, updatesInRange } from './lib.mjs';

const u = (id, start, end) => ({ id, start, ...(end ? { end } : {}) });

test('달의 첫날·마지막 날 (윤년·연말 포함)', () => {
  assert.deepEqual(monthRange('2026-12'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(monthRange('2028-02'), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(monthsFrom('2026-12-02', 3), ['2026-12', '2027-01', '2027-02']);
});

test('그 달에 걸치는 소식만, 먼저 끝나는 순', () => {
  const list = [u('next', '2027-01-05', '2027-01-20'), u('long', '2026-11-20', '2027-01-17'), u('short', '2026-12-01', '2026-12-14')];
  assert.deepEqual(updatesInRange(list, '2026-12-01', '2026-12-31', '2026-12-02').map((x) => x.id), ['short', 'long']);
  assert.deepEqual(updatesInRange(list, '2027-01-01', '2027-01-31', '2026-12-02').map((x) => x.id), ['long', 'next']);
});

test('오늘 이미 끝난 소식은 이번 달 목록에서 빠진다', () => {
  const list = [u('done', '2026-11-20', '2026-12-10'), u('live', '2026-12-01', '2026-12-25')];
  assert.deepEqual(updatesInRange(list, '2026-12-01', '2026-12-31', '2026-12-11').map((x) => x.id), ['live']);
});

test('끝나는 날이 없는 소식은 시작 후 60일까지', () => {
  const list = [u('open', '2026-10-10')]; // 60일째 = 2026-12-09
  assert.equal(updatesInRange(list, '2026-12-01', '2026-12-31', '2026-12-09').length, 1);
  assert.equal(updatesInRange(list, '2026-12-01', '2026-12-31', '2026-12-10').length, 0);
  assert.equal(updatesInRange(list, '2027-01-01', '2027-01-31', '2026-12-02').length, 0);
});

test('기간 표기', () => {
  assert.equal(periodText(u('a', '2026-12-05', '2027-01-17'), '2026-12-02'), '12.5 ~ 1.17');
  assert.equal(periodText({ ...u('a', '2026-12-05'), type: 'changed' }, '2026-12-02'), '12.5부터');
  assert.equal(periodText({ ...u('a', '2026-12-05'), type: 'new' }, '2026-12-02'), '12.5 오픈 예정');
  assert.equal(periodText({ ...u('a', '2026-12-01'), type: 'new' }, '2026-12-02'), '12.1 오픈');
});
