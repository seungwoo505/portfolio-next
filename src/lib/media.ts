import { MEDIA_ORIGINS } from './site-config';

export function mediaName(name: string) {
  const match = /^(([a-f0-9]{64})(-p)?\.(gif|png|jpg|webp))(\.preview\.webp|\.(?:motion|stream)\.mp4)?$/.exec(name);
  if (!match) return;
  const stream = match[5] === '.stream.mp4';
  const video = stream || match[5] === '.motion.mp4';
  if (video && match[4] !== 'gif') return;
  return { file: match[1], sha: match[2], portrait: Boolean(match[3]), extension: match[4], preview: match[5] === '.preview.webp', video, stream };
}

export function managedImage(url: string) {
  const src = mediaPath(url);
  if (!src.startsWith('/api/media/')) return;
  return mediaName(src.slice('/api/media/'.length));
}

export function mediaPath(src: string) {
  const origin = MEDIA_ORIGINS.find(domain => src.startsWith(domain + '/api/media/'));
  return origin ? src.slice(origin.length) : src;
}

export function prepareBodyGifs(html: string, doc: Document) {
  if (!html.includes('/api/media/') || !html.includes('.gif')) return html;
  const body = doc.implementation.createHTMLDocument().body;
  body.innerHTML = html;
  for (const image of body.querySelectorAll<HTMLImageElement>('img[src]')) {
    const source = image.getAttribute('src') || '';
    const asset = managedImage(source);
    if (asset?.extension !== 'gif' || asset.preview || asset.video || image.closest('picture')) continue;
    const host = body.ownerDocument.createElement('noonday-gif');
    const video = body.ownerDocument.createElement('video');
    host.dataset.src = mediaPath(source);
    image.src = mediaPath(source) + '.preview.webp';
    image.removeAttribute('srcset');
    image.setAttribute('loading', 'lazy');
    video.setAttribute('hidden', '');
    video.setAttribute('aria-label', image.alt || '본문 애니메이션');
    video.preload = 'none';
    image.replaceWith(host);
    host.append(image, video);
  }
  return body.innerHTML;
}
