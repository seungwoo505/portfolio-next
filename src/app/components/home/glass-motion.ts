import { createGlassLight, glassPoint } from "./glass-light";

const ENTRANCE_MS = 2180;

export function startGlassMotion(stage: HTMLElement, reduced: () => boolean) {
  const canvas = stage.querySelector('canvas');
  const lightImage = stage.querySelector<HTMLImageElement>('img[data-glass="light"]');
  const darkImage = stage.querySelector<HTMLImageElement>('img[data-glass="dark"]');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !lightImage || !darkImage || !ctx || !window.requestAnimationFrame) return;

  const draw = createGlassLight(ctx);
  const events = new window.AbortController();
  const options = { passive: true, signal: events.signal };
  let dark = false;
  let visible = !window.IntersectionObserver;
  let active = false;
  let elapsed = 0, previous = 0, frame = 0;
  let x = 0, y = 0, level = 0, hold = 0;
  let target: { x: number; y: number } | null = null;

  const size = (rect: DOMRect) => {
    const width = Math.min(1920, Math.round(rect.width * Math.min(window.devicePixelRatio || 1, 2)));
    if (!width || width === canvas.width) return;
    canvas.width = width;
    canvas.height = Math.round(width * .75);
    ctx.setTransform(width / 1000, 0, 0, canvas.height / 750, 0, 0);
  };

  function schedule() {
    if (active && !frame) frame = window.requestAnimationFrame(tick);
  }

  function tick(now: number) {
    frame = 0;
    const dt = previous ? Math.min(64, now - previous) : 0;
    previous = now;
    elapsed = Math.min(ENTRANCE_MS, elapsed + dt);
    if (hold > 0) {
      hold = Math.max(0, hold - dt);
      if (!hold) target = null;
    }
    const ease = 1 - Math.exp(-dt / (target ? 94 : 180));
    let moving = false;
    function approach(value: number, goal: number) {
      if (Math.abs(goal - value) < .0008) return goal;
      moving = true;
      return value + (goal - value) * ease;
    }
    if (target) {
      x = approach(x, target.x);
      y = approach(y, target.y);
    }
    level = approach(level, target ? 1 : 0);
    draw(dark, elapsed / ENTRANCE_MS, x, y, level);
    if (elapsed < ENTRANCE_MS || moving || hold > 0) schedule();
    else previous = 0;
  }

  const stop = () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = previous = hold = level = x = y = 0;
    target = null;
    ctx.clearRect(0, 0, 1000, 750);
  };

  const sync = () => {
    dark = document.documentElement.classList.contains('dark');
    const image = dark ? darkImage : lightImage;
    const loaded = image.complete && image.naturalWidth > 0;
    const disabled = reduced();
    const wasActive = active;
    active = loaded && visible && !document.hidden && !disabled;
    if (!active) {
      if (wasActive || disabled) elapsed = ENTRANCE_MS;
      if (wasActive) stop();
    } else if (elapsed < ENTRANCE_MS || level) {
      size(canvas.getBoundingClientRect());
      schedule();
    }
  };

  const follow = (event: PointerEvent) => {
    if (!active || (event.pointerType === 'touch' && event.type === 'pointermove' && !event.buttons)) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    size(rect);
    target = glassPoint(rect, event.clientX, event.clientY);
    hold = 0;
    schedule();
  };

  function release() {
    if (!target) return;
    target = null;
    hold = 0;
    schedule();
  }

  for (const image of [lightImage, darkImage]) {
    image.addEventListener('load', sync, options);
    image.addEventListener('error', sync, options);
  }
  stage.addEventListener('pointermove', follow, options);
  stage.addEventListener('pointerdown', follow, options);
  stage.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse' && target) { hold = 240; schedule(); }
  }, options);
  stage.addEventListener('pointerleave', () => { if (hold <= 0) release(); }, options);
  stage.addEventListener('pointercancel', release, options);
  window.addEventListener('scroll', release, options);
  window.addEventListener('blur', release, options);
  window.addEventListener('resize', () => { release(); sync(); }, options);
  const observer = window.IntersectionObserver && new window.IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  observer?.observe(canvas);
  sync();

  return {
    sync,
    dispose() {
      active = false;
      events.abort();
      observer?.disconnect();
      stop();
    },
  };
}
