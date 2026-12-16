'use client';

import { useState, type FocusEvent, type ReactNode } from 'react';
import AdminHeader from './AdminHeader';
import AdminSidebar from './AdminSidebar';
import AuthGuard from '@/components/AuthGuard';
import { AdminProvider } from '@/contexts/AdminContext';

function measureHeader(header: HTMLDivElement | null) {
  const shell = header?.parentElement;
  if (!header || !shell) return;
  const update = () => shell.style.setProperty('--admin-header-height', `${header.getBoundingClientRect().height}px`);
  update();
  const observer = new ResizeObserver(update);
  observer.observe(header);
  return () => observer.disconnect();
}

function revealFormField({ target }: FocusEvent<HTMLElement>) {
  if (!target.matches('input, select, textarea')) return;
  const actions = target.closest('form')?.querySelector('.admin-form-actions');
  const header = target.closest('.admin-shell')?.querySelector('header');
  if (!actions || !header) return;

  // 브라우저의 기본 초점 이동 후에도 고정 메뉴나 저장 바에 가려진 부분만 보정한다.
  requestAnimationFrame(() => {
    if (document.activeElement !== target) return;
    const top = header.getBoundingClientRect().bottom + 8;
    const bottom = Math.min(window.innerHeight, actions.getBoundingClientRect().top) - 8;
    const rect = target.getBoundingClientRect();
    const offset = Math.min(rect.top - top, Math.max(0, rect.bottom - bottom));
    if (offset) window.scrollBy({ top: offset, behavior: 'instant' });
  });
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AdminProvider>
      <AuthGuard>
        <div className="admin-shell min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
          <a href="#admin-main-content" className="skip-link">본문으로 바로가기</a>
          <div ref={measureHeader} className="sticky top-0 z-40">
            <AdminHeader onMenuToggle={() => setSidebarOpen(open => !open)} sidebarOpen={sidebarOpen} />
          </div>
          <div className="mx-auto flex max-w-[1600px]">
            <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <main id="admin-main-content" tabIndex={-1} onFocus={revealFormField} className="min-w-0 flex-1 sm:p-5 lg:py-7 lg:pr-7">
              <div className="min-h-[calc(100dvh-7rem)] border-zinc-200 bg-white px-5 py-6 sm:min-h-[calc(100dvh-10rem)] sm:rounded-xl sm:border sm:p-6 lg:p-8 dark:border-zinc-800 dark:bg-zinc-900">{children}</div>
            </main>
          </div>
        </div>
      </AuthGuard>
    </AdminProvider>
  );
}
