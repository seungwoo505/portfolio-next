import { defaultCopy, type PageCopy } from '@/lib/site-content';
import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Container } from '@/components/site/Container';
import { personalApi } from '@/lib/public-api';
import { homeContributions } from '@/lib/contribution-showcase';
import { contributionStatusLabels, type Contribution, type PullRequestLink } from '@/types/contribution';
import { ContributionIcon, pullNumber } from './ContributionState';

interface Props {
  copy?: PageCopy;
  contributions?: Contribution[];
  allPullRequests?: PullRequestLink;
  onRecovered?: (items: Contribution[]) => void;
}

export default function HomeContributionsSection({ copy = defaultCopy, contributions, allPullRequests, onRecovered }: Props) {
  const [recovered, setRecovered] = useState<ReturnType<typeof homeContributions>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (contributions !== undefined) return;
    let active = true;
    personalApi.getContributions().then(response => {
      if (!active) return;
      const result = homeContributions(response);
      if (!result) throw new Error();
      setRecovered(result);
      onRecovered?.(result.contributions);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [contributions, onRecovered, attempt]);

  if (!contributions && failed) {
    return <Container className="py-6">
      <div role="alert" className="surface-card flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
        오픈소스 기여를 불러오지 못했습니다.
        <button type="button" className="action-secondary" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>다시 시도</button>
      </div>
    </Container>;
  }
  const items = contributions ?? recovered?.contributions ?? [];
  const link = contributions === undefined ? recovered?.allPullRequests : allPullRequests;
  if (!items.length && !link) return null;

  return (
    <Container className="noon-contributions">
      <section id="open-source" tabIndex={-1} aria-labelledby="open-source-heading" className="section-anchor">
        <div className="work-heading">
          <h2 id="open-source-heading">{copy.homePrTitle}</h2>
          {link && <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-link">
            {copy.homePrLink || link.label}<ArrowUpRight size={16} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">(새 탭)</span>
          </a>}
        </div>
        {copy.homePrDescription && <p className="muted-text mb-4 whitespace-pre-line">{copy.homePrDescription}</p>}
        {items.length > 0 && <ul aria-label="대표 PR" className="pull-list">
          {items.map(item => (
            <li key={item.id} data-reveal>
              <a className="pull-link" href={item.pr_url} target="_blank" rel="noopener noreferrer">
                <ContributionIcon status={item.status} />
                <div>
                  <div className="pull-meta">
                    <span>{item.repository} {pullNumber(item.pr_url)}</span>
                    <span>{contributionStatusLabels[item.status]}</span>
                  </div>
                  <h3>{item.title}</h3>
                  {item.description && <p>{item.description}</p>}
                </div>
                <ArrowUpRight size={21} strokeWidth={1.5} aria-hidden="true" />
                <span className="sr-only">풀 리퀘스트 보기 (새 탭)</span>
              </a>
            </li>
          ))}
        </ul>}
      </section>
    </Container>
  );
}
