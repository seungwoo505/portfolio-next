import { managedImage } from './media';
import { publicText } from './public-settings';

export function projectCover(src: string) {
  const asset = managedImage(src);
  if (!asset) return;
  return { preview: asset.preview ? src : src + '.preview.webp', portrait: asset.portrait };
}

export function projectPreview(thumbnail: unknown, original?: string | null): string | undefined {
  const src = publicText(thumbnail) || publicText(original);
  if (!src) return undefined;
  return projectCover(src)?.preview ?? src;
}
