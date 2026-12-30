import { getPublicSettings } from '@/lib/public-site-data';
import { siteLabel } from '@/lib/public-settings';

function xml(value: string) {
  return value.replace(/[^\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export async function GET() {
  const result = await getPublicSettings().catch(() => null);
  const title = siteLabel(result?.success ? result.data : undefined).replace(/\s+/gu, ' ');
  const chars = Array.from(new Intl.Segmenter('ko').segment(title), part => part.segment);
  const label = chars.length > 18 ? [...chars.slice(0, 17), '…'] : chars;
  const units = label.reduce((total, char) => total + (/^[\x20-\x7e]$/.test(char) ? 0.62 : 1), 0);
  const width = Math.min(470, Math.round(110 * units));
  const size = Math.min(110, Math.floor(470 / Math.max(1, units)));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <title>${xml(title)}</title>
  <defs>
    <radialGradient id="glass" cx=".33" cy=".3" r=".73">
      <stop stop-color="#050507"/>
      <stop offset=".46" stop-color="#0d0a0a"/>
      <stop offset=".77" stop-color="#402113"/>
      <stop offset=".91" stop-color="#f6944d"/>
      <stop offset=".95" stop-color="#fff6ce"/>
      <stop offset="1" stop-color="#814121"/>
    </radialGradient>
    <radialGradient id="rim" cx=".45" cy=".56" r=".57">
      <stop offset=".76" stop-color="#ceaca9" stop-opacity="0"/>
      <stop offset=".96" stop-color="#ca9891" stop-opacity=".5"/>
      <stop offset="1" stop-color="#ffebdf"/>
    </radialGradient>
    <radialGradient id="light">
      <stop stop-color="#fff2c6"/>
      <stop offset=".25" stop-color="#ffad60"/>
      <stop offset="1" stop-color="#b75a2b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0a0a0b"/>
  <text x="89" y="343" font-family="Helvetica Neue, Arial, sans-serif" font-weight="bold" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="#f4f4f1">${xml(label.join(''))}</text>
  <circle cx="${width + 107}" cy="335" r="9" fill="#ffad70"/>
  <ellipse cx="905" cy="507" rx="280" ry="36" fill="url(#light)"/>
  <ellipse cx="916" cy="443" rx="294" ry="175" fill="url(#light)" opacity=".34"/>
  <circle cx="860" cy="287" r="202" fill="url(#glass)"/>
  <circle cx="860" cy="287" r="202" fill="url(#rim)" stroke="#ffdfba" stroke-width="1.5"/>
  <path d="M727 431 Q967 543 1053 228 Q1028 506 727 431Z" fill="#ffdfad" opacity=".6"/>
</svg>`;
  return new Response(svg, { headers: {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  } });
}
