import { createElement, type ComponentPropsWithRef } from 'react';
import Image from 'next/image';
import { managedImage, mediaPath } from '@/lib/media';

export function GifPlayer({ preview = false }: { preview?: boolean } = {}) {
  return <script async src="/gif-player.js?v=8" fetchPriority={preview ? 'low' : 'high'} />;
}

export default function SiteImage(props: ComponentPropsWithRef<typeof Image>) {
  const { src, alt, className, fill } = props;
  const file = typeof src === 'string' && managedImage(src);
  if (!file || typeof src !== 'string') return <Image {...props} alt={alt} />;
  const url = mediaPath(src);
  if (file.extension !== 'gif') return <Image {...props} alt={alt} src={url} unoptimized />;
  if (file.preview) return <>
    <GifPlayer preview />
    <Image {...props} alt={alt} src={url} unoptimized />
  </>;

  // 원본과 동영상 중 하나를 결정하기 전에는 정적 표지만 내려받는다.
  return <>
    <GifPlayer />
    {createElement('noonday-gif', { key: src, 'data-src': src, 'data-inline': fill ? undefined : '' },
      <Image {...props} alt={alt} src={url + '.preview.webp'} unoptimized suppressHydrationWarning />,
      <video hidden muted playsInline loop preload="none" aria-label={alt || undefined} suppressHydrationWarning
        className={className} style={fill ? { position: 'absolute', inset: 0, width: '100%', height: '100%' } : undefined} />
    )}
  </>;
}
