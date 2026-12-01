"use client";
import Link from "next/link";
import { useRouter, usePathname } from 'next/navigation';
import { useAdmin } from '@/contexts/AdminContext';
import { Button } from '@/components/ui/button';
import { adminRoutes } from '../admin-routes';
import { ThemeToggleContent, toggleTheme } from '@/components/SiteTheme';
import { 
  LogOut,
  ArrowLeft,
  Menu
} from 'lucide-react';
interface AdminHeaderProps {
  sidebarOpen?: boolean;
  onMenuToggle?: () => void;
}
/**
 * @description Admin Header for admin header.tsx.
  * @param {*} { onMenuToggle } 입력값
 * @returns {JSX.Element} 처리 결과
 */
export default function AdminHeader({ onMenuToggle, sidebarOpen = false }: AdminHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAdmin();
  /**
   * @description Handles logout for admin header.tsx.
   * @returns {any} 처리 결과
   */
  const handleLogout = async () => {
    await logout();
    router.push('/admin-login');
  };
  const pageInfo = adminRoutes[pathname] ?? { title: '관리자 페이지' };
  const Heading = pageInfo.useHeaderHeading ? 'h1' : 'span';
  const backLink = pageInfo.backLink ?? '/admin';
  const backText = pageInfo.backText ?? '대시보드로 돌아가기';
  return (
    <header className="w-full border-b border-zinc-200 bg-white/95 dark:border-zinc-800 dark:bg-zinc-950/95">
      <nav className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6" aria-label="관리자 도구">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Button plain onClick={onMenuToggle} className="lg:hidden" aria-label="관리자 메뉴 열기" aria-expanded={sidebarOpen} aria-controls="admin-navigation"><Menu className="h-5 w-5" /></Button>
          <Link href="/" prefetch={false} className="shrink-0 text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">승우<span className="text-teal-700 dark:text-teal-400">.dev</span></Link>
          <span className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" aria-hidden="true" />
          <Heading aria-hidden={pageInfo.useHeaderHeading ? undefined : true} className="sr-only text-sm font-medium text-zinc-600 sm:not-sr-only sm:truncate dark:text-zinc-400">{pageInfo.title}</Heading>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <span className="hidden text-sm text-zinc-500 xl:block dark:text-zinc-400">{user?.username}님</span>
          <Button plain onClick={toggleTheme} title="테마 전환"><ThemeToggleContent size={20} /></Button>
          <Button plain onClick={handleLogout} aria-label="로그아웃"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">로그아웃</span></Button>
        </div>
      </nav>
      {pathname !== '/admin' && (
        <div className="flex items-center gap-2 border-t border-zinc-100 px-4 py-2 sm:px-6 dark:border-zinc-800/60">
          <Link href={backLink} prefetch={false} className="inline-flex min-h-8 items-center gap-2 rounded-md px-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-teal-700 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-teal-400">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backText}</span>
          </Link>
          <span aria-hidden="true" className="truncate text-xs text-zinc-500 sm:hidden dark:text-zinc-400">{pageInfo.title}</span>
        </div>
      )}
    </header>
  );
}
