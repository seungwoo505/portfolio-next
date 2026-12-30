interface SearchMetadata {
  meta_title: string;
  meta_description: string;
}

interface Props {
  value: SearchMetadata & { title: string; excerpt: string };
  onChange: (fields: Partial<SearchMetadata>) => void;
}

const input = "mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white";

export default function SearchMetadataFields({ value, onChange }: Props) {
  return (
    <fieldset className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
      <legend className="font-medium">검색 결과와 링크 공유</legend>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        비워 두면 제목과 요약을 사용합니다. 요약을 직접 고치거나 자동 생성해도 여기에 쓴 내용은 유지됩니다.
      </p>
      <label className="block">
        검색용 제목
        <input className={input} value={value.meta_title} placeholder={value.title} maxLength={300}
          onChange={event => onChange({ meta_title: event.target.value })} />
      </label>
      <label className="block">
        검색용 설명
        <textarea className={input} value={value.meta_description} placeholder={value.excerpt} rows={3}
          onChange={event => onChange({ meta_description: event.target.value })} />
      </label>
    </fieldset>
  );
}
