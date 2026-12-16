import NotFoundMessage from "@/components/site/NotFoundMessage";

export default function BlogPostNotFound() {
  return <NotFoundMessage title="글을 찾을 수 없어요" href="/blog" linkText="글 목록으로 돌아가기" />;
}
