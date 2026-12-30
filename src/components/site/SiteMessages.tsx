'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { pageCopy, type PageCopy } from '@/lib/site-content';

const Messages = createContext<Partial<PageCopy> | undefined>(undefined);

export function SiteMessages({ value, children }: { value?: Partial<PageCopy>; children: ReactNode }) {
  return <Messages value={value}>{children}</Messages>;
}

export function useSiteMessages() {
  return pageCopy({ page_content: useContext(Messages) });
}
