import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '관리자 로그인 | 승우.dev',
  robots: { index: false, follow: false },
  description: null,
  openGraph: null,
  twitter: null,
  alternates: { canonical: null },
};

export { default } from '../admin/components/AdminRouteLayout';
