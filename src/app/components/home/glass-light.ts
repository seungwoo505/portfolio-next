// 두 테마의 구체 중심과 접지면을 1000 × 750 좌표로 맞춘다.
const cx = 540, cy = 370, radius = 249.5, ground = 646;
const { PI, cos, sin } = Math;
const palette = {
  cream: ['255,255,241', '255,241,205', '255,213,144'],
  gold: ['255,243,199', '255,179,92', '255,113,37'],
  copper: ['255,200,132', '255,132,52', '243,86,26'],
  pearl: ['255,255,255', '255,251,245', '232,213,213'],
  reflection: ['255,250,243', '244,229,218', '215,211,238'],
  amber: ['255,197,106', '255,160,65', '245,118,34'],
  silver: ['123,149,174', '151,178,202', '197,214,227'],
};
type Shade = keyof typeof palette;

function smooth(from: number, to: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function glassPoint(rect: DOMRect, clientX: number, clientY: number) {
  const scale = 1000 / rect.width;
  return {
    x: Math.max(-1.45, Math.min(1.45, ((clientX - rect.left) * scale - cx) / radius)),
    y: Math.max(-1.25, Math.min(1.25, ((clientY - rect.top) * scale - cy) / radius)),
  };
}

export function createGlassLight(ctx: CanvasRenderingContext2D) {
  let dark = false;

  function glow(x: number, y: number, rx: number, ry: number, angle: number, power: number, shade: Shade) {
    if (power < .001) return;
    const [center, middle, edge] = palette[shade];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    ctx.globalAlpha = power;
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, `rgba(${center},1)`);
    gradient.addColorStop(.18, `rgba(${middle},.76)`);
    gradient.addColorStop(.48, `rgba(${edge},.31)`);
    gradient.addColorStop(.76, `rgba(${edge},.065)`);
    gradient.addColorStop(1, `rgba(${edge},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function band(x: number, y: number, r: number, angle: number, span: number, width: number, power: number, shade: Shade) {
    if (power < .001) return;
    const [center, middle, edge] = palette[shade];
    const start = angle - span, end = angle + span;
    const gradient = ctx.createLinearGradient(x + r * cos(start), y + r * sin(start), x + r * cos(end), y + r * sin(end));
    gradient.addColorStop(0, `rgba(${edge},0)`);
    gradient.addColorStop(.12, `rgba(${edge},.08)`);
    gradient.addColorStop(.31, `rgba(${middle},.42)`);
    gradient.addColorStop(.5, `rgba(${center},1)`);
    gradient.addColorStop(.69, `rgba(${middle},.42)`);
    gradient.addColorStop(.88, `rgba(${edge},.08)`);
    gradient.addColorStop(1, `rgba(${edge},0)`);
    ctx.globalAlpha = power;
    ctx.lineWidth = width;
    ctx.strokeStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, start, end);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function surface(angle: number, power: number, width: number) {
    const dx = cos(angle), dy = sin(angle), tangent = angle + PI / 2;
    const x = cx + dx * radius, y = cy + dy * radius;
    glow(x, y, 158 * width, 78, tangent, power * (dark ? .49 : .34), dark ? 'copper' : 'amber');
    glow(x - 14 * dx, y - 14 * dy, 110 * width, 34, tangent, power * .59, 'gold');
    band(cx, cy, radius - 1.8, angle, .51 * width, 4.6, power * .52, 'gold');
    band(cx, cy, radius - .4, angle, .42 * width, 1.68, power * .99, 'pearl');
    band(cx, cy, radius - 5.2, angle - .09, .32 * width, 1.05, power * .45, 'cream');
    glow(x - 2 * dx, y - 2 * dy, 48 * width, 7, tangent, power * .88, 'cream');
  }

  function pool(x: number, power: number, width: number) {
    glow(x, ground - 10, 208 * width, 71, 0, power * (dark ? .43 : .24), dark ? 'copper' : 'amber');
    glow(x, ground, 168 * width, 22, 0, power * .73, 'gold');
    glow(x, ground, 101 * width, 5.6, 0, power * .95, 'cream');
    glow(x + 19, ground + 6, 87 * width, 2.2, 0, power * .41, 'gold');
  }

  function clipGlass() {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 1, 0, 2 * PI);
    ctx.clip();
  }

  function sunlight(progress: number) {
    const power = smooth(0, .2, progress) * (1 - smooth(.67, .91, progress));
    const phase = smooth(-.11, .97, progress);
    const angle = -1.46 + 3.15 * phase;
    surface(angle, power, 1.15);
    const inner = angle - .19;
    const focus = 226 - 45 * sin(.86 * PI * phase) ** 2;
    clipGlass();
    glow(cx + focus * cos(inner), cy + focus * sin(inner), 107, 24, angle + PI / 2, power * .34, 'cream');
    band(cx + 8, cy - 11, focus + 2, inner, .67, 1.5, power * .46, 'cream');
    band(cx + 18, cy - 22, focus - 2, inner - .06, .51, 3, power * .14, 'gold');
    glow(cx - 206 * cos(inner), cy - 191 * sin(inner), 85, 23, angle + PI / 2, power * .23, dark ? 'copper' : 'silver');
    band(cx, cy, 238, angle + PI, .62, 1.5, power * .28, 'gold');
    ctx.restore();
    const floorLight = smooth(.39, .68, progress) * (1 - smooth(.75, 1, progress));
    pool(751 - 167 * smooth(.45, .96, progress), floorLight, .8 + .4 * phase);
  }

  function reflection(px: number, py: number, power: number) {
    // 광원 방향과 시선의 이등분선이 구면 위에서 반사되는 지점이다.
    const sx = px * 1.68 - .35, sy = py * 1.47 - .39, sz = 1.04;
    const length = Math.hypot(sx, sy, sz + Math.hypot(sx, sy, sz));
    const nx = sx / length, ny = sy / length;
    const x = cx + nx * radius, y = cy + ny * radius;
    const turn = -.79 - .31 * px + .21 * py;
    clipGlass();
    glow(x, y, 144, 94, turn, power * .19, dark ? 'reflection' : 'silver');
    glow(x - 6, y - 4, 63, 18, turn, power * .33, 'reflection');
    glow(x - 7, y - 4, 37, 5, turn, power * .42, 'pearl');
    glow(x + 7, y + 14, 29, 2.3, turn, power * .24, 'pearl');
    const angle = .96 - .48 * px + .26 * py;
    const focus = 192 - 25 * py + 12 * px;
    glow(cx + cos(angle) * focus, cy + sin(angle) * focus, 153, 49, angle + PI / 2, power * .46, 'gold');
    band(cx - 9 * px, cy - 18, focus, angle, .71, 3.4, power * .37, 'gold');
    ctx.restore();
    surface(Math.atan2(ny, nx), power * Math.hypot(nx, ny) * .97, .94);
    surface(angle, power * .69, 1.18);
    pool(639 - 83 * px + 12 * py, power * .65, 1.04 + .16 * py);
  }

  return (isDark: boolean, progress: number, x: number, y: number, level: number) => {
    dark = isDark;
    ctx.clearRect(0, 0, 1000, 750);
    if (progress > 0 && progress < 1) sunlight(progress);
    if (level > .001) reflection(x, y, level);
  };
}
