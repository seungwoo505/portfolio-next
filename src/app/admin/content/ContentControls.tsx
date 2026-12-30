import { defaultDisplay, statusColors, type DisplayOptions } from '@/lib/display-options';
import { POST_SORT_LABELS } from '@/app/(site)/blog/list-sort';
import { PROJECT_SORT_LABELS } from '@/app/(site)/projects/list-sort';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  defaultCopy, defaultFooter, defaultHeader, defaultHeroImages, defaultLayout, defaultLimits, requiredText, sectionNames,
  type CopyKey, type MenuItem, type PageCopy, type SectionId,
} from '@/lib/site-content';
import ImageField from '../components/ImageField';
import { copyLabels, messageFields, type Draft, type Panel, type SetField } from './content-model';

export const resetClass = 'inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-medium muted-text hover:underline disabled:opacity-40';
const iconClass = 'inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 hover:bg-zinc-100 disabled:opacity-30 dark:border-zinc-700 dark:hover:bg-zinc-800';

export function Group({ title, note, children, action }: { title: string; note?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-zinc-200 p-4 sm:p-6 dark:border-zinc-800">
    <div className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {note && <div className="muted-text mt-1 text-sm leading-6">{note}</div>}
    </div>
    <div className="space-y-4">{children}</div>
  </section>;
}

export function Reset({ onClick, label = '기본값 복원' }: { onClick: () => void; label?: string }) {
  return <button className={resetClass} type="button" onClick={onClick}><RotateCcw size={14} aria-hidden />{label}</button>;
}

export function Count({ label, value, onChange, min = 1, max = 50 }: {
  label: string; value: number; min?: number; max?: number; onChange: (value: number) => void;
}) {
  return <label className="flex flex-wrap items-center justify-between gap-3 text-sm font-medium">
    <span>{label} <span className="muted-text ml-1 text-xs">({min}~{max})</span></span>
    <input className="field-input max-w-28" type="number" min={min} max={max} step={1}
      value={Number.isNaN(value) ? '' : value} onChange={event => onChange(event.target.valueAsNumber)} />
  </label>;
}

function TextFields({ fields, copy, update }: { fields: CopyKey[]; copy: PageCopy; update: (copy: PageCopy) => void }) {
  return <div className="grid min-w-0 gap-4 sm:grid-cols-2">
    {fields.map(key => {
      const multi = /Description$|Intro$|^(brandStory|blogCommentsGuide|contactGuide|contactReceipt|blogMeta|projectsMeta)$/.test(key);
      const url = key.endsWith('Url');
      const props = {
        id: 'copy-' + key,
        className: 'field-input w-full min-w-0',
        value: copy[key], required: requiredText.has(key), maxLength: multi ? 2000 : url ? 2000 : 180,
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update({ ...copy, [key]: event.target.value }),
      };
      return <div key={key} className={multi ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
        <div className="mb-1 flex min-h-9 items-center justify-between gap-1">
          <label htmlFor={props.id} className="text-sm font-medium">{copyLabels[key]}{props.required && <span aria-hidden> *</span>}</label>
          {copy[key] !== defaultCopy[key] && <button type="button" className={resetClass}
            aria-label={copyLabels[key] + ' 기본값 복원'} onClick={() => update({ ...copy, [key]: defaultCopy[key] })}>기본값</button>}
        </div>
        {multi ? <textarea {...props} rows={3} /> : <input {...props} type="text" placeholder={url ? '/경로 또는 https://…' : undefined} />}
      </div>;
    })}
  </div>;
}

function move<T>(rows: T[], index: number, offset: number) {
  const next = [...rows];
  next.splice(index + offset, 0, ...next.splice(index, 1));
  return next;
}

function Order({ index, total, name, onMove }: { index: number; total: number; name: string; onMove: (offset: number) => void }) {
  return <div className="flex gap-1">
    <button type="button" className={iconClass} disabled={!index} aria-label={name + ' 위로'} onClick={() => onMove(-1)}><ArrowUp size={16} /></button>
    <button type="button" className={iconClass} disabled={index === total - 1} aria-label={name + ' 아래로'} onClick={() => onMove(1)}><ArrowDown size={16} /></button>
  </div>;
}

function Menu({ area, rows, update }: {
  area: 'header' | 'footer'; rows: MenuItem[]; update: (items: MenuItem[]) => void;
}) {
  const title = area === 'header' ? '상단 메뉴' : '푸터 메뉴';
  const defaults = area === 'header' ? defaultHeader : defaultFooter;
  return <Group title={title} note={<>사이트 안의 경로나 HTTPS 주소를 입력하세요. 비활성화한 블로그·프로젝트·RSS 링크는 자동으로 숨깁니다.
    {area === 'header' && ' 데스크톱에서는 사이트 이름이 홈으로 연결되므로 홈(/) 메뉴는 모바일에만 표시됩니다.'}</>}
    action={<Reset onClick={() => update(defaults)} />}>
    <ol className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {rows.map((row, index) => {
        const name = title + ' ' + (index + 1);
        const patch = (entry: Partial<MenuItem>) => update(rows.map((item, i) => i === index ? { ...row, ...entry } : item));
        return <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="grid min-w-0 flex-[1_1_18rem] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <input className="field-input min-w-0" aria-label={name + ' 이름'} placeholder="메뉴 이름"
              value={row.label} maxLength={50} onChange={event => patch({ label: event.target.value })} />
            <input className="field-input min-w-0" aria-label={name + ' 주소'} placeholder="/about"
              value={row.href} maxLength={2048} onChange={event => patch({ href: event.target.value })} />
          </div>
          <div className="flex gap-2">
            <Order name={name} total={rows.length} index={index} onMove={step => update(move(rows, index, step))} />
            <button type="button" className={iconClass} aria-label={name + ' 삭제'} onClick={() => update(rows.filter((_, i) => i !== index))}><Trash2 size={16} /></button>
          </div>
        </li>;
      })}
    </ol>
    <button type="button" className="action-secondary" disabled={rows.length >= 20}
      onClick={() => update([...rows, { label: '', href: '' }])}><Plus size={15} /> {title} 추가</button>
  </Group>;
}

const homeFields: Record<SectionId, CopyKey[]> = {
  hero: ['heroName', 'heroRole', 'heroDescription', 'heroPrimaryLabel', 'heroPrimaryUrl', 'heroSecondaryLabel', 'heroSecondaryUrl'],
  projects: ['homeProjectsTitle', 'homeProjectsLink', 'homeProjectsDescription'],
  contributions: ['homePrTitle', 'homePrLink', 'homePrDescription'],
  skills: ['homeSkillsTitle', 'homeSkillsLink', 'homeSkillsDescription'],
  blog: ['homeBlogTitle', 'homeBlogLink', 'homeBlogDescription'],
  contact: ['homeContactTitle', 'homeContactDescription', 'homeContactLink', 'homeContactUrl'],
};

const destinations = {
  projects: ['/admin/projects', '대표 프로젝트와 순서 관리'], contributions: ['/admin/contributions', '대표 PR 개수와 순서 관리'],
  skills: ['/admin/skills', '추천 기술과 활용 사례 관리'], blog: ['/admin/blog', '추천 글과 순서 관리'],
};

function DisplayControls({ value, set }: { value: DisplayOptions; set: SetField }) {
  const change = (patch: Partial<DisplayOptions>) => set('display_options', { ...value, ...patch });
  return <>
    <Group title="기본 정렬과 표시 정보" note="방문자가 정렬을 선택했거나 주소에 정렬 조건이 있으면 그 조건이 우선합니다."
      action={<Reset onClick={() => set('display_options', defaultDisplay)} />}>
      <div className="grid gap-4 sm:grid-cols-2">
        {([['projectSort', '프로젝트', PROJECT_SORT_LABELS], ['blogSort', '블로그', POST_SORT_LABELS]] as const).map(([key, name, options]) =>
          <label key={key} className="text-sm font-medium">{name} 정렬
            <select value={value[key]} className="field-input mt-2" onChange={e => change({ [key]: e.target.value })}>
              {Object.entries(options).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>)}
      </div>
      <div className="flex flex-wrap gap-4">
        {([['showDate', '게시 날짜'], ['showViews', '조회수'], ['showReadingTime', '읽는 시간']] as const).map(([key, label]) =>
          <label className="flex min-h-9 items-center gap-2 text-sm" key={key}>
            <input type="checkbox" checked={value[key]} onChange={e => change({ [key]: e.target.checked })} />{label}
          </label>)}
      </div>
    </Group>
    <Group title="본문 자동 요약 길이" note="직접 작성한 요약이나 소개가 있으면 해당 내용을 그대로 사용합니다.">
      {([['homeLength', '홈 추천 글'], ['projectLength', '프로젝트 목록'], ['blogLength', '블로그 목록'], ['rssLength', 'RSS 피드']] as const).map(([key, label]) =>
        <Count key={key} label={label} value={value[key]} min={30} max={500} onChange={length => change({ [key]: length })} />)}
    </Group>
    <Group title="프로젝트 상태 색상" note="상태 이름은 화면 안내에서 바꿀 수 있습니다. 기본 색상은 화면 테마에 맞춰 달라집니다.">
      {(Object.keys(statusColors) as (keyof typeof statusColors)[]).map(key =>
        <div className="flex flex-wrap items-center justify-between gap-3" key={key}>
          <label htmlFor={key} className="text-sm font-medium">{statusColors[key]}</label>
          <div className="flex items-center gap-3">
            <input id={key} className="size-9 cursor-pointer" type="color" value={value[key] || '#0f766e'} onChange={e => change({ [key]: e.target.value })} />
            <span className="muted-text min-w-20 text-xs">{value[key] || '테마 기본'}</span>
            <Reset label="기본색" onClick={() => change({ [key]: '' })} />
          </div>
        </div>)}
    </Group>
  </>;
}

export function ContentControls({ panel, draft, set, disabled }: { panel: Panel; draft: Draft; set: SetField; disabled: boolean }) {
  const fields = (...keys: CopyKey[]) => <TextFields fields={keys} copy={draft.page_content} update={copy => set('page_content', copy)} />;
  const layout = draft.home_layout;
  if (panel === 'home') return <>
    <Group title="표시 순서" note="체크를 풀면 홈에서만 숨깁니다. 표시할 내용이 없는 섹션은 자동으로 생략됩니다. 전체가 비면 사이트 이름과 소개 링크가 표시됩니다."
      action={<Reset onClick={() => set('home_layout', defaultLayout)} />}>
      <ol className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {layout.map(({ id, visible }, index) => <li key={id} className="flex items-center justify-between gap-3 py-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
            <span className="muted-text w-5 font-mono text-xs">{String(index + 1).padStart(2, '0')}</span>
            <input type="checkbox" className="size-4 rounded" checked={visible}
              onChange={() => set('home_layout', layout.map(row => row.id === id ? { ...row, visible: !visible } : row))} />
            {sectionNames[id]}
          </label>
          <Order index={index} total={layout.length} name={sectionNames[id]} onMove={offset => set('home_layout', move(layout, index, offset))} />
        </li>)}
      </ol>
    </Group>
    {layout.map(({ id, visible }) => {
      const link = id !== 'hero' && id !== 'contact' ? destinations[id] : undefined;
      return <Group key={id} title={sectionNames[id] + (visible ? '' : ' · 숨김')}
        action={link && <Link className="text-link text-sm" href={link[0]}>{link[1]} →</Link>}
        note={id === 'hero' ? '이름·직무·소개를 비우면 개인정보를 사용합니다. 버튼을 비우면 공개 중인 콘텐츠에 맞춰 자동으로 연결합니다.'
          : id === 'contact' ? '버튼 문구나 주소를 비우면 버튼을 숨깁니다.'
          : id === 'contributions' ? '링크 문구를 비우면 오픈소스 기여 설정의 프로젝트명을 사용합니다.' : undefined}>
        {id === 'projects' && <Count label="대표 프로젝트 개수" value={draft.home_project_limit} onChange={value => set('home_project_limit', value)} />}
        {id === 'projects' && <Count label="한 프로젝트에 표시할 기술 개수" min={0} value={draft.home_technology_limit} onChange={value => set('home_technology_limit', value)} />}
        {id === 'blog' && <Count label="추천 글 개수" value={draft.home_post_limit} onChange={value => set('home_post_limit', value)} />}
        {fields(...homeFields[id])}
        {id === 'hero' && <>
          <details>
            <summary className="cursor-pointer py-2 text-sm font-medium">자동으로 연결되는 버튼 문구</summary>
            {fields('heroProject', 'heroAbout', 'heroGithub', 'heroContributions', 'heroContact')}
          </details>
          <p className="muted-text text-sm">4:3 이미지를 권장합니다. 주소를 비우면 기본 이미지가 표시됩니다.</p>
          <ImageField disabled={disabled} id="hero-image-light" label="라이트 모드 이미지" placeholder={defaultHeroImages.light}
            value={draft.hero_image_light} maxLength={4096} onChange={value => set('hero_image_light', value)} />
          <ImageField disabled={disabled} id="hero-image-dark" label="다크 모드 이미지" placeholder={defaultHeroImages.dark}
            value={draft.hero_image_dark} maxLength={4096} onChange={value => set('hero_image_dark', value)} />
        </>}
      </Group>;
    })}
  </>;
  if (panel === 'about') return <>
    <Group title="사이트 이름과 브랜드" note="사이트 설정에 제목을 등록하면 기본 이름보다 우선합니다. 설명 제목이나 본문을 비우면 이름 이야기와 연결 링크를 숨깁니다.">
      {fields('siteName', 'headerName', 'brandName', 'brandLink', 'brandHeading', 'brandStory')}
    </Group>
    <Group title="소개 페이지 제목" note={<Link className="text-link" href="/admin/personal-info">프로필과 소개 본문 편집 →</Link>}>
      {fields('aboutTitle', 'aboutResume', 'aboutStory', 'aboutExperience', 'aboutSkills', 'aboutInterests', 'aboutTechnical', 'aboutPersonal')}
    </Group>
    <Group title="소개 하단 연락 안내" note="제목을 비우면 이 영역을 숨깁니다. 연락 버튼의 문구나 주소를 비우면 버튼을 숨깁니다.">
      {fields('aboutContactTitle', 'aboutContactDescription', 'aboutContactLink', 'aboutContactUrl', 'aboutProjectsLink')}
    </Group>
    <Group title="사이트 점검 안내" note="사이트 설정에서 점검 모드를 켜면 이 문구만 공개됩니다.">
      {fields('maintenanceLabel', 'maintenanceTitle', 'maintenanceDescription')}
    </Group>
  </>;
  if (panel === 'messages') return <>
    {messageFields.map(group => <Group key={group.title} title={group.title}>{fields(...group.fields)}</Group>)}
  </>;
  if (panel === 'lists') return <>
    <DisplayControls value={draft.display_options} set={set} />
    <Group title="프로젝트" note="프로젝트에 개별 기간 표시명을 입력하면 해당 프로젝트의 값이 우선합니다.">
      {fields('projectsTitle', 'projectsSearch', 'projectsIntro', 'projectsMeta', 'projectPeriod', 'projectBack', 'projectRelated')}
    </Group>
    <Group title="프로젝트 카드와 상세 페이지">
      {fields('projectFeatured', 'projectAction', 'projectLink', 'projectSource', 'projectDemo', 'projectRepository', 'projectIntroTitle')}
    </Group>
    <Group title="프로젝트 하단 연락 안내" note="제목을 비우면 이 영역을 숨깁니다. 연락 버튼의 문구나 주소를 비우면 버튼을 숨깁니다.">
      {fields('projectsContactLabel', 'projectsContactTitle', 'projectsContactDescription', 'projectsContactLink', 'projectsContactUrl', 'projectsGithub')}
    </Group>
    <Group title="블로그" note="추천 글은 홈에서 지정한 순서로 블로그 첫 페이지에 표시합니다. 0으로 두면 숨깁니다.">
      <Count label="블로그 추천 글 개수" min={defaultLimits.blog_featured_limit} value={draft.blog_featured_limit} onChange={value => set('blog_featured_limit', value)} />
      <Count label="목록에서 한 글에 표시할 태그 개수" min={0} value={draft.blog_tag_limit} onChange={value => set('blog_tag_limit', value)} />
      {fields('blogTitle', 'blogSearch', 'blogIntro', 'blogFeatured', 'readPost', 'blogBack', 'blogRelated', 'blogMetaTitle', 'blogMeta', 'rssTitle', 'rssDescription')}
    </Group>
    <Group title="블로그 댓글" note="댓글을 켜면 표시됩니다. 댓글은 승인 후 공개되며 최대 1,500자까지 작성할 수 있습니다.">
      {fields('blogCommentsTitle', 'blogCommentsGuide', 'blogCommentsPlaceholder', 'blogCommentsSubmit', 'blogCommentsNotice', 'blogCommentsEmpty')}
    </Group>
  </>;
  if (panel === 'contact') return <>
    <Group title="연락처 페이지" note={<Link href="/admin/settings" className="text-link">연락처·입력 안내·전송 버튼은 사이트 설정에서 편집 →</Link>}>
      {fields('contactLabel', 'contactTitle', 'contactForm', 'contactRequired', 'contactGuideTitle', 'contactHours', 'contactGuide', 'contactReceipt')}
    </Group>
    <Group title="입력란과 전송 상태">
      {fields('contactName', 'contactEmail', 'contactSubject', 'contactMessage', 'contactPhone', 'contactAddress', 'contactPending', 'contactSent', 'contactRetry')}
    </Group>
    <Group title="접수 중지·대체 연락처">{fields('contactDisabled', 'contactDisabledDescription', 'contactAlternative', 'contactAbout')}</Group>
  </>;
  if (panel === 'navigation') return <>
    <Menu area="header" rows={draft.header_links} update={rows => set('header_links', rows)} />
    <Menu area="footer" rows={draft.footer_links} update={rows => set('footer_links', rows)} />
    <Group title="푸터 문구" note="이름과 소개를 비우면 사이트 설정과 프로필을 사용합니다. 관리자 링크 문구를 비우면 링크를 숨깁니다.">
      {fields('footerName', 'footerCopyright', 'footerDescription', 'footerSocial', 'footerAdmin')}
    </Group>
  </>;
  const aliases = draft.technology_aliases;
  return <Group title="프로젝트 기술 별칭" note="기술 이름이 바뀌어도 이전 필터 주소로 현재 기술을 찾을 수 있습니다. 한 이름을 여러 번 연결하거나 별칭끼리 연결할 수 없습니다.">
    {aliases.map(({ from, to }, index) => <div key={index} className="flex items-end gap-2">
      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
        {(['from', 'to'] as const).map(key => <label key={key} className="text-sm font-medium">
          {key === 'from' ? '이전 이름' : '현재 이름'}
          <input className="field-input mt-1.5" maxLength={100} value={key === 'from' ? from : to}
            onChange={event => set('technology_aliases', aliases.map((row, i) => index === i ? { ...row, [key]: event.target.value } : row))} />
        </label>)}
      </div>
      <button type="button" className={iconClass} aria-label={(from || index + 1) + ' 별칭 삭제'}
        onClick={() => set('technology_aliases', aliases.filter((_, i) => index !== i))}><Trash2 size={16} /></button>
    </div>)}
    <button type="button" className="action-secondary" disabled={aliases.length >= 100}
      onClick={() => set('technology_aliases', [...aliases, { from: '', to: '' }])}><Plus size={16} /> 별칭 추가</button>
  </Group>;
}
