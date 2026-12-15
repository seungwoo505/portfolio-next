import type { CSSProperties } from 'react';
import type { SiteSettings } from '@/types';

const fonts: Record<string, string> = {
  sans: 'Arial, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
  serif: 'Georgia, "AppleMyungjo", "Batang", serif',
  mono: '"SFMono-Regular", Consolas, "D2Coding", monospace',
};

function foreground(hex: string) {
  const [r, g, b] = [1, 3, 5].map(index => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
}

export function siteStyle(settings?: SiteSettings) {
  const style: CSSProperties & Record<string, string> = {};
  const font = settings?.font_family;
  if (font && Object.hasOwn(fonts, font)) {
    style.fontFamily = fonts[font];
    style['--noon-display'] = fonts[font];
  }
  for (const name of ['primary', 'secondary'] as const) {
    const color = settings?.[`${name}_color`];
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) continue;
    style['--site-' + name] = color;
    style['--site-on-' + name] = foreground(color);
  }
  return Object.keys(style).length ? style : undefined;
}
