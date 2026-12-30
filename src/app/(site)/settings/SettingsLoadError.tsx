'use client';

import { useSiteMessages } from '@/components/site/SiteMessages';

export default function SettingsLoadError() {
  const copy = useSiteMessages();
  return <section role="alert" className="surface-card p-8">
    <p className="muted-text">{copy.settingsLoadFailure}</p>
    <a href="/settings" className="action-secondary mt-4">{copy.settingsReload}</a>
  </section>;
}
