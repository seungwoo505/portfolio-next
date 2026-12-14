'use client';

import { useState, type ReactNode } from 'react';
import AdminHeader from './AdminHeader';
import AdminSidebar from './AdminSidebar';
import AuthGuard from '@/components/AuthGuard';
import { AdminProvider } from '@/contexts/AdminContext';

export default function AdminShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AdminProvider>
      <AuthGuard>
        <div className="admin-shell min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
          <a href="#admin-main-content" className="skip-link">본문으로 바로가기</a>
          <div className="sticky top-0 z-40">
            <AdminHeader onMenuToggle={() => setSidebarOpen(open => !open)} sidebarOpen={sidebarOpen} />
          </div>
          <div className="mx-auto flex max-w-[1600px]">
            <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <main id="admin-main-content" tabIndex={-1} className="min-w-0 flex-1 sm:p-5 lg:py-7 lg:pr-7">
              <div className="min-h-[calc(100dvh-7rem)] border-zinc-200 bg-white px-5 py-6 sm:min-h-[calc(100dvh-10rem)] sm:rounded-xl sm:border sm:p-6 lg:p-8 dark:border-zinc-800 dark:bg-zinc-900">{children}</div>
            </main>
          </div>
        </div>
      </AuthGuard>
    </AdminProvider>
  );
}
