"use client";

import { startTransition, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSiteMessages } from "@/components/site/SiteMessages";
import { retryDetail } from "@/lib/retry-detail";

export default function DetailError({ reset }: { reset: () => void }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const copy = useSiteMessages();
  const retrying = useRef(false);
  const [pending, setPending] = useState(false);
  const [retryFailed, setRetryFailed] = useState(false);
  const isBlog = pathname.startsWith("/blog/");

  async function retry() {
    if (retrying.current) return;
    retrying.current = true;
    setPending(true);
    setRetryFailed(false);
    try {
      await retryDetail(pathname);
      startTransition(() => {
        router.refresh();
        reset();
      });
    } catch {
      retrying.current = false;
      setPending(false);
      setRetryFailed(true);
    }
  }

  return (
    <section className="site-container py-24 sm:py-32" aria-labelledby="detail-error-heading" aria-busy={pending}>
      <p className="section-label">{copy.detailWait}</p>
      <h1 id="detail-error-heading" className="page-heading mt-6">{copy.detailFailed}</h1>
      <p className="page-intro">{copy.detailHint}</p>
      <div className="mt-8 flex flex-wrap items-center gap-5">
        <button type="button" className="action-primary" onClick={retry} disabled={pending}>
          {pending ? copy.detailReload : copy.retryAction}
        </button>
        <Link href={isBlog ? "/blog" : "/projects"} prefetch={false} className="text-link">
          {isBlog ? copy.detailBlogBack : copy.detailProjectBack}
        </Link>
      </div>
      {retryFailed && <p role="alert" className="muted-text mt-5">{copy.detailRetryFailure}</p>}
    </section>
  );
}
