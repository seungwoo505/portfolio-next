import { permanentRedirect } from "next/navigation";
import ProjectDetailPage, { generateMetadata as generateProjectMetadata } from '../[slug]/page';

const canonicalProject = { params: Promise.resolve({ slug: 'detail' }) };

type LegacyProjectDetailPageProps = {
  searchParams: Promise<{
    slug?: string | string[];
  }>;
};

function getSingleParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ searchParams }: LegacyProjectDetailPageProps) {
  const { slug } = await searchParams;
  if (getSingleParam(slug)) return {};
  return generateProjectMetadata(canonicalProject);
}

export default async function LegacyProjectDetailPage({
  searchParams,
}: LegacyProjectDetailPageProps) {
  const { slug: rawSlug } = await searchParams;
  const slug = getSingleParam(rawSlug);

  if (slug) permanentRedirect(`/projects/${encodeURIComponent(slug)}`);
  return ProjectDetailPage(canonicalProject);
}
