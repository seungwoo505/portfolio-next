import { getPublicSettings } from '@/lib/public-site-data';
import { pageCopy } from '@/lib/site-content';
import NotFoundMessage from "@/components/site/NotFoundMessage";

export default async function ProjectNotFound() {
  const result = await getPublicSettings().catch(() => null);
  const copy = pageCopy(result?.success ? result.data : undefined);
  return <NotFoundMessage description={copy.notFoundHint} title={copy.notFoundProject} href="/projects" linkText={copy.notFoundProjectLink} />;
}
