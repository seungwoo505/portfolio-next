import { useEffect, useState } from 'react';
import { authApi } from '@/lib/api';

interface Options {
  summaryLength: number;
  providerConfigured: boolean;
}

export default function SummaryLengthHint({ length }: { length: number }) {
  const [options, setOptions] = useState<Options>();
  useEffect(() => {
    let active = true;
    authApi.get<Options>('/admin/ai/options').then(result => {
      if (active && result.success && result.data) setOptions(result.data);
    }).catch(() => {
      // 설정을 읽지 못해도 요약을 직접 편집할 수 있다.
    });
    return () => { active = false; };
  }, []);

  return <span className="text-right text-xs text-slate-500 dark:text-slate-400">
    {length}자{options && <> · {options.providerConfigured ? '자동' : '로컬'} 생성 최대 {options.summaryLength}자</>}
  </span>;
}
