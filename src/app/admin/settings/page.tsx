'use client';
import { useState, useEffect, useCallback, useRef, type KeyboardEvent } from 'react';
import { useAdmin } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import { DEFAULT_OG_IMAGE_URL, SITE_URL } from '@/lib/site-config';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { contactDefaults, defaultCopy, defaultLimits } from '@/lib/site-content';
import { canonicalOrigin, contactNoticeKeys, contactNoticeText, fontLabels, publicAsset, themeLabels, toggleSettings } from '@/lib/public-settings';
import SocialLinksPanel from './SocialLinksPanel';
import TwoFactorPanel from './TwoFactorPanel';
import type { AdminSettingEntry, AdminSettingsMap } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import ImageField from '../components/ImageField';
import { guardUploads, uploadsReady } from '../components/media-upload';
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
  canonical_scope: '전체 적용 시 HTTPS 도메인만 입력하세요. 상세 페이지, RSS와 사이트맵에 같은 도메인을 사용합니다.',
  rss_item_limit: 'RSS에 실을 최근 공개 글 개수입니다. 1~50편 사이로 설정하세요.',
  upload_max_mib: '새로 등록하는 이미지 한 장의 최대 용량입니다. 외부 이미지 가져오기에도 적용됩니다.',
  og_image: '글이나 프로젝트에 대표 이미지가 없을 때 사용합니다. 이 칸을 비우면 공개 사이트 이름이 들어간 기본 공유 이미지가 표시됩니다.',
  site_title: '메뉴, 푸터와 공개 페이지 제목에 사용합니다. 이름을 등록하지 않은 경우 홈에도 표시합니다.',
  site_logo: '정사각형 이미지를 권장합니다. 비우면 기본 로고를 사용합니다.',
  personal_bio: '사이트 콘텐츠에 별도의 푸터 소개를 입력하지 않았을 때 사용합니다. 둘 다 비우면 개인정보의 한 줄 소개를 사용합니다.',
  contact_email: '소개, 푸터와 연락처에 표시하는 대표 주소입니다. 비우거나 비공개로 바꾸면 세 곳에서 모두 숨깁니다.',
  og_title: '비우면 홈의 검색 제목을 사용합니다.',
  og_description: '비우면 홈의 검색 설명을 사용합니다.',
  twitter_title: '비우면 홈의 검색 제목을 사용합니다.',
  twitter_description: '비우면 홈의 검색 설명을 사용합니다.',
  seo_title: '홈에 적용합니다. 비우면 사이트 제목을 사용합니다.',
  seo_description: '홈에 적용합니다. 비우면 사이트 설명을 사용합니다.',
  meta_keywords: '키워드는 쉼표로 구분합니다.',
  meta_author: '검색과 공유에 표시할 작성자입니다. 비우면 등록된 프로필 이름을 사용합니다.',
  enable_projects: '끄면 홈과 메뉴에서 프로젝트가 사라지고 공개 목록과 상세 API에서도 숨깁니다. 발행 상태는 유지됩니다.',
  enable_blog: '끄면 홈과 메뉴에서 글이 사라지고 공개 목록과 상세 API, 댓글, RSS에서도 숨깁니다. 발행 상태는 유지됩니다.',
  enable_search: '프로젝트와 블로그 목록에서 검색을 사용할 수 있습니다.',
  contact_form_success_message: '문의가 접수되면 표시합니다. Enter 키로 줄을 바꿀 수 있습니다.',
  contact_form_error_message: '서버의 별도 오류 안내가 없을 때 표시합니다. Enter 키로 줄을 바꿀 수 있습니다.',
  contact_phone: '공개하면 소개와 연락처에 표시합니다.',
  contact_address: '공개하면 연락처 페이지에 표시합니다. 상세 주소 등 민감한 정보는 제외해 주세요.',
  enable_comments: '‘공개’와 ‘사용’을 모두 선택하면 댓글을 받습니다. 댓글 관리에서 승인한 내용만 방문자에게 보입니다.',
  enable_rss: '블로그를 켜고 ‘공개’와 ‘사용’을 모두 선택하면 /rss.xml에서 설정한 개수만큼 최근 글을 제공합니다.',
  maintenance_mode: '방문자에게 점검 안내를 표시합니다. 관리자 로그인과 설정 변경은 계속 가능합니다.',
  primary_color: '주요 버튼과 강조 요소에 사용합니다. 비우면 기본 색상으로 돌아갑니다.',
  secondary_color: '보조 강조와 장식에 사용합니다. 비우면 기본 색상으로 돌아갑니다.',
  font_family: '공개 사이트의 본문과 제목에 사용합니다.',
  dark_mode: '방문자가 직접 고른 테마가 있으면 그 선택을 우선합니다.',
  max_login_attempts: '계정별 연속 실패 3~10회에 30분간 잠급니다. IP별 요청 제한도 별도로 적용됩니다.',
  session_timeout: '로그인 시점부터 5~720분으로 제한합니다. 0이면 기존 토큰 만료 정책을 유지합니다. 현재 세션에도 적용됩니다.',
  allowed_file_types: '새로 업로드할 수 있는 이미지 형식을 하나 이상 선택하세요. 기존 이미지는 유지됩니다.',
  show_animations: '방문자가 동작 줄이기를 선택한 경우에는 애니메이션이 재생되지 않습니다.',
};
const tabNotes: Partial<Record<SettingsTab, string>> = {
  contact: '비어 있는 입력 안내와 전송 문구에는 기본 문구를 사용합니다. 안내할 이메일과 업무 시간은 입력한 경우에만 표시됩니다.',
  seo: '홈 제목과 설명은 홈에만 적용됩니다. 작성자와 검색 로봇 설정은 공개 페이지에 공통으로 적용됩니다.',
  social: '소개와 푸터에는 공개한 링크를 순서대로 표시합니다. GitHub라는 이름으로 등록한 첫 공개 링크는 홈과 프로젝트에서도 사용합니다.',
  features: '블로그와 프로젝트 표시는 사이트 화면과 사이트맵에 적용됩니다. 개별 게시물의 공개 상태는 각 관리 화면에서 변경하세요.',
  design: '공개한 디자인만 방문자에게 적용됩니다. 관리자 화면은 기본 디자인을 유지합니다.',
  security: '로그인과 업로드 정책은 모든 관리자에게 적용됩니다. 아래 2단계 인증은 내 계정에서만 별도로 등록합니다.',
};

const behaviorFlags = new Set(['enable_blog', 'enable_projects', 'enable_search', 'show_animations', 'robots_index', 'robots_follow', 'enable_contact_form']);
const privateOnly = new Set(['maintenance_mode', 'max_login_attempts', 'session_timeout', 'allowed_file_types', 'upload_max_mib']);
const imageTypes = { jpeg: 'JPG · JPEG', png: 'PNG', gif: 'GIF', webp: 'WebP' };
const isVisible = (entry?: AdminSettingEntry) => entry?.is_public === true || entry?.is_public === 1;

function field(description: string, value: string | boolean | number | string[] = '', isPublic = true): AdminSettingEntry {
  const type = Array.isArray(value) ? 'json' : typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string';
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
  canonical_scope: field('정규 URL 적용 범위', 'home'),
  rss_item_limit: field('RSS 글 개수', defaultLimits.rss_item_limit),
  upload_max_mib: field('이미지 최대 용량 (MiB)', 20, false),
  canonical_url: field('정규 URL (Canonical URL)'),
  contact_description: field('연락처 페이지 안내 문구'),
  contact_email: field('연락처 이메일'),
  contact_phone: field('전화번호', '', false),
  contact_address: field('주소', '', false),
  business_hours: field('업무 시간'),
  contact_form_name_placeholder: field('이름 입력 안내'),
  contact_form_email_placeholder: field('이메일 입력 안내'),
  contact_form_subject_placeholder: field('제목 입력 안내'),
  contact_form_message_placeholder: field('메시지 입력 안내'),
  contact_form_submit_text: field('전송 버튼 문구'),
  contact_form_success_message: field('전송 성공 메시지'),
  contact_form_error_message: field('전송 실패 메시지'),
  enable_blog: field('블로그 기능 활성화', true),
  enable_projects: field('프로젝트 기능 활성화', true),
  enable_contact_form: field('연락처 폼 활성화', true),
  enable_comments: field('댓글 기능 활성화', false),
  maintenance_mode: field('사이트 점검 모드', false, false),
  max_login_attempts: field('로그인 실패 허용 횟수', 5, false),
  session_timeout: field('세션 최대 시간(분)', 0, false),
  allowed_file_types: field('허용할 이미지 형식', Object.keys(imageTypes), false),
  primary_color: field('주 색상'),
  secondary_color: field('보조 색상'),
  font_family: field('기본 글꼴', 'system'),
  dark_mode: field('기본 화면 모드', 'system'),
  show_animations: field('애니메이션 표시', true),
  posts_per_page: field('페이지당 포스트 수', 6),
  projects_per_page: field('페이지당 프로젝트 수', 6),
  enable_search: field('검색 기능 활성화', true),
  enable_rss: field('RSS 피드 활성화', false),
};

const placeholders: Record<string, string> = {
  site_title: defaultCopy.siteName,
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
  ...contactDefaults,
};

function previousValue(entry: AdminSettingEntry) {
  const { value } = entry;
  if (typeof value === 'boolean') return value ? '켬' : '끔';
  if (value === null || value === '') return '비어 있음';
  if (Array.isArray(value)) return value.join(', ') || '선택 없음';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function settingError(key: string, value: AdminSettingEntry['value'], maxUpload: number) {
  if (key === 'upload_max_mib' && (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > maxUpload)) {
    return '1~' + maxUpload + 'MiB 사이의 정수로 입력해 주세요.';
  }
  if (key === 'max_login_attempts' && (typeof value !== 'number' || !Number.isInteger(value) || value < 3 || value > 10)) return '3~10회로 입력해 주세요.';
  if (key === 'session_timeout' && value !== 0 && (typeof value !== 'number' || !Number.isInteger(value) || value < 5 || value > 720)) return '0 또는 5~720분을 입력해 주세요.';
  if (key === 'allowed_file_types' && (!Array.isArray(value) || value.length === 0)) return '형식을 하나 이상 선택해 주세요.';
  if (typeof value === 'string' && value.trim()) {
    if (key.endsWith('_color') && !/^#[0-9a-f]{6}$/i.test(value.trim())) return '#과 여섯 자리 색상 코드를 입력해 주세요.';
    if (key === 'contact_phone' && !/^(?=.*\d)[+\d(). -]{3,40}$/.test(value.trim())) return '전화번호 형식을 확인해 주세요.';
    if (key === 'contact_address' && value.trim().length > 200) return '주소는 200자 이내로 입력해 주세요.';
  }
  if (key === 'posts_per_page' || key === 'projects_per_page' || key === 'rss_item_limit') {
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
  const [maxUpload, setMaxUpload] = useState(50);
  const [settings, setSettings] = useState<AdminSettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  useEffect(() => {
    const selectTab = () => {
      const tab = settingsTabs.find(item => window.location.hash === '#' + item.id);
      if (tab) setActiveTab(tab.id);
    };
    selectTab();
    window.addEventListener('hashchange', selectTab);
    return () => window.removeEventListener('hashchange', selectTab);
  }, []);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [tabDirection, setTabDirection] = useState('');
  const measureTabs = useCallback((list: HTMLDivElement | null) => {
    const viewport = list?.parentElement;
    if (!list || !viewport) return;
    const update = () => {
      const left = viewport.scrollLeft > 1;
      const right = viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 1;
      setTabDirection(left && right ? '↔' : left ? '←' : right ? '→' : '');
    };
    const observer = new ResizeObserver(update);
    viewport.addEventListener('scroll', update, { passive: true });
    observer.observe(viewport);
    observer.observe(list);
    return () => {
      viewport.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);
  const [inactiveSettings, setInactiveSettings] = useState<AdminSettingsMap>({});
  const [savedSettings, setSavedSettings] = useState<AdminSettingsMap>({});
  const changedKeys = Object.keys(settings).filter(key => {
    const current = settings[key];
    const saved = savedSettings[key];
    return isVisible(current) !== isVisible(saved) || (Array.isArray(current.value)
      ? JSON.stringify(current.value) !== JSON.stringify(saved?.value)
      : !Object.is(current.value, saved?.value));
  });
  const savingRef = useRef(false);
  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const response = await authApi.get<AdminSettingsMap>('/admin/settings', { defaults: 1 });
      const policy = (response as { defaults?: { uploadCeiling: number; upload_max_mib: number } }).defaults;
      setMaxUpload(policy?.uploadCeiling ?? 50);
      ensureApiSuccess(response, '설정을 불러오는데 실패했습니다.');
      const entries = Object.entries(response.data ?? {});
      const initial = { ...defaults, ...Object.fromEntries(entries.filter(([, entry]) => !entry.inactive)) };
      if (policy && !response.data?.upload_max_mib) initial.upload_max_mib = { ...defaults.upload_max_mib, value: policy.upload_max_mib };
      const inactive = Object.fromEntries(entries.filter(([, entry]) => entry.inactive));
      for (const [key, entry] of Object.entries(inactive)) {
        if (Object.hasOwn(defaults, key) && !isVisible(entry)) {
          initial[key] = { ...defaults[key], is_public: false };
        }
      }
      setInactiveSettings(inactive);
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
    setSettings(previous => ({ ...previous, [key]: { ...previous[key], value } }));
  }

  const handleSave = async () => {
    if (savingRef.current || !changedKeys.length) return;
    if (changedKeys.some(key => key === 'canonical_url' || key === 'canonical_scope') &&
        settings.canonical_scope.value === 'site' && isVisible(settings.canonical_scope) &&
        publicAsset(settings.canonical_url.value) && !canonicalOrigin(settings.canonical_url.value)) {
      setActiveTab('seo');
      toast.error('전체 적용 시 경로가 없는 HTTPS 도메인을 입력해 주세요.');
      return;
    }
    const invalid = changedKeys.find(key => settingError(key, settings[key].value, maxUpload));
    if (invalid) {
      const tabIndex = settingsTabs.findIndex(tab => Object.hasOwn(getTabSettings(tab.id), invalid));
      if (tabIndex >= 0) {
        setActiveTab(settingsTabs[tabIndex].id);
        tabRefs.current[tabIndex]?.focus();
      }
      return;
    }
    if (changedKeys.includes('maintenance_mode') && settings.maintenance_mode.value &&
      !window.confirm('저장하면 방문자에게 점검 안내가 표시됩니다. 사이트 점검을 시작할까요?')) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const changes = Object.fromEntries(changedKeys.map(key => {
        const { value, type, is_public, description } = settings[key];
        const visible = behaviorFlags.has(key) ? true : privateOnly.has(key) ? false : is_public ?? undefined;
        return [key, { value, type, is_public: visible, description, revision: savedSettings[key]?.revision ?? null }];
      }));
      const response = await authApi.put<{ images?: Record<string, string>; revisions?: Record<string, string> }>('/admin/settings', { settings: changes });
      ensureApiSuccess(response, '설정 저장에 실패했습니다.');
      const images = Object.entries(response.data?.images ?? {});
      const stored = { ...savedSettings };
      for (const key of changedKeys) stored[key] = settings[key];
      for (const [key, url] of images) stored[key] = { ...settings[key], value: url };
      for (const [key, revision] of Object.entries(response.data?.revisions ?? {})) stored[key] = { ...stored[key], revision };
      setSavedSettings(stored);
      if (images.length) setSettings(previous => {
        const next = { ...previous };
        for (const [key, url] of images) {
          if (previous[key]?.value === settings[key]?.value) next[key] = { ...previous[key], value: url };
        }
        return next;
      });
      setInactiveSettings(previous => Object.fromEntries(
        Object.entries(previous).filter(([key]) => !changedKeys.includes(key))
      ));
      toast.success(`${changedKeys.length}개 설정을 저장했습니다.`, { id: 'settings-save', position: 'top-center' });
    } catch (error) {
      toast.error(getErrorMessage(error, '설정 저장에 실패했습니다.'), { id: 'settings-save', position: 'top-center' });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  function renderSettingInput(key: string, setting: AdminSettingEntry) {
    const id = 'setting-' + key;
    const invalid = changedKeys.includes(key) && settingError(key, setting.value, maxUpload);
    const description = [help[key] && id + '-help', invalid && id + '-error'].filter(Boolean).join(' ') || undefined;
    const props = { id, 'aria-describedby': description, 'aria-invalid': Boolean(invalid) };
    if (['site_logo', 'favicon', 'og_image'].includes(key)) {
      return <ImageField {...props} placeholder={placeholders[key]} hideLabel label={defaults[key].description || key} disabled={saving}
        value={String(setting.value || '')} onChange={url => handleSettingChange(key, url)} />;
    }
    if (contactNoticeKeys.has(key)) {
      return <textarea {...props} rows={3} className="field-input resize-y"
        value={contactNoticeText(setting.value)}
        onChange={event => handleSettingChange(key, contactNoticeText(event.target.value))} />;
    }
    if (key === 'allowed_file_types') {
      const selected = Array.isArray(setting.value) ? setting.value : [];
      return <div {...props} role="group" aria-labelledby={id + '-label'} className="flex flex-wrap gap-2">
        {Object.entries(imageTypes).map(([format, label]) => (
          <label key={format} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 text-sm dark:border-zinc-700">
            <input type="checkbox" checked={selected.includes(format)} onChange={event => {
              const next = Object.keys(imageTypes).filter(type => type === format ? event.target.checked : selected.includes(type));
              handleSettingChange(key, next);
            }} />{label}
          </label>
        ))}
      </div>;
    }
    if (key === 'canonical_scope') {
      return <select {...props} className="field-input" value={String(setting.value)}
        onChange={event => handleSettingChange(key, event.target.value)}>
        <option value="home">홈에만 적용</option>
        <option value="site">사이트 전체에 적용</option>
      </select>;
    }
    if (key === 'font_family' || key === 'dark_mode') {
      const options = key === 'font_family' ? fontLabels : themeLabels;
      return <select {...props} className="field-input" value={String(setting.value)}
        onChange={event => handleSettingChange(key, event.target.value)}>
        {Object.entries(options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>;
    }
    if (key.endsWith('_color')) {
      const color = String(setting.value ?? '');
      return <div className="flex items-center gap-2">
        <input type="color" aria-label={setting.description + ' 선택'} className="size-11 shrink-0 cursor-pointer rounded-lg"
          value={/^#[0-9a-f]{6}$/i.test(color) ? color : key === 'primary_color' ? '#0f766e' : '#e8ab54'}
          onChange={event => handleSettingChange(key, event.target.value)} />
        <input {...props} type="text" className="field-input min-w-0 font-mono" value={color} maxLength={7}
          placeholder="기본 색상" onChange={event => handleSettingChange(key, event.target.value)} />
        {color && <button type="button" className="action-secondary shrink-0" onClick={() => handleSettingChange(key, '')}>기본값</button>}
      </div>;
    }
    if (setting.type === 'boolean' || toggleSettings.has(key)) {
      const enabled = setting.value === true || setting.value === 'true' || setting.value === 1 || setting.value === '1';
      return <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input {...props} type="checkbox" className="size-5 shrink-0 rounded" aria-labelledby={id + '-label'}
          checked={enabled}
          onChange={event => handleSettingChange(key, setting.type === 'string' ? String(event.target.checked) : event.target.checked)} />
        <span aria-hidden="true">{enabled ? '사용' : '사용 안 함'}</span>
      </label>;
    }
    if (setting.type === 'number' || key === 'posts_per_page' || key === 'projects_per_page') {
      const [min, max] = key === 'max_login_attempts' ? [3, 10] : key === 'session_timeout' ? [0, 720] : [1, key === 'upload_max_mib' ? maxUpload : 50];
      return <input {...props} type="number" className="field-input max-w-28" min={min} max={max} step={1} required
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
    return <input {...props} type={key === 'contact_email' ? 'email' : key === 'contact_phone' ? 'tel' : 'text'} className="field-input"
      maxLength={key === 'contact_phone' ? 40 : key === 'contact_address' ? 200 : undefined}
      placeholder={placeholders[key]}
      value={String(setting.value ?? '')} onChange={event => handleSettingChange(key, event.target.value)} />;
  }

  const getTabSettings = (tabName: string) => {
    const tabGroups: { [key: string]: string[] } = {
      general: ['site_title', 'site_description', 'site_logo', 'favicon', 'personal_bio'],
      seo: ['meta_keywords', 'meta_author', 'seo_title', 'seo_description', 'og_title', 'og_description', 'og_image', 'og_alt', 'twitter_title', 'twitter_description', 'twitter_username', 'google_verification', 'robots_index', 'robots_follow', 'canonical_url', 'canonical_scope'],
      contact: ['contact_description', 'contact_email', 'contact_phone', 'contact_address', 'business_hours', 'contact_form_name_placeholder', 'contact_form_email_placeholder', 'contact_form_subject_placeholder', 'contact_form_message_placeholder', 'contact_form_submit_text', 'contact_form_success_message', 'contact_form_error_message'],
      social: [],
      features: ['enable_blog', 'enable_projects', 'enable_contact_form', 'enable_comments', 'maintenance_mode'],
      design: ['primary_color', 'secondary_color', 'font_family', 'dark_mode', 'show_animations'],
      security: ['max_login_attempts', 'session_timeout', 'allowed_file_types', 'upload_max_mib'],
      other: ['posts_per_page', 'projects_per_page', 'enable_search', 'enable_rss', 'rss_item_limit']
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
    if (!uploadsReady(form.current)) return;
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
  if (loadError) return <><AdminErrorState title="설정을 불러오지 못했습니다" description={loadError} onRetry={fetchSettings} /><TwoFactorPanel /></>;

  const currentSettings = Object.entries(getTabSettings(activeTab));
  const hasChanges = changedKeys.length > 0;
  return (
    <section className="admin-section">
      <header className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">사이트 설정</h1>
          <Link href="/admin/content" className="action-secondary">사이트 콘텐츠 관리 →</Link>
        </div>
        <p className="muted-text mt-2 text-sm leading-6">‘공개’로 저장한 값은 방문자에게 보입니다. ‘비공개’로 저장하면 사이트에는 기본값이 적용됩니다. 탭을 옮겨도 수정 내용은 유지됩니다.</p>
      </header>
      {tabDirection && (
        <p id="settings-tabs-hint" className="muted-text mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="tabular-nums">분류 {settingsTabs.findIndex(tab => tab.id === activeTab) + 1} / {settingsTabs.length}</span>
          <span>옆으로 밀어 다른 분류 보기 <span aria-hidden="true">{tabDirection}</span></span>
        </p>
      )}
      <div className="overflow-x-auto border-b border-zinc-200 dark:border-zinc-700">
        <div ref={measureTabs} role="tablist" aria-label="설정 분류" aria-describedby={tabDirection ? 'settings-tabs-hint' : undefined} className="flex min-w-max gap-1">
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
                if (!uploadsReady(form.current)) return;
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
      <form ref={form} noValidate onSubmitCapture={guardUploads} onSubmit={event => { event.preventDefault(); void handleSave(); }}>
        {settingsTabs.map(({ id }) => (
          <div key={id} role="tabpanel" id={`settings-panel-${id}`} aria-labelledby={`settings-tab-${id}`}
            hidden={activeTab !== id}>
            {activeTab === id && <>
              {tabNotes[id] && <p className="muted-text mt-5 rounded-xl bg-zinc-50 px-4 py-3 text-sm leading-6 dark:bg-zinc-800">{tabNotes[id]}</p>}
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {currentSettings.map(([key, setting]) => {
                  const changed = changedKeys.includes(key);
                  const error = changed && settingError(key, setting.value, maxUpload);
                  const short = setting.type === 'boolean' || setting.type === 'number' || toggleSettings.has(key)
                    || key === 'posts_per_page' || key === 'projects_per_page';
                  const title = key === 'personal_bio' ? '푸터 소개 문구' : setting.description || defaults[key]?.description || key;
                  return (
                    <div key={key} className={`grid min-w-0 gap-x-6 gap-y-2.5 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-center ${short ? 'grid-cols-[minmax(0,1fr)_auto] items-center' : ''}`}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <label id={`setting-${key}-label`} htmlFor={key === 'allowed_file_types' ? undefined : 'setting-' + key} className="text-sm font-semibold">
                            {title}
                          </label>
                          {behaviorFlags.has(key) ? <span className="tag">사이트에 바로 적용</span> : privateOnly.has(key) ? <span className="tag">관리자 전용</span> :
                            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 px-2 text-xs font-medium dark:border-zinc-700">
                              <input id={'visibility-' + key} type="checkbox" className="size-4" aria-label={title + ' 공개'}
                                checked={isVisible(setting)} onChange={event => {
                                  const visible = event.target.checked;
                                  setSettings(previous => ({ ...previous, [key]: { ...previous[key], is_public: visible } }));
                                }} />
                              {isVisible(setting) ? '공개' : '비공개'}
                            </label>}
                          {changed && <span className="text-xs font-medium text-amber-800 dark:text-amber-300">변경됨</span>}
                        </div>
                        {help[key] && <p id={`setting-${key}-help`} className="muted-text mt-1.5 text-xs leading-5">{help[key]}{key === 'upload_max_mib' && ' 서버 상한은 ' + maxUpload + 'MiB입니다.'}</p>}
                        {inactiveSettings[key] && (
                          <details className="muted-text mt-2 text-xs leading-5">
                            <summary className="w-fit cursor-pointer">이전 저장값 보기 (미적용)</summary>
                            <p className="mt-1 break-words whitespace-pre-wrap">{previousValue(inactiveSettings[key])}</p>
                          </details>
                        )}
                      </div>
                      <div className={`min-w-0 ${short ? 'justify-self-end' : ''}`}>
                        {renderSettingInput(key, setting)}
                        {error && <p id={`setting-${key}-error`} role="alert" className="mt-1.5 max-w-xs text-sm text-red-700 dark:text-red-300">{error}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>}
          </div>
        ))}
        <div className="admin-form-actions" hidden={activeTab === 'social' && !hasChanges}>
          <p role="status" className="muted-text text-sm">{hasChanges ? `${changedKeys.length}개 설정 변경됨` : '변경된 설정이 없습니다.'}</p>
          <div className="flex flex-wrap gap-2">
            {hasChanges && <button type="button" className="action-secondary" disabled={saving} onClick={() => setSettings(savedSettings)}>변경 취소</button>}
            <button type="submit" className="action-primary" disabled={saving || !hasChanges}>
              {saving ? '저장 중…' : '설정 저장'}
            </button>
          </div>
        </div>
      </form>
      {activeTab === 'social' && <SocialLinksPanel />}
      {activeTab === 'security' && <>
        {inactiveSettings.enable_2fa && <p className="muted-text mt-6 text-sm">
          이전 전역 설정({previousValue(inactiveSettings.enable_2fa)})은 적용되지 않습니다. 아래에서 내 계정에 직접 등록하세요.
        </p>}
        <TwoFactorPanel />
      </>}
    </section>
  );
}
