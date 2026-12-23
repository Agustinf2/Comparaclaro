import { useCallback, useEffect, useState } from 'react';
import { resolveSeoMetadata } from '../shared/seo.ts';
import type { MarketSnapshot } from '../shared/types.ts';

export function useRoute(snapshot?: MarketSnapshot) {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/'
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const target = to.startsWith('/') ? to : `/${to}`;
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
      setPathname(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Keep document <title>, meta description, and JSON-LD in sync on SPA transitions
  useEffect(() => {
    const seo = resolveSeoMetadata(pathname, snapshot);
    document.title = seo.title;

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', seo.description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', seo.title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', seo.description);

    const jsonLdEl = document.getElementById('ssr-jsonld');
    if (jsonLdEl) {
      jsonLdEl.textContent = JSON.stringify(seo.jsonLd);
    }
  }, [pathname, snapshot]);

  return { pathname, navigate };
}
