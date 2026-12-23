'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { getClientApiBaseUrl } from '@/lib/api-config';

const cookieName = 'noonday_visitor';

function visitorId() {
  const saved = document.cookie.split('; ').find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (saved && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(saved)) return saved;
  const id = crypto.randomUUID();
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${cookieName}=${id}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
  return id;
}

export function VisitTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;

    function record() {
      try {
        if (window.localStorage.getItem('admin_token')) return;
        const referrer = lastPath.current ? window.location.hostname
          : document.referrer ? new URL(document.referrer).hostname : '';
        lastPath.current = pathname;
        void fetch(getClientApiBaseUrl() + '/public/visits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: pathname, referrer, visitorId: visitorId(), eventId: crypto.randomUUID() }),
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          cache: 'no-store',
          keepalive: true,
        }).catch(() => {});
      } catch {
        // 저장소 사용이 제한된 브라우저에서도 페이지 이동은 계속한다.
      }
    }

    const onShow = (event: PageTransitionEvent) => { if (event.persisted) record(); };
    if ((document as Document & { prerendering?: boolean }).prerendering) {
      document.addEventListener('prerenderingchange', record, { once: true });
    } else if (lastPath.current !== pathname) {
      record();
    }
    window.addEventListener('pageshow', onShow);
    return () => {
      document.removeEventListener('prerenderingchange', record);
      window.removeEventListener('pageshow', onShow);
    };
  }, [pathname]);

  return null;
}
