import { useRef, useState, type FormEvent } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authApi } from '@/lib/api';
import { contributionLimit, featuredIds, MAX_FEATURED_CONTRIBUTIONS, pullRequestLink } from '@/lib/contribution-showcase';
import { pullNumber } from '@/app/components/home/ContributionState';
import type { Contribution, ContributionShowcase } from '@/types/contribution';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';

interface Props {
  items: Contribution[];
  showcase: ContributionShowcase | null;
  onClose: () => void;
  onSaved: (settings: ContributionShowcase) => void;
}

const field = 'block min-h-11 w-full min-w-0 truncate border px-3 py-2 text-base font-normal sm:text-sm';

export default function ShowcaseDialog({ items, showcase, onClose, onSaved }: Props) {
  const [slots, setSlots] = useState(() => {
    const ids = featuredIds(items, showcase);
    return Array.from({ length: contributionLimit(showcase?.limit) }, (_, index) => ids[index] ?? 0);
  });
  const [url, setUrl] = useState(showcase?.pulls_url ?? '');
  const [project, setProject] = useState(showcase?.project_name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const first = useRef<HTMLSelectElement>(null);
  const link = pullRequestLink({ pulls_url: url, project_name: project });
  const invalid = Boolean(url.trim() && !link);

  function choose(index: number, id: number) {
    const next = [...slots];
    const previous = next.indexOf(id);
    if (id && previous >= 0) next[previous] = next[index];
    next[index] = id;
    setSlots(next);
    setError('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || invalid) return;
    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      const data = {
        limit: slots.length,
        featured_ids: slots.filter(Boolean),
        pulls_url: url.trim(),
        project_name: link ? project.trim() : '',
      };
      const response = await authApi.put<ContributionShowcase>('/admin/contributions/showcase', data);
      ensureApiSuccess(response, '홈 표시 설정을 저장하지 못했습니다.');
      onSaved(response.data ?? data);
    } catch (cause) {
      setError(getErrorMessage(cause, '홈 표시 설정을 저장하지 못했습니다.'));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return <Dialog open initialFocus={first} onClose={() => { if (!submitting.current) onClose(); }}
    className="admin-shell relative z-50">
    <DialogBackdrop className="fixed inset-0 bg-black/55" />
    <div className="fixed inset-0 overflow-y-auto p-3 sm:p-5">
      <div className="flex min-h-full items-center justify-center">
        <DialogPanel className="admin-section w-full min-w-0 max-w-lg rounded-2xl bg-white p-5 shadow-lg sm:p-7 dark:bg-zinc-900">
          <DialogTitle className="text-xl font-semibold">홈 표시 설정</DialogTitle>
          <form onSubmit={save} noValidate>
            <fieldset disabled={saving} className="mt-5 min-w-0 space-y-5 text-sm">
              <div>
                <h3 className="font-semibold">대표 PR</h3>
                <label className="mt-3 flex items-center justify-between gap-4">
                  표시할 최대 개수
                  <select name="limit" className="rounded-lg border px-3 py-2" value={slots.length} onChange={event => {
                    const count = Number(event.target.value);
                    if (slots.slice(count).some(Boolean)) {
                      setError('줄일 순위에 선택된 PR을 먼저 해제하거나 위로 옮겨 주세요.');
                      return;
                    }
                    setSlots(Array.from({ length: count }, (_, index) => slots[index] || 0));
                    setError('');
                  }}>
                    {Array.from({ length: MAX_FEATURED_CONTRIBUTIONS }, (_, index) =>
                      <option value={index + 1} key={index}>{index + 1}개</option>)}
                  </select>
                </label>
                <p className="muted-text mt-1 leading-6">
                  이미 선택한 PR을 고르면 두 항목의 순서가 바뀝니다.
                </p>
                <div className="mt-3 space-y-2">
                  {slots.map((id, index) => (
                    <label key={index} className="flex items-center gap-2.5">
                      <span className="w-5 shrink-0 text-center font-mono text-sm muted-text">{index + 1}</span>
                      <span className="relative min-w-0 flex-1">
                        <select ref={index === 0 ? first : undefined} aria-label={`대표 PR ${index + 1}순위`}
                          className={field + ' appearance-none pr-9'} name={`featured_${index + 1}`} value={id || ''}
                          onChange={event => choose(index, Number(event.target.value))}>
                          <option value="">선택 안 함</option>
                          {items.map(item => <option key={item.id} value={item.id}>
                            {[pullNumber(item.pr_url), item.title, item.repository].filter(Boolean).join(' · ')}
                          </option>)}
                        </select>
                        <ChevronDown size={16} aria-hidden="true" className="muted-text pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
                      </span>
                    </label>
                  ))}
                </div>
                {!slots.some(Boolean) && <p className="muted-text mt-2 text-xs leading-5">
                  {link ? '홈에는 전체 PR 링크만 표시됩니다.' : '홈에서 오픈소스 기여 섹션이 숨겨집니다.'}
                </p>}
              </div>
              <div className="border-t border-zinc-200 pt-5 dark:border-zinc-700">
                <label className="block font-semibold">GitHub 전체 PR 주소 <span className="muted-text font-normal">(선택)</span>
                  <input name="pulls_url" className={field + ' mt-2'} type="url" inputMode="url" maxLength={512}
                    value={url} onChange={event => { setUrl(event.target.value); setError(''); }}
                    aria-invalid={invalid} aria-describedby="pulls-help" placeholder="https://github.com/…/…/pulls?q=…" />
                </label>
                <p id="pulls-help" role={invalid ? 'alert' : undefined}
                  className={`mt-1.5 text-xs leading-5 ${invalid ? 'text-red-700 dark:text-red-400' : 'muted-text'}`}>
                  {invalid ? 'GitHub 저장소에서 작성자만 지정한 전체 PR 주소를 입력해 주세요. ' : ''}
                  PR 탭에서 <code>is:pr author:계정명</code>으로 검색한 주소를 붙여 넣으세요.
                </p>
              </div>
              <label className="block font-semibold">프로젝트 표시명 <span className="muted-text font-normal">(선택)</span>
                <input name="project_name" className={field + ' mt-2'} value={project} maxLength={40} disabled={!url.trim()}
                  onChange={event => setProject(event.target.value)} placeholder="전체 PR 버튼 앞에 표시할 이름" />
              </label>
              {link && <div className="rounded-xl bg-zinc-50 px-3 pt-3 pb-1 dark:bg-zinc-800">
                <p className="muted-text font-mono text-xs leading-5 [overflow-wrap:anywhere]">{link.repository} · @{link.author}</p>
                <span className="sr-only">미리보기</span>
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-link min-h-11 max-w-full [overflow-wrap:anywhere]">
                  {link.label}<ArrowUpRight size={15} className="shrink-0" aria-hidden="true" /><span className="sr-only">(새 탭)</span>
                </a>
              </div>}
              {error && <p role="alert" className="text-red-700 dark:text-red-400">{error}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" outline disabled={saving} onClick={onClose}>취소</Button>
                <Button type="submit" color="teal" disabled={saving || invalid}>{saving ? '저장 중…' : '설정 저장'}</Button>
              </div>
            </fieldset>
          </form>
        </DialogPanel>
      </div>
    </div>
  </Dialog>;
}
