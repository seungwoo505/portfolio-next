import { pageCopy } from '@/lib/site-content';
import { settingDescriptionKey } from '@/lib/setting-descriptions';
import { Fragment } from 'react';
import { contactNoticeKeys, contactNoticeText, fontLabels, publicLink, themeLabels } from '@/lib/public-settings';
import type { Metadata } from 'next';
import { Heading } from '@/components/ui/heading';
import { DescriptionList, DescriptionTerm, DescriptionDetails } from '@/components/ui/description-list';
import { generateMetadata as createMetadata } from '@/lib/seo';
import { getPublicSettings, getPublicSite } from '@/lib/public-site-data';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  const copy = pageCopy(site.settings);
  return createMetadata({
    title: copy.settingsTitle,
    description: copy.settingsMeta,
    url: '/settings',
    noIndex: true,
  }, site);
}
/**
 * @component SettingsPage
 * @description 방문자가 확인할 수 있는 사이트 설정 정보를 조회하고 표시한다.
 * @returns {JSX.Element} 설정 정보 요약 페이지 컴포넌트.
 */
export default async function SettingsPage() {
  const response = await getPublicSettings().catch(() => undefined);
  const failed = response?.success !== true;
  const settings = response?.success && response.data ? response.data : {};
  const copy = pageCopy(settings);
  const renderSettingValue = (key: string, value: unknown) => {
    if (value === undefined || value === null || value === '') {
      return <span className="muted-text italic">{copy.settingsUnset}</span>;
    }
    switch (typeof value) {
      case 'boolean':
        return (
          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
            value ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
          }`}>
            {value ? copy.settingsOn : copy.settingsOff}
          </span>
        );
      case 'number':
        return <span className="font-mono text-teal-700 dark:text-teal-400">{value}</span>;
      case 'string':
        if (contactNoticeKeys.has(key)) {
          return <span className="whitespace-pre-line text-zinc-900 dark:text-zinc-100">{contactNoticeText(value)}</span>;
        }
        if (key === 'dark_mode' && Object.hasOwn(themeLabels, value)) return themeLabels[value as keyof typeof themeLabels];
        if (key === 'font_family' && Object.hasOwn(fontLabels, value)) return fontLabels[value as keyof typeof fontLabels];
        if (key.endsWith('_color') && /^#[0-9a-f]{6}$/i.test(value)) {
          return (
            <div className="flex items-center space-x-2">
              <div
                className="w-6 h-6 rounded border border-zinc-200 dark:border-zinc-700"
                style={{ backgroundColor: value }}
              ></div>
              <span className="font-mono text-sm">{value}</span>
            </div>
          );
        }
        if ((key.includes('url') || key.includes('link')) && publicLink(value)) {
          return (
            <a
              href={value}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 underline break-all"
            >
              {value}
            </a>
          );
        }
        if (key === 'contact_email') {
          return (
            <a
              href={`mailto:${value}`}
              className="text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 underline"
            >
              {value}
            </a>
          );
        }
        return <span className="text-zinc-900 dark:text-zinc-100">{value}</span>;
      default:
        return <span className="text-zinc-900 dark:text-zinc-100">{String(value)}</span>;
    }
  };
  const groups: Record<string, { title: string; items: { key: string; description: string; value: unknown }[] }> = {
    info: { title: copy.settingsInfo, items: [] },
    contact: { title: copy.settingsContact, items: [] },
    design: { title: copy.settingsDesign, items: [] },
    features: { title: copy.settingsFeatures, items: [] },
  };
  for (const [key, value] of Object.entries(settings)) {
    const field = settingDescriptionKey(key);
    if (!field) continue;
    const group = /^(site_|meta_)/.test(key) ? groups.info
      : /^(contact_|social_)|email|hours/.test(key) ? groups.contact
      : /color|font|mode|animation/.test(key) ? groups.design : groups.features;
    group.items.push({ key, description: copy[field], value });
  }
  const visible = Object.entries(groups).filter(([, group]) => group.items.length > 0);
  return (
    <div className="site-container site-section">
      <header className="max-w-2xl"><p className="section-label">{copy.settingsLabel}</p><h1 className="page-heading mt-5">{copy.settingsTitle}</h1><p className="page-intro mt-6">{copy.settingsIntro}</p></header>
      <div className="mt-12 max-w-4xl space-y-10">
        {visible.map(([id, group]) => {
          return <section key={id} className="surface-card p-6 sm:p-8"><Heading level={2}>{group.title}</Heading><DescriptionList className="mt-6">
            {group.items.map(({ key, value, description }) => <Fragment key={key}>
              <DescriptionTerm><span className="block text-sm text-zinc-700 dark:text-zinc-300">{description}</span><code className="mt-1 block break-all text-xs muted-text">{key}</code></DescriptionTerm>
              <DescriptionDetails className="min-w-0 break-words">{renderSettingValue(key, value)}</DescriptionDetails>
            </Fragment>)}
          </DescriptionList></section>;
        })}
        {failed ? <section role="alert" className="surface-card p-8">
          <p className="muted-text">{copy.settingsLoadFailure}</p>
          <a href="/settings" className="action-secondary mt-4">{copy.settingsReload}</a>
        </section> : visible.length === 0 && <p className="surface-card p-8 muted-text">{copy.settingsEmpty}</p>}
        <p className="border-l-2 border-teal-600 pl-5 text-sm leading-7 muted-text">{copy.settingsNote}</p>
      </div>
    </div>
  );
}
