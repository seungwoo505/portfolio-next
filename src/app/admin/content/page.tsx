'use client';

import Link from 'next/link';
import { pageCopy, type PageCopy } from '@/lib/site-content';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { LockKeyhole, Save } from 'lucide-react';
import { usePermission } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import type { AdminSettingsMap } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import { AdminErrorState } from '../components/AdminState';
import { guardUploads, uploadsReady } from '../components/media-upload';
import { ContentControls } from './ContentControls';
import { AiControls, MailControls } from './PrivateControls';
import {
  changedSettings, cleanDraft, readDraft, sections, serializeDraft, validateDraft,
  type Draft, type Revisions, type EditorDefaults, type EditorResponse, type Panel, type SetField,
} from './content-model';

type Loaded = { siteTitle?: string; draft: Draft; previous: Draft; defaults: EditorDefaults; revisions: Revisions };
const panels = Object.keys(sections) as Panel[];
const isPrivate = (panel: Panel) => panel === 'mail' || panel === 'ai';

export default function ContentPage() {
  const canRead = usePermission('settings.read');
  const canUpdate = usePermission('settings.update');
  const [loaded, setLoaded] = useState<Loaded>();
  const [panel, setPanel] = useState<Panel>('home');
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const request = useRef(0);
  const dirty = loaded && changedSettings(loaded.draft, loaded.previous).length > 0;

  const load = useCallback(async () => {
    const attempt = ++request.current;
    setLoadError('');
    try {
      const response: EditorResponse = await authApi.get<AdminSettingsMap>('/admin/settings', { defaults: 1 });
      if (attempt !== request.current) return;
      ensureApiSuccess(response, '콘텐츠 설정을 읽지 못했습니다.');
      if (!response.data || !response.defaults?.mail_settings || !response.defaults.ai_settings?.summaryPrompt ||
          !response.defaults.ai_settings.keywordPrompt) {
        throw new Error('서버에서 콘텐츠 기본값을 가져오지 못했습니다. API 버전을 확인해 주세요.');
      }
      const draft = readDraft(response.data, response.defaults);
      const revisions = Object.fromEntries(Object.entries(response.data).map(([key, entry]) => [key, entry.revision ?? null]));
      const title = response.data.site_title;
      const siteTitle = title?.is_public && typeof title.value === 'string' ? title.value.trim() : undefined;
      setLoaded({ siteTitle, previous: draft, draft, defaults: response.defaults, revisions });
    } catch (cause) {
      if (attempt === request.current) setLoadError(getErrorMessage(cause, '콘텐츠 설정을 읽지 못했습니다.'));
    }
  }, []);

  useEffect(() => {
    if (canRead) void load();
  }, [canRead, load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set: SetField = (key, value) => {
    if (!canUpdate || lock.current) return;
    setLoaded(state => state && { ...state, draft: { ...state.draft, [key]: value } });
    setError('');
    setSaved(false);
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || !canUpdate || !dirty || lock.current || !uploadsReady(form.current)) return;
    const { previous, defaults } = loaded;
    const draft = cleanDraft(loaded.draft, previous);
    const invalid = validateDraft(draft, defaults);
    if (invalid) {
      setPanel(invalid[0]);
      setError(invalid[1]);
      return;
    }
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      const revisions = { ...loaded.revisions };
      const settings = serializeDraft(draft, previous, revisions);
      if (Object.keys(settings).length) {
        const response = await authApi.put<{ revisions?: Revisions; page_content?: Partial<PageCopy>; images?: Partial<Pick<Draft, 'hero_image_light' | 'hero_image_dark'>> }>(
          '/admin/settings', { settings },
        );
        ensureApiSuccess(response, '콘텐츠 저장에 실패했습니다.');
        Object.assign(revisions, response.data?.revisions);
        if (response.data?.page_content) draft.page_content = pageCopy(response.data);
        for (const key of ['hero_image_light', 'hero_image_dark'] as const) {
          const image = response.data?.images?.[key];
          if (typeof image === 'string') draft[key] = image;
        }
      }
      setLoaded({ siteTitle: loaded.siteTitle, draft, previous: draft, defaults, revisions });
      setSaved(true);
    } catch (cause) {
      setError(getErrorMessage(cause, '콘텐츠 저장에 실패했습니다.'));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  if (!canRead) return <p className="py-10 text-center">사이트 설정 조회 권한이 필요합니다.</p>;
  if (loadError) return <AdminErrorState title="사이트 콘텐츠를 불러오지 못했습니다" description={loadError} onRetry={load} />;
  if (!loaded) return <p role="status" className="muted-text py-10 text-center">콘텐츠 설정을 불러오는 중입니다.</p>;
  const props = { draft: loaded.draft, defaults: loaded.defaults, set };

  return <section className="admin-section min-w-0">
    <header className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={top} tabIndex={-1} className="scroll-mt-28 text-2xl font-semibold tracking-tight">사이트 콘텐츠</h1>
        <Link className="action-secondary" href="/admin/settings">사이트 설정 →</Link>
      </div>
      <p className="muted-text mt-2 text-sm leading-6">분류를 옮겨도 입력한 값은 유지됩니다. 저장하면 변경한 분류에 모두 적용됩니다.</p>
    </header>
    <nav className="mb-5 flex flex-wrap gap-2" aria-label="콘텐츠 분류">
      {panels.map(key => <button type="button" key={key} disabled={saving} aria-pressed={key === panel}
        onClick={() => { if (uploadsReady(form.current)) { setPanel(key); setError(''); setSaved(false); } }}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-sm font-medium aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white dark:border-zinc-700">
        {isPrivate(key) && <LockKeyhole size={14} aria-hidden />}{sections[key]}
      </button>)}
    </nav>
    <form ref={form} noValidate onSubmitCapture={guardUploads} onSubmit={save}>
      <p className="muted-text mb-4 text-sm leading-6">
        {isPrivate(panel) ? '관리자 전용 설정입니다. 공개 설정에는 포함되지 않습니다.' : '공개 사이트에서 사용합니다. * 표시가 있는 문구는 필수입니다.'}
      </p>
      <fieldset className="min-w-0 space-y-5" disabled={!canUpdate || saving} aria-label={sections[panel]}>
        {panel === 'mail' ? <MailControls {...props} /> : panel === 'ai' ? <AiControls {...props} /> :
          <ContentControls siteTitle={loaded.siteTitle} panel={panel} draft={loaded.draft} set={set} disabled={!canUpdate || saving} />}
      </fieldset>
      <div className="sticky bottom-0 z-20 mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-white py-3 dark:border-zinc-700 dark:bg-zinc-950">
        {error ? <p role="alert" className="min-w-0 flex-1 basis-48 text-sm text-red-700 dark:text-red-400">{error}</p> :
          <p role="status" className="muted-text text-sm">
            {!canUpdate ? '조회만 가능합니다.' : saved ? '설정을 저장했습니다.' : dirty ? '저장하지 않은 변경이 있습니다.' : '저장된 상태입니다.'}
          </p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="action-secondary" onClick={() => top.current?.focus()}>맨 위로</button>
          {canUpdate && <>
            <button type="button" className="action-secondary" disabled={!dirty || saving}
              onClick={() => {
                if (!uploadsReady(form.current) || !window.confirm('저장하지 않은 모든 변경을 취소할까요?')) return;
                setLoaded({ ...loaded, draft: loaded.previous });
                setSaved(false);
                setError('');
              }}>변경 취소</button>
            <button type="submit" className="action-primary" disabled={!dirty || saving}>
              <Save size={16} aria-hidden />{saving ? '저장 중' : '변경 저장'}
            </button>
          </>}
        </div>
      </div>
    </form>
  </section>;
}
