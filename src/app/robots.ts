import type { MetadataRoute } from "next";
import { getPublicSettings } from "@/lib/public-site-data";
import { publicOrigin } from "@/lib/public-settings";

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getPublicSettings().catch(() => undefined);
  const origin = publicOrigin(settings?.success ? settings.data : undefined);
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin$", "/admin/", "/admin-login$"],
      crawlDelay: 1,
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
