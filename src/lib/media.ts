import { SITE_URL } from './site-config';

export function mediaName(name: string) {
  const match = /^(([a-f0-9]{64})(-p)?\.(gif|png|jpg|webp))(\.preview\.webp|\.motion\.mp4)?$/.exec(name);
  if (!match || (match[5] === '.motion.mp4' && match[4] !== 'gif')) return;
  return { file: match[1], sha: match[2], portrait: Boolean(match[3]), extension: match[4], preview: match[5] === '.preview.webp', video: match[5] === '.motion.mp4' };
}

export function managedImage(url: string) {
  const src = url.startsWith(SITE_URL + '/') ? url.slice(SITE_URL.length) : url;
  if (!src.startsWith('/api/media/')) return;
  return mediaName(src.slice('/api/media/'.length));
}

export function mediaPath(src: string) {
  return src.startsWith(SITE_URL + '/api/media/') ? src.slice(SITE_URL.length) : src;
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
    host.dataset.src = source;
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
