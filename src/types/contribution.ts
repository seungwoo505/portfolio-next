export const contributionStatusLabels = {
  open: '진행 중',
  merged: '병합됨',
  closed: '종료됨',
} as const;

export type ContributionStatus = keyof typeof contributionStatusLabels;

export interface ContributionShowcase {
  limit?: number;
  featured_ids: number[];
  pulls_url: string;
  project_name: string;
}

export interface PullRequestLink {
  href: string;
  label: string;
}

export interface Contribution {
  id: number;
  repository: string;
  title: string;
  description: string;
  pr_url: string;
  status: ContributionStatus;
}
