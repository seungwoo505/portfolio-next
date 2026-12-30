import { Count, Group, Reset } from './ContentControls';
import type { Draft, EditorDefaults, SetField } from './content-model';

interface Props {
  draft: Draft;
  defaults: EditorDefaults;
  set: SetField;
}

const example = {
  name: '홍길동', email: 'hello@example.com', subject: '프로젝트 문의', message: '프로젝트에 사용한 기술이 궁금합니다.', id: '123',
};

function preview(template: string) {
  return template.replace(/\{\{(name|email|subject|message|id)\}\}/g, (_token, field: keyof typeof example) => example[field]);
}

export function MailControls({ draft, defaults, set }: Props) {
  const mail = draft.mail_settings;
  const update = (patch: Partial<typeof mail>) => {
    const next = { ...mail, ...patch };
    set('mail_settings', { ...next, enabled: next.visitorEnabled || next.ownerEnabled });
  };
  return <>
    <Group title="문의 메일 발송" note="SMTP 발송 계정은 서버에서 관리합니다. 발송을 끄거나 서버에 발송 계정이 없더라도 문의는 저장됩니다.">
      <div className="flex flex-wrap gap-x-6">
        <label className="inline-flex min-h-10 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4" checked={mail.visitorEnabled} onChange={event => update({ visitorEnabled: event.target.checked })} />
          문의자에게 사본 발송
        </label>
        <label className="inline-flex min-h-10 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4" checked={mail.ownerEnabled} onChange={event => update({ ownerEnabled: event.target.checked })} />
          담당자에게 알림 발송
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">발신자 이름
          <input className="field-input mt-2" maxLength={80} value={mail.senderName} onChange={event => update({ senderName: event.target.value })} />
        </label>
        <label className="text-sm font-medium">발신 이메일
          <input type="email" className="field-input mt-2" maxLength={254} value={mail.sender} onChange={event => update({ sender: event.target.value })} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">담당자 수신 이메일
          <input type="email" className="field-input mt-2" maxLength={254} value={mail.owner} onChange={event => update({ owner: event.target.value })} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">문의 제목을 비웠을 때 사용할 문구
          <input className="field-input mt-2" maxLength={100} value={mail.noSubject} onChange={event => update({ noSubject: event.target.value })} />
        </label>
      </div>
      <p className="muted-text text-sm leading-6">발신 이메일은 메일 서비스에서 승인된 주소를 입력하세요. 담당자 이메일은 문의자 사본에서 답장 주소로 사용됩니다.</p>
    </Group>
    <div className="rounded-xl bg-zinc-100 p-4 text-sm leading-6 dark:bg-zinc-800">
      <p>이름·이메일·제목·문의 내용·접수 번호를 아래 표기로 넣을 수 있습니다. 문의 내용은 본문에서만 사용할 수 있습니다.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.keys(example).map(key => <code key={key} className="rounded bg-white px-2 py-1 text-xs dark:bg-zinc-900">{'{{' + key + '}}'}</code>)}
      </div>
    </div>
    {(['visitor', 'owner'] as const).map(who => {
      const subject = `${who}Subject` as const;
      const body = `${who}Body` as const;
      const label = who === 'visitor' ? '문의자 사본' : '담당자 알림';
      return <Group key={who} title={label} action={<Reset onClick={() => update({
        [subject]: defaults.mail_settings[subject], [body]: defaults.mail_settings[body],
      })} />}>
        <label className="block text-sm font-medium">{label} 제목
          <input className="field-input mt-2" maxLength={255} value={mail[subject]} onChange={event => update({ [subject]: event.target.value })} />
        </label>
        <label className="block text-sm font-medium">{label} 본문
          <textarea className="field-input mt-2 resize-y" maxLength={10000} rows={who === 'visitor' ? 10 : 5}
            value={mail[body]} onChange={event => update({ [body]: event.target.value })} />
        </label>
        <details className="text-sm">
          <summary className="cursor-pointer py-2 font-medium">예시 문의로 미리보기</summary>
          <div className="mt-2 rounded-lg border border-zinc-200 p-4 leading-6 [overflow-wrap:anywhere] dark:border-zinc-700">
            <strong>{preview(mail[subject])}</strong>
            <p className="mt-3 whitespace-pre-wrap">{preview(mail[body])}</p>
          </div>
        </details>
      </Group>;
    })}
  </>;
}

export function AiControls({ draft, defaults, set }: Props) {
  const ai = draft.ai_settings;
  const update = (patch: Partial<typeof ai>) => set('ai_settings', { ...ai, ...patch });
  return <>
    <Group title="요약과 키워드" note="블로그와 프로젝트에서 다음에 생성할 때 적용됩니다. 기존에 저장된 글은 유지됩니다."
      action={<Reset onClick={() => set('ai_settings', defaults.ai_settings)} />}>
      <p className="text-sm" role="status">{defaults.providerConfigured
        ? '서버에 외부 AI 연동이 설정돼 있습니다. 호출이 실패하면 로컬에서 생성합니다.'
        : '서버에 외부 AI 키가 없어 현재 요약과 키워드는 로컬에서 생성합니다. 모델 이름만 입력해도 외부로 전송되지는 않습니다.'}</p>
      <Count label="요약 최대 글자 수" min={30} max={500} value={ai.summaryLength} onChange={summaryLength => update({ summaryLength })} />
      <Count label="기본 키워드 수" max={defaults.keywordCeiling} value={ai.keywordCount} onChange={keywordCount => update({ keywordCount })} />
      <label className="block text-sm font-medium">모델 이름
        <input className="field-input mt-2" placeholder="비우면 서버에 설정한 모델 사용" maxLength={100} value={ai.model}
          onChange={event => update({ model: event.target.value })} />
      </label>
      <p className="muted-text text-xs leading-5">서버의 API 키로 사용할 수 있는 모델 식별자만 입력하세요.</p>
    </Group>
    <Group title="AI 작성 지침" note="외부 AI를 호출할 때만 적용됩니다. 길이와 개수, 응답 형식은 자동으로 지정합니다. 개인 정보나 API 키는 넣지 마세요."
      action={<Reset onClick={() => update({ summaryPrompt: defaults.ai_settings.summaryPrompt, keywordPrompt: defaults.ai_settings.keywordPrompt })} />}>
      {([['summaryPrompt', '요약 지침'], ['keywordPrompt', '키워드 추출 지침']] as const).map(([key, label]) =>
        <label key={key} className="block text-sm font-medium">{label}
          <textarea className="field-input mt-2 resize-y" rows={key === 'summaryPrompt' ? 4 : 7}
            value={ai[key]} maxLength={2000} required onChange={event => update({ [key]: event.target.value })} />
          <span className="muted-text mt-1 block text-right text-xs">{ai[key].length} / 2,000자</span>
        </label>)}
    </Group>
    <Group title="기술 사전" note="한 줄에 하나씩 적어 주세요. 저장 시 중복과 빈 줄을 제거합니다. 문서에 붙인 태그도 기술명 보호에 함께 사용합니다.">
      <label className="block text-sm font-medium">기술명 (최대 200개, 각 80자)
        <textarea rows={10} className="field-input mt-2 resize-y" value={ai.techTerms.join('\n')} onChange={event => update({ techTerms: event.target.value.split('\n') })} />
      </label>
      <label className="block text-sm font-medium">로컬 요약에서 우선할 단어 (최대 100개, 각 40자)
        <textarea rows={5} className="field-input mt-2 resize-y" value={ai.priorityKeywords.join('\n')} onChange={event => update({ priorityKeywords: event.target.value.split('\n') })} />
      </label>
      <label className="block text-sm font-medium">키워드가 없을 때 사용할 단어 (최대 20개, 각 20자)
        <textarea rows={4} className="field-input mt-2 resize-y" value={ai.fallbackKeywords.join('\n')} onChange={event => update({ fallbackKeywords: event.target.value.split('\n') })} />
      </label>
    </Group>
  </>;
}
