import { permanentRedirect } from "next/navigation";
import BlogPostPage, { generateMetadata as generatePostMetadata } from '../[slug]/page';

const canonicalPost = { params: Promise.resolve({ slug: 'post' }) };

type LegacyBlogPostPageProps = {
  searchParams: Promise<{
    slug?: string | string[];
  }>;
};

function getSingleParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ searchParams }: LegacyBlogPostPageProps) {
  const { slug } = await searchParams;
  if (getSingleParam(slug)) return {};
  return generatePostMetadata(canonicalPost);
}

export default async function LegacyBlogPostPage({
  searchParams,
}: LegacyBlogPostPageProps) {
  const { slug: rawSlug } = await searchParams;
  const slug = getSingleParam(rawSlug);

  if (slug) permanentRedirect(`/blog/${encodeURIComponent(slug)}`);
  return BlogPostPage(canonicalPost);
}
