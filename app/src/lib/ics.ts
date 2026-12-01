import { addDays } from './dates';

// 캘린더에 넣을 하루 종일 일정 하나를 .ics(iCalendar) 글로 만든다. 라이브러리 없이 둔다.
// 서버도 알림도 없어서, 끝나는 날을 사용자의 캘린더에 남기는 것으로 대신한다. 웹 채널만 쓴다(lib/channel.ts SUPPORTS_CALENDAR).

export interface CalendarEvent {
  /** 같은 일정을 다시 넣으면 캘린더가 덮어쓰도록 고정된 값. */
  uid: string;
  /** YYYY-MM-DD. 하루 종일 일정이라 시간대가 붙지 않는다. */
  date: string;
  title: string;
  location?: string;
  description?: string;
  url?: string;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const ymd = (d: string) => d.replace(/-/g, '');

// 한 줄은 75바이트를 넘기지 않는다(RFC 5545). 넘으면 다음 줄을 빈칸으로 시작해 잇는다.
function fold(line: string): string {
  const enc = new TextEncoder();
  let out = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > 74) {
      out += '\r\n ';
      bytes = 1;
    }
    out += ch;
    bytes += n;
  }
  return out;
}

export function buildIcs(e: CalendarEvent, now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TSUGI//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}@tsugi`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(e.date)}`,
    // 하루 종일 일정의 끝은 다음 날(그날은 포함하지 않는다).
    `DTEND;VALUE=DATE:${ymd(addDays(e.date, 1))}`,
    `SUMMARY:${esc(e.title)}`,
    e.location && `LOCATION:${esc(e.location)}`,
    e.description && `DESCRIPTION:${esc(e.description)}`,
    e.url && `URL:${e.url}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.filter((l): l is string => !!l).map(fold).join('\r\n') + '\r\n';
}

// 파일로 내려받는다. 기기가 캘린더 앱으로 열어 준다.
export function saveIcs(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
