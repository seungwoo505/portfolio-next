import type { Metadata } from 'next';
import { adminRoutes } from '@/app/admin/admin-routes';

export const metadata: Metadata = { title: adminRoutes['/admin/projects/new'].title };

export { default } from '@/app/admin/components/AdminRouteLayout';
