// 후보 레이더 — 순수 함수만 둔다 (네트워크·GitHub 호출 없음). radar.test.mjs가 이걸 검사한다.

// 도시·동네 이름은 앱과 같은 파일(app/src/lib/labels.json)을 읽는다.
import { LABELS, todayTokyo } from './lib.mjs';

// 지역어: 하나라도 있어야 후보. 값은 content의 hood (labels.json의 키).
// 도시 이름(大阪·福岡…)은 넣지 않는다 — 본사·순회 매장 보도자료가 쏟아진다. 동네·시설 이름만.
// 앞에 있는 말이 먼저 잡힌다.
export const AREAS = [
  // 도쿄
  ['表参道', 'omotesando'],
  ['北青山', 'omotesando'],
  ['南青山', 'omotesando'],
  ['青山', 'omotesando'],
  ['原宿', 'harajuku'],
  ['神宮前', 'harajuku'],
  ['渋谷', 'shibuya'],
  ['宮下公園', 'shibuya'],
  ['MIYASHITA PARK', 'shibuya'],
  // 新宿는 본사·사무실 주소(西新宿)에 흔해서 역·시설·번화가 이름으로만
  ['新宿駅', 'shinjuku'],
  ['新宿三丁目', 'shinjuku'],
  ['新宿東口', 'shinjuku'],
  ['新宿南口', 'shinjuku'],
  ['ルミネ新宿', 'shinjuku'],
  ['ルミネエスト', 'shinjuku'],
  ['ニュウマン新宿', 'shinjuku'],
  ['NEWoMan新宿', 'shinjuku'],
  ['伊勢丹新宿', 'shinjuku'],
  ['新宿伊勢丹', 'shinjuku'],
  ['新宿高島屋', 'shinjuku'],
  ['新宿髙島屋', 'shinjuku'],
  ['新宿マルイ', 'shinjuku'],
  ['新宿ミロード', 'shinjuku'],
  ['新宿サザンテラス', 'shinjuku'],
  ['東急歌舞伎町タワー', 'shinjuku'],
  ['新宿ルミネ', 'shinjuku'],
  ['新宿地下ラーメン', 'shinjuku'],
  // 매장 이름 꼴(「京王百貨店 新宿店」「紀伊國屋書店新宿本店」)은 시설 이름 뒤에 둔다 (2026-12-02 일주일 검토 누락)
  ['新宿本店', 'shinjuku'],
  ['新宿店', 'shinjuku'],
  // 銀座는 전국 가게·상점가 이름(戸越銀座, 銀座コージーコーナー)에 흔해서 매장·시설 이름으로만
  ['GINZA SIX', 'ginza'],
  ['銀座三越', 'ginza'],
  ['松屋銀座', 'ginza'],
  ['東急プラザ銀座', 'ginza'],
  ['Ginza Sony Park', 'ginza'],
  ['銀座ロフト', 'ginza'],
  ['銀座並木通り', 'ginza'],
  ['銀座中央通り', 'ginza'],
  ['銀座駅', 'ginza'],
  ['銀座本店', 'ginza'],
  ['銀座店', 'ginza'],
  // 「銀座で開催」「銀座にオープン」 (銀座に志かわ는 전국 식빵 가게 — AREA_MASK)
  ['銀座で', 'ginza'],
  ['銀座に', 'ginza'],
  // 蔵前은 아사쿠사에서 걸어서 이어지는 동네라 함께 둔다 (浅草橋는 다른 역 — AREA_MASK)
  ['浅草', 'asakusa'],
  ['蔵前', 'asakusa'],
  ['東京ミズマチ', 'asakusa'],
  // 오사카
  ['梅田', 'umeda'],
  ['グランフロント大阪', 'umeda'],
  ['中崎町', 'nakazakicho'],
  ['心斎橋', 'shinsaibashi'],
  ['南船場', 'shinsaibashi'],
  ['堀江', 'shinsaibashi'],
  ['なんば', 'namba'],
  ['難波', 'namba'],
  // 교토 — 岡崎은 아이치현 岡崎市와 겹쳐서 시설 이름으로만
  ['河原町', 'kawaramachi'],
  ['祇園', 'gion'],
  ['岡崎公園', 'okazaki'],
  ['京都市京セラ美術館', 'okazaki'],
  ['ロームシアター京都', 'okazaki'],
  ['平安神宮', 'okazaki'],
  ['京都国立近代美術館', 'okazaki'],
  ['細見美術館', 'okazaki'],
  ['新京極', 'kawaramachi'],
  ['寺町京極', 'kawaramachi'],
  ['錦市場', 'kawaramachi'],
  ['京都高島屋', 'kawaramachi'],
  ['京都髙島屋', 'kawaramachi'],
  ['花見小路', 'gion'],
  // 嵐山은 사이타마현 嵐山町(란잔)과 겹친다 — AREA_MASK
  ['嵐山', 'arashiyama'],
  ['嵯峨野', 'arashiyama'],
  ['渡月橋', 'arashiyama'],
  // 京都駅은 다른 동네 소식의 오시는 길(「京都駅からバスで」)에도 나와서 교토의 맨 뒤에 둔다
  ['京都駅', 'kyotoeki'],
  ['ジェイアール京都伊勢丹', 'kyotoeki'],
  ['JR京都伊勢丹', 'kyotoeki'],
  ['京都ポルタ', 'kyotoeki'],
  ['京都タワー', 'kyotoeki'],
  ['イオンモールKYOTO', 'kyotoeki'],
  // 후쿠오카 — 博多는 상품명(博多ラーメン 등)에 흔해서 역·시설 이름으로만
  ['天神', 'tenjin'],
  // 이름에 天神이 없는 텐진 시설과 이어진 동네(大名·薬院). 大名는 흔한 말이라 福岡이 붙은 표기·시설 이름만
  ['福岡PARCO', 'tenjin'],
  ['福岡パルコ', 'tenjin'],
  ['ソラリアプラザ', 'tenjin'],
  ['ソラリアステージ', 'tenjin'],
  ['岩田屋本店', 'tenjin'],
  ['福岡三越', 'tenjin'],
  ['ONE FUKUOKA BLDG', 'tenjin'],
  ['ワンビル', 'tenjin'],
  ['福岡大名', 'tenjin'],
  ['大名ガーデンシティ', 'tenjin'],
  ['警固公園', 'tenjin'],
  ['薬院', 'tenjin'],
  ['博多駅', 'hakata'],
  ['JR博多シティ', 'hakata'],
  ['アミュプラザ博多', 'hakata'],
  ['KITTE博多', 'hakata'],
  ['キャナルシティ博多', 'hakata'],
  ['博多リバレイン', 'hakata'],
  ['中洲川端', 'hakata'],
  ['博多阪急', 'hakata'],
  ['博多マルイ', 'hakata'],
  ['博多デイトス', 'hakata'],
  ['マイング', 'hakata'],
  ['博多バスターミナル', 'hakata'],
  ['博多座', 'hakata'],
  ['櫛田神社', 'hakata'],
  ['川端通商店街', 'hakata'],
  // 삿포로 — 大通り는 흔한 말이라 삿포로가 붙은 표기만
  ['大通公園', 'odori'],
  ['札幌大通', 'odori'],
  ['さっぽろテレビ塔', 'odori'],
  ['札幌テレビ塔', 'odori'],
  ['札幌PARCO', 'odori'],
  ['札幌パルコ', 'odori'],
  ['札幌三越', 'odori'],
  ['丸井今井札幌', 'odori'],
  ['さっぽろ地下街', 'odori'],
  ['オーロラタウン', 'odori'],
  ['ポールタウン', 'odori'],
  ['狸小路', 'odori'],
  ['moyuk SAPPORO', 'odori'],
  ['二条市場', 'odori'],
  ['すすきの', 'susukino'],
  ['ススキノ', 'susukino'],
  ['SUSUKINO', 'susukino'],
  ['中島公園', 'susukino'],
];

// 지역어처럼 보이지만 다른 곳인 말. 지역어를 찾기 전에 지운다.
// 天神橋·天神祭는 오사카, 祇園山笠·博多祇園은 후쿠오카 축제다.
// 戸越銀座는 시나가와의 상점가, 銀座に志かわ는 전국에 있는 식빵 가게, 浅草橋는 아사쿠사와 다른 역, 嵐山町·嵐山渓谷은 사이타마현이다.
export const AREA_MASK = ['天神橋', '天神祭', '祇園山笠', '博多祇園', '戸越銀座', '銀座に志かわ', '浅草橋', '嵐山町', '嵐山渓谷'];

// 소식어: 하나라도 있어야 후보. 값은 updates의 type 추정치.
export const SIGNALS = [
  ['期間限定', 'limited'],
  ['日間限定', 'limited'], // 「3日間限定」
  ['日限定', 'limited'], // 「11月7日～13日限定」 (실제 피드: 표참도 매장 한정 행사)
  ['ポップアップ', 'limited'],
  ['POPUP', 'limited'], // POP UP / POP-UP / pop-up 은 normalize()가 POPUP으로 바꾼다
  ['限定ストア', 'limited'],
  ['グランドオープン', 'new'],
  ['新店舗', 'new'],
  ['オープン', 'new'],
  ['OPEN', 'new'], // 단어 단위로만 (normalize 참고)
  ['開業', 'new'],
  ['出店', 'new'],
  ['リニューアル', 'changed'],
];

// 걸러낼 말: 여행자가 갈 곳이 아닌 보도자료, 또는 "オープン"이 가게 개점이 아닌 경우.
export const EXCLUDE = [
  '求人', '採用', '決算', '株主', 'ウェビナー', 'オンラインセミナー', '資金調達', '人事異動',
  'クリニック', '歯科', '不動産', '賃貸', 'オフィス移転', 'コワーキング',
  'オンラインストア', 'オンラインショップ', 'ECサイト', '公式通販', 'アプリをリリース',
  'オープンキャンパス', 'オープンイノベーション', 'オープンソース', 'オープンハウス', 'オープンデータ',
  // 여행자가 들르지 않는 회원제·시술 공간 (2026-11-09 평일 피드 오탐: 南青山 필라테스 개점)
  'ピラティス', 'Pilates', 'PILATES', 'パーソナルジム', 'フィットネスジム', 'ヨガスタジオ', 'エステサロン', '脱毛サロン',
  // 매장이 아닌 광고 캠페인 (같은 날 오탐: 渋谷区 편의점 충전기 광고 jack)
  'リテールメディア',
  // 2026-12-01 W46~W49 피드 274건 검토: 학원·미용 시술·노래방·직장인 라운지·강좌·광고 매체·숙박 플랜·사이트 개설
  '外語学院', '英会話スクール', 'アイブロウ', '眉毛サロン', 'カラオケ', 'ワーカー', '開講', 'FCサミット',
  'ブランドムービー', '屋内メディア', 'デジタルサイネージ', 'リノベーション', '宿泊プラン', 'ステイプラン', 'STAY PACKAGE', 'Stay Package',
  'サイトオープン',
];

// 소식어처럼 보이지만 새 소식이 아닌 말. 소식어를 찾기 전에 지운다 (「オープン1周年記念」).
const SIGNAL_MASK = /(?:オープン|開業)\s*[0-9０-９]+\s*周年/g;

// 지역어가 키워드에만 있고 키워드에 그 도시 밖 지명이 있으면 다른 지역 소식이다.
// (2026-11-09 오탐: 淡路島의 テーマパーク 행사인데 발표사 키워드에 南青山)
const PLACE_NAMES = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川', '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山', '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄', '淡路島', '横浜', '名古屋', '札幌', '仙台', '神戸', '枚方'];
const HOME = { tokyo: ['東京'], osaka: ['大阪'], kyoto: ['京都'], fukuoka: ['福岡'], sapporo: ['北海道', '札幌'] };
const others = (city) => PLACE_NAMES.filter((n) => !(HOME[city] ?? []).includes(n)).join('|');
const elsewhere = (city) => new RegExp(`(${others(city)})`);
// 우리 동네에서 유명한 가게가 다른 지역에 내는 가게 (2026-12-01 검토: 「表参道で人気の…が横浜に」「渋谷で大行列の…が群馬県に初上陸」「【長野県初出店】」)
const expandsElsewhere = (city) =>
  new RegExp(`が(?:${others(city)})(?:県|府|市)?(?:エリア)?(?:に|へ|初)|(?:${others(city)})(?:県|府|市)?初(?:出店|上陸)`);

// 브랜드 팝업이 매주 쏟아지는 백화점. 기간 한정 소식은 빼고 새 매장·리뉴얼만 후보로 둔다.
// (2026-12-02 일주일 검토: 신주쿠 후보 21건 중 14건이 이세탄 신주쿠점 팝업)
const POPUP_HEAVY = ['伊勢丹新宿', '新宿伊勢丹'];

// 지역어가 매장 이름 꼴(…店)일 때, 그 가게가 다른 도시에 여는 행사 (「【大阪・あべのハルカス期間限定出店】…厨子屋 銀座本店」)
const awayEvent = (city, area) =>
  new RegExp(`(?:${others(city)})(?:(?!${area}).){0,16}(?:出店|オープン|OPEN|開催)`);

function normalize(text) {
  return text
    .replace(/pop[\s\-‐]?up/gi, 'POPUP')
    .replace(/(^|[^A-Za-z])open(?![A-Za-z])/gi, (_, p) => `${p}OPEN`)
    .replace(/(^|[^A-Za-z])OPEN(?=[A-Za-z])/g, (_, p) => `${p}open`); // OPENAI 같은 단어는 제외
}

export function decodeEntities(s) {
  const once = (t) =>
    t
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&amp;/g, '&');
  // PR TIMES 피드는 엔티티가 두 번 이스케이프되어 있다.
  return once(once(s));
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  if (!m) return '';
  const unwrap = (s) => s.trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1');
  return unwrap(decodeEntities(unwrap(m[1]))).trim();
}

// RSS 1.0(RDF) 문자열 → 항목 배열. 외부 XML 파서 없이 동작한다.
export function parseRdf(xml) {
  const items = [];
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const b = m[1];
    const link = tag(b, 'link');
    if (!link) continue;
    items.push({
      title: tag(b, 'title'),
      link,
      description: tag(b, 'description').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      corp: tag(b, 'dc:corp'),
      date: tag(b, 'dc:date') || tag(b, 'date'),
    });
  }
  return items;
}

// 보도자료 첫머리의 회사 소개(「本社：東京都渋谷区…」)를 지운다.
// 시부야에 본사를 둔 회사가 많아, 그대로 두면 지역어가 장소가 아닌 본사 주소에 걸린다 (실제 피드 200건 중 12건).
export function stripCompanyInfo(text) {
  return text
    .replace(/[（(][^（）()]*(?:本社|本店|本部|所在地|代表|所長|理事長)[^（）()]*[）)]/g, ' ')
    .replace(/(?:本社|本店|本部|所在地)\s*[:：]\s*[^、，,。／/]{0,40}/g, ' ');
}

// 뉴스 사이트맵(sitemap-news.xml) → 항목 배열. 제목과 발표사 지정 키워드만 있다.
export function parseNewsSitemap(xml) {
  const items = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const b = m[1];
    const link = tag(b, 'loc');
    if (!link) continue;
    items.push({
      title: tag(b, 'news:title'),
      link,
      description: '',
      keywords: tag(b, 'news:keywords'),
      corp: '',
      date: tag(b, 'news:publication_date'),
    });
  }
  return items;
}

// RSS 항목에 사이트맵 키워드를 붙이고, RSS에 없는 사이트맵 항목은 그대로 더한다.
export function mergeItems(rss, news) {
  const byLink = new Map(news.map((n) => [n.link, n]));
  const out = rss.map((r) => (byLink.has(r.link) ? { ...r, keywords: byLink.get(r.link).keywords } : r));
  const have = new Set(rss.map((r) => r.link));
  for (const n of news) if (!have.has(n.link)) out.push(n);
  return out;
}

const firstHit = (text, list) => list.find(([w]) => text.includes(w));

// 항목 하나를 판정한다. 후보면 { hood, type, area, signal }을, 아니면 null.
// keywords는 뉴스 사이트맵에서 온 발표사 지정 키워드 (RSS 본문 발췌가 짧아 장소가 빠질 때 보완).
export function classify(item) {
  const text = normalize(`${item.title} ${stripCompanyInfo(item.description ?? '')} ${item.keywords ?? ''}`);
  if (EXCLUDE.some((w) => text.includes(w))) return null;
  const area = firstHit(AREA_MASK.reduce((t, w) => t.replaceAll(w, ''), text), AREAS);
  const signal = firstHit(text.replace(SIGNAL_MASK, ''), SIGNALS);
  if (!area || !signal) return null;
  const city = LABELS.hood[area[1]].city;
  const body = normalize(`${item.title} ${stripCompanyInfo(item.description ?? '')}`);
  if (!body.includes(area[0]) && elsewhere(city).test(item.keywords ?? '')) return null;
  if (expandsElsewhere(city).test(item.title)) return null;
  if (POPUP_HEAVY.includes(area[0]) && signal[1] === 'limited') return null;
  if (area[0].endsWith('店') && awayEvent(city, area[0]).test(normalize(item.title))) return null;
  return { hood: area[1], type: signal[1], area: area[0], signal: signal[0] };
}

export function pickCandidates(items, knownLinks = new Set()) {
  const seen = new Set();
  const out = [];
  for (const it of items) {
    if (knownLinks.has(it.link) || seen.has(it.link)) continue;
    const c = classify(it);
    if (!c) continue;
    seen.add(it.link);
    out.push({ ...it, ...c });
  }
  return out;
}

// Asia/Tokyo 기준 ISO 주차 ("2026-W45").
export function isoWeekTokyo(now = new Date()) {
  const ymd = todayTokyo(now);
  const d = new Date(`${ymd}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // 월=0
  d.setUTCDate(d.getUTCDate() - day + 3); // 그 주 목요일
  const dayOfYear = (d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000 + 1;
  const week = Math.ceil(dayOfYear / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const TYPE_KO = { new: '새로 오픈', limited: '기간 한정', changed: '최근 변화' };

export function formatComment(cands, now = new Date()) {
  const stamp = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
  const lines = [`### ${stamp} (JST) 수집 — ${cands.length}건`, ''];
  for (const c of cands) {
    const title = c.title.replace(/[\[\]]/g, '');
    lines.push(`- [ ] **${title}**`);
    lines.push(`  ${LABELS.city[LABELS.hood[c.hood].city]} ${LABELS.hood[c.hood].ko} · ${TYPE_KO[c.type]}(추정: "${c.signal}") · ${c.corp || '발표사 미상'} · ${c.date.slice(0, 10)} · [보도자료](${c.link})`);
  }
  lines.push('', '<sub>자동 수집 · PR TIMES RSS·뉴스 사이트맵 · 지역어+소식어 키워드 일치. 카드로 만들 항목에 체크하고 Claude에게 "체크한 후보로 카드 초안" 요청.</sub>');
  return lines.join('\n');
}

// 지난 실행 뒤로 읽지 못한 구간. 뉴스 사이트맵은 최신 약 2,000건만 담아서(평일 16~24시간치),
// 지난 성공 실행이 사이트맵에서 가장 오래된 글보다 앞서면 그 사이에 나온 글은 이번에도 읽지 못한 것이다.
// 예약 실행이 몇 분 늦는 것은 흔하므로 GAP_MIN_MINUTES보다 짧은 틈은 알리지 않는다.
export const GAP_MIN_MINUTES = 30;

export function coverageGap(lastRunAt, news) {
  const last = Date.parse(lastRunAt ?? '');
  const times = news.map((n) => Date.parse(n.date)).filter(Number.isFinite);
  if (!Number.isFinite(last) || times.length === 0) return null;
  const oldest = Math.min(...times);
  if (oldest - last <= GAP_MIN_MINUTES * 60_000) return null;
  return { from: new Date(last).toISOString(), to: new Date(oldest).toISOString() };
}

export function formatGap(gap) {
  const fmt = (iso) =>
    new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
  return `> ⚠️ **수집 공백** ${fmt(gap.from)} ~ ${fmt(gap.to)} (JST) — 레이더 실행이 늦어 이 사이 보도자료는 읽지 못했습니다. 필요하면 PR TIMES에서 직접 확인하세요.`;
}

export const ISSUE_BODY = [
  '이번 주 PR TIMES 보도자료(RSS·뉴스 사이트맵) 중 츠기가 다루는 동네(`app/src/lib/labels.json`)의 새로 오픈·기간 한정·리뉴얼 소식을 10분마다 자동으로 모읍니다. 새 후보는 이 본문 아래에 추가됩니다(댓글은 알림 메일이 가서 쓰지 않습니다).',
  '',
  '**쓰는 법**',
  '1. 아래 후보 중 카드로 만들 만한 곳에 체크합니다. 여행자가 가 볼 이유가 없는 곳은 무시합니다.',
  '2. Claude에게 "이번 주 레이더에서 체크한 후보로 카드 초안 만들어줘"라고 요청합니다.',
  '3. 날짜·예약 조건은 공식 페이지에서 다시 확인한 뒤 PR을 병합합니다.',
  '',
  'GitHub 예약 실행이 늦어 읽지 못한 시간대가 생기면 「수집 공백」으로 표시합니다.',
  '',
  '키워드 판정이라 엉뚱한 항목도 섞입니다. 자주 섞이는 단어는 `scripts/radar-lib.mjs`의 `EXCLUDE`에 추가합니다.',
].join('\n');
