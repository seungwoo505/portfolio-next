import { GitMerge, GitPullRequest, GitPullRequestClosed } from 'lucide-react';
import { contributionStatusLabels, type ContributionStatus } from '@/types/contribution';

const statuses = {
  merged: { Icon: GitMerge, color: 'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200' },
  open: { Icon: GitPullRequest, color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200' },
  closed: { Icon: GitPullRequestClosed, color: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200' },
};

export function pullNumber(url: string) {
  const number = url.match(/\/pull\/(\d+)(?:[/?#]|$)/)?.[1];
  return number ? '#' + number : '';
}

export function ContributionIcon({ status }: { status: ContributionStatus }) {
  const { Icon } = statuses[status];
  return <Icon size={19} strokeWidth={1.7} aria-hidden="true" />;
}

export function ContributionState({ status }: { status: ContributionStatus }) {
  const { Icon, color } = statuses[status];
  return <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>
    <Icon size={13} aria-hidden="true" />{contributionStatusLabels[status]}
  </span>;
}
