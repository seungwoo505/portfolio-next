import type { Metadata } from 'next';
import { adminRoutes } from '@/app/admin/admin-routes';

export const metadata: Metadata = { title: adminRoutes['/admin/contributions'].title };

export { default } from '@/app/admin/components/AdminRouteLayout';
