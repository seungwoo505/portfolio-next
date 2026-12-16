import NotFoundMessage from "@/components/site/NotFoundMessage";

export default function NotFound() {
  return (
    <main id="main-content" className="site-shell grid items-center">
      <NotFoundMessage title="페이지를 찾을 수 없어요" href="/" linkText="홈으로 돌아가기" />
    </main>
  );
}
