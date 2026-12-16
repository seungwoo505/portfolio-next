import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface NotFoundMessageProps {
  title: string;
  href: string;
  linkText: string;
}

export default function NotFoundMessage({ title, href, linkText }: NotFoundMessageProps) {
  return (
    <section className="site-container flex min-h-[60svh] flex-col items-start justify-center py-16">
      <p className="section-label">404</p>
      <h1 className="page-heading mt-5">{title}</h1>
      <p className="page-intro">주소가 잘못되었거나 페이지가 이동했을 수 있습니다.</p>
      <Link href={href} prefetch={false} className="action-primary mt-8">
        <ArrowLeft size={16} aria-hidden="true" />{linkText}
      </Link>
    </section>
  );
}
