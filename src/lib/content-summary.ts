export function isViewCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function isProficiency(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function contentDate(value?: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && !new Date(value).toISOString().startsWith(value)) return;
  return value;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function contentText(value: { content_text?: string; content?: string; content_html?: string }) {
  if (value.content_text?.trim()) return value.content_text.trim();
  return (value.content_html || value.content || '')
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:br|p|div|li|h[1-6]|tr|td)\b[^>]*>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (entity, key: string) => {
      if (key[0] !== '#') return ENTITIES[key.toLowerCase()] || entity;
      const code = Number(key.slice(1).replace(/^x/i, '0x'));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    })
    .replace(/\s+/g, ' ').trim();
}
