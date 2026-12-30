import { displayOptions, type DisplayOptions } from './display-options';

function xml(value: string) {
  return value.replace(/[^\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function shareImage(name: string, options?: Partial<DisplayOptions>) {
  const { ogLayout, ogTitleLength, ogBackground, ogForeground, ogAccent } = displayOptions(options);
  const title = name.replace(/\s+/gu, ' ').trim();
  const chars = Array.from(new Intl.Segmenter('ko').segment(title), part => part.segment);
  const label = chars.slice(0, ogTitleLength);
  if (chars.length > ogTitleLength && ogTitleLength > 1) label[label.length - 1] = '…';
  const units = label.reduce((total, char) => total + (/^[\x20-\x7e]$/.test(char) ? 0.62 : 1), 0);
  const centered = ogLayout === 'center';
  const maxWidth = centered ? 980 : 470;
  const width = Math.min(maxWidth, Math.round(110 * units));
  const size = Math.min(110, Math.floor(maxWidth / Math.max(1, units)));
  const x = centered ? (1200 - width) / 2 : ogLayout === 'right' ? 1111 - width : 89;
  const y = centered ? 496 : 343;
  const transform = centered ? 'translate(84 30) scale(.6)'
    : ogLayout === 'right' ? 'translate(1200 0) scale(-1 1)' : 'translate(0 0)';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <title>${xml(title)}</title>
  <defs>
    <radialGradient id="glass" cx=".33" cy=".3" r=".73">
      <stop stop-color="#050507"/>
      <stop offset=".46" stop-color="#0d0a0a"/>
      <stop offset=".77" stop-color="#402113"/>
      <stop offset=".91" stop-color="${ogAccent}"/>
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
      <stop offset=".25" stop-color="${ogAccent}"/>
      <stop offset="1" stop-color="#b75a2b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="${ogBackground}"/>
  <text x="${x}" y="${y}" font-family="Helvetica Neue, Arial, sans-serif" font-weight="bold" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="${ogForeground}">${xml(label.join(''))}</text>
  <circle cx="${x + width + 18}" cy="${y - 8}" r="9" fill="${ogAccent}"/>
  <g transform="${transform}">
  <ellipse cx="905" cy="507" rx="280" ry="36" fill="url(#light)"/>
  <ellipse cx="916" cy="443" rx="294" ry="175" fill="url(#light)" opacity=".34"/>
  <circle cx="860" cy="287" r="202" fill="url(#glass)"/>
  <circle cx="860" cy="287" r="202" fill="url(#rim)" stroke="#ffdfba" stroke-width="1.5"/>
  <path d="M727 431 Q967 543 1053 228 Q1028 506 727 431Z" fill="#ffdfad" opacity=".6"/>
  </g>
</svg>`;
}
