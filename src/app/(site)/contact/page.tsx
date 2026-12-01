import { getPublicSettings } from '@/lib/public-site-data';
import ContactPageContent from './ContactPageContent';

export default async function ContactPage() {
  const settings = await getPublicSettings().catch(() => undefined);
  return <ContactPageContent initialSettings={settings?.success ? settings.data : undefined} />;
}
