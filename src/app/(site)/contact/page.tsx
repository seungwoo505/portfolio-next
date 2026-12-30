import { getPublicSettings } from '@/lib/public-site-data';
import { serverFetch } from '@/lib/server-fetch';
import ContactPageContent, { type ContactAvailability } from './ContactPageContent';

export default async function ContactPage() {
  const [settings, status] = await Promise.all([
    getPublicSettings().catch(() => undefined),
    serverFetch<ContactAvailability>('/public/contact/status', { revalidateSeconds: 0 }).catch(() => undefined),
  ]);
  const initialStatus = status?.success && typeof status.data?.enabled === 'boolean' ? status.data : undefined;
  const fields = settings?.success ? settings.data : undefined;
  const initialSettings = fields && Object.fromEntries(Object.entries(fields).filter(([key]) =>
    key === 'business_hours' || /^contact_(email|description|phone|address|form_(name_placeholder|email_placeholder|subject_placeholder|message_placeholder|submit_text|success_message|error_message))$/.test(key)));
  if (initialSettings && fields?.page_content) {
    initialSettings.page_content = Object.fromEntries(Object.entries(fields.page_content).filter(([key]) => key.startsWith('contact')));
  }
  return (
    <ContactPageContent
      initialSettings={initialSettings}
      initialStatus={initialStatus}
    />
  );
}
