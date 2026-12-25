import previews from './project-previews.json';
import { publicText } from './public-settings';

const sources: Readonly<Record<string, string>> = previews;

export function projectPreview(thumbnail: unknown, original?: string | null): string | undefined {
  const src = publicText(thumbnail) || publicText(original);
  if (!src) return undefined;
  return Object.hasOwn(sources, src) ? sources[src] : src;
}
