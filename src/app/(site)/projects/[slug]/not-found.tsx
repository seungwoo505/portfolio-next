import NotFoundMessage from "@/components/site/NotFoundMessage";

export default function ProjectNotFound() {
  return <NotFoundMessage title="프로젝트를 찾을 수 없어요" href="/projects" linkText="프로젝트 목록으로 돌아가기" />;
}
