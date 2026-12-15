'use client';
import { useState, useEffect, useCallback, useRef, type KeyboardEvent } from 'react';
import { useAdmin } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import { DEFAULT_OG_IMAGE_URL, SITE_URL } from '@/lib/site-config';
import toast from 'react-hot-toast';
import { publicAsset, toggleSettings, unsupportedSettings as unsupported } from '@/lib/public-settings';
import type { AdminSettingEntry, AdminSettingsMap } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import { AdminErrorState } from '../components/AdminState';

const settingsTabs = [
  { id: 'general', title: '사이트 기본' },
  { id: 'seo', title: 'SEO 및 메타' },
  { id: 'contact', title: '연락처' },
  { id: 'social', title: '소셜 미디어' },
  { id: 'features', title: '기능 설정' },
  { id: 'design', title: '디자인' },
  { id: 'security', title: '보안' },
  { id: 'other', title: '기타' },
] as const;
type SettingsTab = typeof settingsTabs[number]['id'];

const help: Record<string, string> = {
  site_title: '메뉴, 푸터와 공개 페이지 제목에 사용합니다. 이름을 등록하지 않은 경우 홈에도 표시합니다.',
  site_logo: '정사각형 이미지를 권장합니다. 비우면 기본 로고를 사용합니다.',
  personal_bio: '푸터에만 표시합니다. 비우면 개인정보의 한 줄 소개를 사용합니다.',
  contact_email: '소개, 푸터와 연락처에 표시하는 대표 주소입니다. 비우면 소개와 푸터에 개인정보의 이메일을 표시합니다.',
  og_title: '비우면 홈의 검색 제목을 사용합니다.',
  og_description: '비우면 홈의 검색 설명을 사용합니다.',
  twitter_title: '비우면 홈의 검색 제목을 사용합니다.',
  twitter_description: '비우면 홈의 검색 설명을 사용합니다.',
  seo_title: '홈에 적용합니다. 비우면 사이트 제목을 사용합니다.',
  seo_description: '홈에 적용합니다. 비우면 사이트 설명을 사용합니다.',
  meta_keywords: '키워드는 쉼표로 구분합니다.',
  meta_author: '검색과 공유에 표시할 작성자입니다. 비우면 등록된 프로필 이름을 사용합니다.',
  enable_projects: '홈과 메뉴에서 프로젝트를 표시하고 목록과 상세 페이지를 엽니다.',
  enable_blog: '홈과 메뉴에서 글을 표시하고 목록과 상세 페이지를 엽니다.',
  enable_search: '프로젝트와 블로그 목록에서 검색을 사용할 수 있습니다.',
  contact_form_error_message: '서버의 별도 오류 안내가 없을 때 표시합니다.',
  show_animations: '방문자가 동작 줄이기를 선택한 경우에는 애니메이션이 재생되지 않습니다.',
};
const tabNotes: Partial<Record<SettingsTab, string>> = {
  contact: '비어 있는 입력 안내와 전송 문구에는 기본 문구를 사용합니다. 안내할 이메일과 업무 시간은 입력한 경우에만 표시됩니다.',
  seo: '홈 제목과 설명은 홈에만 적용됩니다. 작성자와 검색 로봇 설정은 공개 페이지에 공통으로 적용됩니다.',
  social: '개인정보에 해당 링크가 비어 있을 때 사용합니다.',
  features: '블로그와 프로젝트 표시는 사이트 화면과 사이트맵에 적용됩니다. 개별 게시물의 공개 상태는 각 관리 화면에서 변경하세요.',
  design: '테마는 방문자의 선택과 기기 설정을 따릅니다. 미지원 항목은 현재 디자인에 적용되지 않습니다.',
  security: '이 화면에서 변경할 수 있는 보안 설정이 없습니다.',
};

function field(description: string, value: string | boolean | number = '', isPublic = true): AdminSettingEntry {
  const type = typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string';
  return { value, type, is_public: isPublic, description, updated_at: '' };
}

const defaults: AdminSettingsMap = {
  site_title: field('사이트 제목'),
  site_description: field('사이트 설명'),
  site_logo: field('사이트 로고 URL'),
  favicon: field('파비콘 URL'),
  personal_bio: field('푸터 소개 문구'),
  meta_keywords: field('메타 키워드'),
  meta_author: field('메타 작성자'),
  seo_title: field('SEO 페이지 제목'),
  seo_description: field('SEO 메타 설명'),
  og_title: field('Open Graph 제목'),
  og_description: field('Open Graph 설명'),
  og_image: field('Open Graph 이미지 URL'),
  og_alt: field('Open Graph 이미지 대체 텍스트'),
  twitter_title: field('Twitter 카드 제목'),
  twitter_description: field('Twitter 카드 설명'),
  twitter_username: field('Twitter 사용자명'),
  google_verification: field('Google Search Console 인증 코드'),
  robots_index: field('검색엔진 인덱싱 허용', true),
  robots_follow: field('검색엔진 링크 팔로우 허용', true),
  canonical_url: field('정규 URL (Canonical URL)'),
  contact_description: field('연락처 페이지 안내 문구'),
  contact_email: field('연락처 이메일'),
  business_hours: field('업무 시간'),
  contact_form_name_placeholder: field('이름 입력 안내'),
  contact_form_email_placeholder: field('이메일 입력 안내'),
  contact_form_subject_placeholder: field('제목 입력 안내'),
  contact_form_message_placeholder: field('메시지 입력 안내'),
  contact_form_submit_text: field('전송 버튼 문구'),
  contact_form_success_message: field('전송 성공 메시지'),
  contact_form_error_message: field('전송 실패 메시지'),
  github_url: field('GitHub URL'),
  linkedin_url: field('LinkedIn URL'),
  social_twitter: field('Twitter URL'),
  social_instagram: field('Instagram URL'),
  enable_blog: field('블로그 기능 활성화', true),
  enable_projects: field('프로젝트 기능 활성화', true),
  enable_contact_form: field('연락처 폼 활성화', true),
  enable_comments: field('댓글 기능 활성화', false),
  maintenance_mode: field('유지보수 모드', false, false),
  primary_color: field('주 색상'),
  secondary_color: field('보조 색상'),
  font_family: field('폰트 패밀리'),
  dark_mode: field('다크 모드 기본값', false),
  show_animations: field('애니메이션 표시', true),
  posts_per_page: field('페이지당 포스트 수', 6),
  projects_per_page: field('페이지당 프로젝트 수', 6),
  enable_search: field('검색 기능 활성화', true),
  enable_rss: field('RSS 피드 활성화', false),
};

const placeholders: Record<string, string> = {
  site_title: '포트폴리오',
  site_description: '비우면 한 줄 소개 사용',
  personal_bio: '개인정보의 한 줄 소개 사용',
  seo_title: '사이트 제목 사용',
  seo_description: '사이트 설명 사용',
  og_title: '홈 검색 제목 사용',
  og_description: '홈 검색 설명 사용',
  og_image: DEFAULT_OG_IMAGE_URL,
  og_alt: '사이트 제목 사용',
  twitter_title: '홈 검색 제목 사용',
  twitter_description: '홈 검색 설명 사용',
  canonical_url: SITE_URL,
  contact_form_submit_text: '메시지 보내기',
};

function settingError(key: string, value: AdminSettingEntry['value']) {
  if (key === 'posts_per_page' || key === 'projects_per_page') {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 50) return '1부터 50까지의 정수를 입력해 주세요.';
  }
  if (key === 'contact_email' && typeof value === 'string' && value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    return '이메일 주소를 확인해 주세요.';
  }
  if (typeof value === 'string' && value.trim() && ['site_logo', 'favicon', 'og_image', 'canonical_url'].includes(key) && !publicAsset(value)) {
    return 'HTTPS 주소 또는 /로 시작하는 사이트 경로를 입력해 주세요.';
  }
}

/**
 * @description 사이트 전역 설정을 관리하는 관리자 페이지입니다.
 * @returns {JSX.Element} 설정 관리 페이지 컴포넌트.
 */
export default function SettingsPage() {
  const { isAuthenticated } = useAdmin();
  const [settings, setSettings] = useState<AdminSettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [savedSettings, setSavedSettings] = useState<AdminSettingsMap>({});
  const changedKeys = Object.keys(settings).filter(key => !Object.is(settings[key].value, savedSettings[key]?.value));
  const savingRef = useRef(false);
  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const response = await authApi.get<AdminSettingsMap>('/admin/settings');
      ensureApiSuccess(response, '설정을 불러오는데 실패했습니다.');
      const initial = { ...defaults, ...response.data };
      setSettings(initial);
      setSavedSettings(initial);
    } catch (error) {
      const errorMessage = getErrorMessage(error, '설정을 불러오는데 실패했습니다.');
      setLoadError(errorMessage);
      setSettings({});
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (isAuthenticated) {
      fetchSettings();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, fetchSettings]);
  function handleSettingChange(key: string, value: AdminSettingEntry['value']) {
    if (unsupported.has(key)) return;
    setSettings(previous => ({ ...previous, [key]: { ...previous[key], value } }));
  }

  const handleSave = async () => {
    if (savingRef.current || !changedKeys.length) return;
    const invalid = changedKeys.find(key => settingError(key, settings[key].value));
    if (invalid) {
      const tabIndex = settingsTabs.findIndex(tab => Object.hasOwn(getTabSettings(tab.id), invalid));
      if (tabIndex >= 0) {
        setActiveTab(settingsTabs[tabIndex].id);
        tabRefs.current[tabIndex]?.focus();
      }
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const changes = Object.fromEntries(changedKeys.map(key => {
        const { value, type, is_public, description } = settings[key];
        return [key, { value, type, is_public: is_public ?? undefined, description }];
      }));
      const response = await authApi.put('/admin/settings', { settings: changes });
      ensureApiSuccess(response, '설정 저장에 실패했습니다.');
      setSavedSettings(settings);
      toast.success(`${changedKeys.length}개 설정을 저장했습니다.`);
    } catch (error) {
      toast.error(getErrorMessage(error, '설정 저장에 실패했습니다.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  function renderSettingInput(key: string, setting: AdminSettingEntry) {
    const id = 'setting-' + key;
    const invalid = changedKeys.includes(key) && settingError(key, setting.value);
    const description = [help[key] && id + '-help', invalid && id + '-error'].filter(Boolean).join(' ') || undefined;
    const props = { id, disabled: unsupported.has(key), 'aria-describedby': description, 'aria-invalid': Boolean(invalid) };
    if (setting.type === 'boolean' || toggleSettings.has(key)) {
      return <input {...props} type="checkbox" className="size-5 shrink-0 rounded"
        checked={setting.value === true || setting.value === 'true' || setting.value === 1 || setting.value === '1'}
        onChange={event => handleSettingChange(key, setting.type === 'string' ? String(event.target.checked) : event.target.checked)} />;
    }
    if (setting.type === 'number' || key === 'posts_per_page' || key === 'projects_per_page') {
      return <input {...props} type="number" className="field-input w-24" min={1} max={50} step={1} required
        value={String(setting.value ?? '') === '' ? '' : Number(setting.value)}
        onChange={event => handleSettingChange(key, event.target.value === '' ? '' : Number(event.target.value))} />;
    }
    if (setting.type === 'json') {
      return <textarea {...props} rows={3} className="field-input"
        value={typeof setting.value === 'string' ? setting.value : JSON.stringify(setting.value, null, 2)}
        onChange={event => {
          try { handleSettingChange(key, JSON.parse(event.target.value)); }
          catch { handleSettingChange(key, event.target.value); }
        }} />;
    }
    return <input {...props} type={key === 'contact_email' ? 'email' : 'text'} className="field-input"
      placeholder={placeholders[key]}
      value={String(setting.value ?? '')} onChange={event => handleSettingChange(key, event.target.value)} />;
  }

  const getTabSettings = (tabName: string) => {
    const tabGroups: { [key: string]: string[] } = {
      general: ['site_title', 'site_description', 'site_logo', 'favicon', 'personal_bio'],
      seo: ['meta_keywords', 'meta_author', 'seo_title', 'seo_description', 'og_title', 'og_description', 'og_image', 'og_alt', 'twitter_title', 'twitter_description', 'twitter_username', 'google_verification', 'robots_index', 'robots_follow', 'canonical_url'],
      contact: ['contact_description', 'contact_email', 'contact_phone', 'contact_address', 'business_hours', 'contact_form_name_placeholder', 'contact_form_email_placeholder', 'contact_form_subject_placeholder', 'contact_form_message_placeholder', 'contact_form_submit_text', 'contact_form_success_message', 'contact_form_error_message'],
      social: [settings.social_github ? 'social_github' : 'github_url', settings.social_linkedin ? 'social_linkedin' : 'linkedin_url', 'social_twitter', 'social_instagram'],
      features: ['enable_blog', 'enable_projects', 'enable_contact_form', 'enable_comments', 'maintenance_mode'],
      design: ['primary_color', 'secondary_color', 'font_family', 'dark_mode', 'show_animations'],
      security: ['max_login_attempts', 'session_timeout', 'enable_2fa', 'allowed_file_types'],
      other: ['posts_per_page', 'projects_per_page', 'enable_search', 'enable_rss']
    };
    const tabSettings: { [key: string]: AdminSettingEntry } = {};
    const keys = tabGroups[tabName] || [];
    keys.forEach(key => {
      if (settings?.[key]) {
        tabSettings[key] = settings[key];
      }
    });
    return tabSettings;
  };
  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = settingsTabs.length;
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft': nextIndex = (index + count - 1) % count; break;
      case 'ArrowRight': nextIndex = (index + 1) % count; break;
      case 'Home': nextIndex = 0; break;
      case 'End': nextIndex = count - 1; break;
      default: return;
    }
    event.preventDefault();
    setActiveTab(settingsTabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };
  if (!isAuthenticated) {
    return <section className="py-10 text-center">
      <h1 className="text-2xl font-semibold">접근 권한이 없습니다</h1>
      <p className="muted-text mt-3">로그인이 필요합니다.</p>
    </section>;
  }
  if (loading) return <p role="status" className="muted-text py-10 text-center">설정을 불러오는 중입니다.</p>;
  if (loadError) return <AdminErrorState title="설정을 불러오지 못했습니다" description={loadError} onRetry={fetchSettings} />;

  const currentSettings = Object.entries(getTabSettings(activeTab));
  const hasChanges = changedKeys.length > 0;
  return (
    <section className="admin-section">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">사이트 설정</h1>
        <p className="muted-text mt-2 text-sm leading-6">탭을 옮겨도 입력한 내용은 유지됩니다. 저장하면 변경한 설정이 한 번에 반영됩니다.</p>
      </header>
      <div className="overflow-x-auto border-b border-zinc-200 dark:border-zinc-700">
        <div role="tablist" aria-label="설정 분류" className="flex min-w-max gap-1">
          {settingsTabs.map(({ id, title }, index) => (
            <button
              key={id}
              ref={element => { tabRefs.current[index] = element; }}
              type="button"
              role="tab"
              id={`settings-tab-${id}`}
              aria-controls={`settings-panel-${id}`}
              aria-selected={activeTab === id}
              tabIndex={activeTab === id ? 0 : -1}
              onClick={event => {
                setActiveTab(id);
                event?.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
              }}
              onKeyDown={event => handleTabKeyDown(event, index)}
              className="min-h-11 whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-medium muted-text hover:bg-zinc-50 focus-visible:-outline-offset-4 aria-selected:border-teal-700 aria-selected:font-semibold aria-selected:text-teal-700 dark:hover:bg-zinc-800 dark:aria-selected:border-teal-300 dark:aria-selected:text-teal-300"
            >
              {title}
              {changedKeys.some(key => Object.hasOwn(getTabSettings(id), key)) &&
                <span aria-hidden="true" className="ml-1.5 inline-block size-1.5 rounded-full bg-amber-500 align-middle" />}
            </button>
          ))}
        </div>
      </div>
      <form noValidate onSubmit={event => { event.preventDefault(); void handleSave(); }}>
        {settingsTabs.map(({ id }) => (
          <div key={id} role="tabpanel" id={`settings-panel-${id}`} aria-labelledby={`settings-tab-${id}`}
            hidden={activeTab !== id} tabIndex={activeTab === id && currentSettings.every(([key]) => unsupported.has(key)) ? 0 : undefined}>
            {activeTab === id && <>
              {tabNotes[id] && <p className="muted-text mt-5 rounded-xl bg-zinc-50 px-4 py-3 text-sm leading-6 dark:bg-zinc-800">{tabNotes[id]}</p>}
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {currentSettings.map(([key, setting]) => {
                  const changed = changedKeys.includes(key);
                  const error = changed && settingError(key, setting.value);
                  const short = setting.type === 'boolean' || setting.type === 'number' || toggleSettings.has(key)
                    || key === 'posts_per_page' || key === 'projects_per_page';
                  const disabled = unsupported.has(key);
                  return (
                    <div key={key} className={`grid min-w-0 gap-x-6 gap-y-2.5 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-center ${short ? 'grid-cols-[minmax(0,1fr)_auto] items-center' : ''}`}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <label htmlFor={`setting-${key}`} className="text-sm font-semibold">
                            {key === 'personal_bio' ? '푸터 소개 문구' : setting.description || defaults[key]?.description || key}
                          </label>
                          {disabled ? <span className="tag">미지원</span> :
                            <span className="muted-text text-xs">{setting.is_public ? '공개' : '비공개'}</span>}
                          {changed && <span className="text-xs font-medium text-amber-800 dark:text-amber-300">변경됨</span>}
                        </div>
                        {help[key] && <p id={`setting-${key}-help`} className="muted-text mt-1.5 text-xs leading-5">{help[key]}</p>}
                      </div>
                      <div className={`min-w-0 ${short ? 'justify-self-end' : ''}`}>
                        {renderSettingInput(key, setting)}
                        {error && <p id={`setting-${key}-error`} role="alert" className="mt-1.5 max-w-28 text-sm text-red-700 dark:text-red-300">{error}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>}
          </div>
        ))}
        <div className="admin-form-actions">
          <p role="status" className="muted-text text-sm">{hasChanges ? `${changedKeys.length}개 설정 변경됨` : '변경된 설정이 없습니다.'}</p>
          <div className="flex flex-wrap gap-2">
            {hasChanges && <button type="button" className="action-secondary" disabled={saving} onClick={() => setSettings(savedSettings)}>변경 취소</button>}
            <button type="submit" className="action-primary" disabled={saving || !hasChanges}>
              {saving ? '저장 중…' : '설정 저장'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
