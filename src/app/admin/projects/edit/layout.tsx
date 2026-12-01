import type { Metadata } from 'next';
import { adminRoutes } from '@/app/admin/admin-routes';

export const metadata: Metadata = { title: adminRoutes['/admin/projects/edit'].title };

export { default } from '@/app/admin/components/AdminRouteLayout';
