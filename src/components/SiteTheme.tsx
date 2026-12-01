'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect } from 'react';

type Theme = 'dark' | 'light';

const storageKey = 'theme-preference';
const systemQuery = '(prefers-color-scheme: dark)';
const preferenceAttribute = 'data-theme-preference';

function parsePreference(value: string | null): Theme | null {
  return value === 'dark' || value === 'light' ? value : null;
}

function getPreference(): Theme | null {
  return parsePreference(document.documentElement.getAttribute(preferenceAttribute));
}

function applyTheme(preference: Theme | null, systemDark: boolean) {
  const root = document.documentElement;
  const theme = preference ?? (systemDark ? 'dark' : 'light');
  if (preference) root.setAttribute(preferenceAttribute, preference);
  else root.removeAttribute(preferenceAttribute);
  root.classList.toggle('dark', theme === 'dark');
  root.setAttribute('data-theme', theme);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const content = preference ?? 'light dark';
  if (meta && meta.content !== content) meta.content = content;
}

export function ThemeSync() {
  useEffect(() => {
    const system = window.matchMedia(systemQuery);
    const syncSystem = () => applyTheme(getPreference(), system.matches);
    const syncStorage = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      if (event.storageArea === window.localStorage) {
        applyTheme(parsePreference(window.localStorage.getItem(storageKey)), system.matches);
      }
    };
    system.addEventListener('change', syncSystem);
    window.addEventListener('storage', syncStorage);
    window.addEventListener('pageshow', syncSystem);
    syncSystem();
    return () => {
      system.removeEventListener('change', syncSystem);
      window.removeEventListener('storage', syncStorage);
      window.removeEventListener('pageshow', syncSystem);
    };
  }, []);

  return null;
}

export function toggleTheme() {
  const systemDark = window.matchMedia(systemQuery).matches;
  const isDark = document.documentElement.classList.contains('dark');
  const nextDark = !isDark;
  const preference = nextDark === systemDark ? null : nextDark ? 'dark' : 'light';

  applyTheme(preference, systemDark);
  try {
    if (preference) window.localStorage.setItem(storageKey, preference);
    else window.localStorage.removeItem(storageKey);
  } catch {
    // The current document still uses the selected theme if storage is blocked.
  }
  document.cookie = `theme=${preference ?? ''}; path=/; max-age=${preference ? 31536000 : 0}`;
}

export function ThemeToggleContent({ size }: { size: number }) {
  return (
    <>
      <span className="inline-flex dark:hidden">
        <Moon size={size} aria-hidden="true" />
        <span className="sr-only">다크 모드로 전환</span>
      </span>
      <span className="hidden dark:inline-flex">
        <Sun size={size} aria-hidden="true" />
        <span className="sr-only">라이트 모드로 전환</span>
      </span>
    </>
  );
}
