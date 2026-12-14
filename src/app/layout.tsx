import type { Metadata, Viewport } from "next";
import "./globals.css";
import ErrorBoundary from '@/components/ErrorBoundary';
import { ThemeSync } from '@/components/SiteTheme';
import { SITE_URL } from '@/lib/site-config';
import { Toaster } from 'react-hot-toast';

const themeInitializer = `(function() {
  let saved;
  try {
    const storage = window.localStorage;
    saved = storage.getItem('theme-preference');
    const legacy = storage.getItem('theme');
    if (legacy !== null) {
      // The old initializer saved the system theme. Only manual toggles also set a cookie.
      if (saved === null && (legacy === 'light' || legacy === 'dark') &&
          document.cookie.split(';').some(cookie => cookie.trim() === 'theme=' + legacy)) {
        saved = legacy;
        storage.setItem('theme-preference', saved);
      }
      storage.removeItem('theme');
    }
  } catch {}
  const preference = saved === 'dark' || saved === 'light' ? saved : null;
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = preference ?? (systemDark ? 'dark' : 'light');
  root.classList.toggle('dark', theme === 'dark');
  root.setAttribute('data-theme', theme);
  if (preference) {
    root.setAttribute('data-theme-preference', preference);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = preference;
  }
})();`;

export const viewport: Viewport = {
  colorScheme: 'light dark',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: '포트폴리오',
  icons: { icon: '/favicon.svg', shortcut: '/favicon.svg', apple: '/favicon.svg' },
};
/**
 * @component RootLayout
 * @description 전역 프로바이더와 테마 초기화 스크립트, 공통 레이아웃을 적용한 루트 레이아웃입니다.
 * @param {{ children: React.ReactNode }} param0 현재 라우트 세그먼트를 나타내는 자식 요소.
 * @returns {JSX.Element} Next.js 앱 라우터에 사용되는 HTML 문서 구조를 반환합니다.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // 초기 렌더링 전에 클라이언트에서 themeInitializer 스크립트가 data-theme을 설정함
  return (
    <html lang="ko" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          id="theme-initializer"
          dangerouslySetInnerHTML={{ __html: themeInitializer }}
        />
      </head>
      <body
        className="antialiased"
      >
        <ThemeSync />
        <ErrorBoundary>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'rgba(15, 23, 42, 0.94)',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                borderRadius: '14px',
                boxShadow: '0 20px 45px rgba(15, 23, 42, 0.35)',
                color: '#fff',
                maxWidth: '360px',
                padding: '12px 14px',
              },
              success: {
                duration: 3000,
                style: {
                  background: 'rgba(6, 95, 70, 0.96)',
                },
              },
              error: {
                duration: 5000,
                style: {
                  background: 'rgba(127, 29, 29, 0.96)',
                },
              },
            }}
          />
        </ErrorBoundary>
      </body>
    </html>
  );
}
