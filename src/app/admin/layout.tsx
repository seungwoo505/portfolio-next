import AppToaster from '@/components/AppToaster';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { adminRoutes } from './admin-routes';
import AdminShell from './components/AdminShell';

export const metadata: Metadata = {
  title: {
    default: adminRoutes['/admin'].title,
    template: '%s | 관리자',
  },
  robots: { index: false, follow: false },
  description: null,
  openGraph: null,
  twitter: null,
  alternates: { canonical: null },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AdminShell>{children}</AdminShell>
      <AppToaster />
    </>
  );
}
