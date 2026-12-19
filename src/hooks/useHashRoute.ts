import { useEffect, useState } from 'react';

function readHash(): string {
  if (typeof window === 'undefined') return '/home';
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw || raw === '/') return '/home';
  return raw.startsWith('/') ? raw : `/${raw}`;
}

export function useHashRoute(): { path: string; segments: string[] } {
  const [path, setPath] = useState(readHash);

  useEffect(() => {
    const onChange = () => setPath(readHash());
    window.addEventListener('hashchange', onChange);
    if (!window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/home`);
    }
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return {
    path,
    segments: path.split('/').filter(Boolean),
  };
}

export function navigate(route: string): void {
  if (typeof window === 'undefined') return;
  const normalized = route.startsWith('/') ? route : `/${route}`;
  const target = `#${normalized}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = normalized;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
