import { getPublicSettings } from '@/lib/public-site-data';
import { siteLabel } from '@/lib/public-settings';
import { shareImage } from '@/lib/share-image';

export async function GET() {
  const result = await getPublicSettings().catch(() => null);
  const settings = result?.success ? result.data : undefined;
  const svg = shareImage(siteLabel(settings), settings?.display_options);
  return new Response(svg, { headers: {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  } });
}
