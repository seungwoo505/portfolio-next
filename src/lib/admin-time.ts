import { contentDate } from './content-summary';

const zone = { timeZone: 'Asia/Seoul' };
const day = new Intl.DateTimeFormat('ko-KR', zone);
const short = new Intl.DateTimeFormat('ko-KR', { ...zone, year: 'numeric', month: 'short', day: 'numeric' });
const timestamp = new Intl.DateTimeFormat('ko-KR', {
  ...zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit',
});

export function adminTime(value?: string | null, format: 'date' | 'short' | 'time' = 'time') {
  const iso = contentDate(value);
  if (!iso) return '미정';
  const formatter = format === 'date' ? day : format === 'short' ? short : timestamp;
  return formatter.format(new Date(iso));
}
