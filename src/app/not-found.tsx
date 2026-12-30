import { getPublicSettings } from '@/lib/public-site-data';
import { pageCopy } from '@/lib/site-content';
import NotFoundMessage from "@/components/site/NotFoundMessage";

export default async function NotFound() {
  const result = await getPublicSettings().catch(() => null);
  const copy = pageCopy(result?.success ? result.data : undefined);
  return (
    <main id="main-content" className="site-shell grid items-center">
      <NotFoundMessage description={copy.notFoundHint} title={copy.notFoundTitle} href="/" linkText={copy.notFoundHome} />
    </main>
  );
}
