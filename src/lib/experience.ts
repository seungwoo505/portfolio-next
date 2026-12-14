export const experienceTypes = {
  work: '직장',
  education: '교육',
  volunteer: '봉사활동',
  certification: '자격증',
};

export function experienceLabel(type?: string) {
  if (type === 'project') return '프로젝트';
  return type && Object.hasOwn(experienceTypes, type)
    ? experienceTypes[type as keyof typeof experienceTypes] : '기타';
}

export interface ExperienceDates {
  start_date?: string | null;
  end_date?: string | null;
  start_date_formatted?: string | null;
  end_date_formatted?: string | null;
  is_current?: boolean | number | null;
}

const calendar = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul',
});

export function experienceDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value) ? value : '';
  }
  if (!Number.isFinite(date.getTime())) return '';
  return calendar.format(date);
}

function month(value?: string | null, formatted?: string | null) {
  if (formatted && /^\d{4}\.(0[1-9]|1[0-2])$/.test(formatted)) return formatted;
  return experienceDate(value).slice(0, 7).replace('-', '.');
}

export function isCurrentExperience(item: ExperienceDates) {
  return item.is_current === true || item.is_current === 1
    || (item.is_current == null && item.end_date_formatted === '현재');
}

export function experiencePeriod(item: ExperienceDates): string {
  const start = month(item.start_date, item.start_date_formatted);
  const end = month(item.end_date, item.end_date_formatted);
  if (end) return start ? `${start} — ${end}` : `${end} 종료`;
  if (isCurrentExperience(item)) return start ? `${start} — 현재` : '현재';
  return start;
}
