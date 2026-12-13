import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Container } from '@/components/site/Container';
import { personalApi } from '@/lib/public-api';
import { contributionStatusLabels, type Contribution } from '@/types/contribution';

export default function HomeContributionsSection({ contributions }: { contributions?: Contribution[] }) {
  const [recovered, setRecovered] = useState<Contribution[]>([]);

  useEffect(() => {
    if (contributions !== undefined) return;
    let active = true;
    personalApi.getContributions().then(response => {
      if (active && response.success && response.data) setRecovered(response.data);
    }).catch(() => {});
    return () => { active = false; };
  }, [contributions]);

  const items = contributions ?? recovered;
  if (!items.length) return null;

  return (
    <Container className="border-t border-zinc-200 py-16 sm:py-20 dark:border-zinc-800">
      <section id="open-source" aria-labelledby="open-source-heading" className="grid scroll-mt-24 gap-8 lg:grid-cols-[0.8fr_1.4fr] lg:gap-20">
        <h2 id="open-source-heading" data-reveal className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
          오픈소스 기여
        </h2>
        <ul className="min-w-0 divide-y divide-zinc-200 dark:divide-zinc-800">
          {items.map(item => (
            <li key={item.id} data-reveal className="py-7 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-3">
                <span className="muted-text font-mono text-sm [overflow-wrap:anywhere]">{item.repository}</span>
                <span className="tag">{contributionStatusLabels[item.status]}</span>
              </div>
              <h3 className="mt-3 text-xl font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">{item.title}</h3>
              <p className="muted-text mt-3 whitespace-pre-line text-sm leading-7 [overflow-wrap:anywhere]">{item.description}</p>
              <a className="text-link mt-3 min-h-11" href={item.pr_url} aria-label={`${item.title} 풀 리퀘스트 보기`}>
                풀 리퀘스트 보기 <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
