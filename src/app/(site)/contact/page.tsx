import { getPublicSettings } from '@/lib/public-site-data';
import { serverFetch } from '@/lib/server-fetch';
import ContactPageContent, { type ContactAvailability } from './ContactPageContent';

export default async function ContactPage() {
  const [settings, status] = await Promise.all([
    getPublicSettings().catch(() => undefined),
    serverFetch<ContactAvailability>('/public/contact/status', { revalidateSeconds: 0 }).catch(() => undefined),
  ]);
  const initialStatus = status?.success && typeof status.data?.enabled === 'boolean' ? status.data : undefined;
  return (
    <ContactPageContent
      initialSettings={settings?.success ? settings.data : undefined}
      initialStatus={initialStatus}
    />
  );
}
