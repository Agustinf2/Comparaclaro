import { ExternalLink } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { trackAffiliateClick } from '../lib/analytics.ts';
import type { PersistedMonetizationConfig } from '../shared/types.ts';

interface AdSlotProps {
  config: PersistedMonetizationConfig | null;
}

const ADSENSE_CLIENT_RE = /^ca-pub-[0-9]{16}$/;
const ADSENSE_SLOT_RE = /^[0-9]{6,20}$/;

export function AdSlot({ config }: AdSlotProps) {
  const pushedKeyRef = useRef<string | null>(null);

  const isAdSenseReady =
    config?.adMode === 'adsense' &&
    ADSENSE_CLIENT_RE.test(config.adsenseClientId.trim()) &&
    ADSENSE_SLOT_RE.test(config.adsenseSlotId.trim());

  const cleanClientId = isAdSenseReady ? config.adsenseClientId.trim() : '';
  const cleanSlotId = isAdSenseReady ? config.adsenseSlotId.trim() : '';

  useEffect(() => {
    if (!isAdSenseReady || typeof window === 'undefined') return;

    const existing = document.querySelector(
      `script[data-adsense-client="${cleanClientId}"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`
    );
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cleanClientId)}`;
      script.setAttribute('data-adsense-client', cleanClientId);
      document.head.appendChild(script);
    }

    const pushKey = `${cleanClientId}:${cleanSlotId}`;
    if (pushedKeyRef.current !== pushKey) {
      pushedKeyRef.current = pushKey;
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        // AdSense ignores duplicate or blocked ad pushes gracefully
      }
    }
  }, [isAdSenseReady, cleanClientId, cleanSlotId]);

  if (!config || config.adMode === 'off') {
    return null;
  }

  if (config.adMode === 'direct_sponsor') {
    const safeUrl = config.sponsorUrl.trim();
    const headline = config.sponsorHeadline.trim();
    if (!headline || !safeUrl.startsWith('https://')) {
      return null;
    }

    const sponsorName = config.sponsorName.trim() || 'Partner destacado';
    const sponsorCta = config.sponsorCta.trim() || 'Conocer oferta';
    const sponsorSlug = sponsorName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'sponsor-directo';

    return (
      <aside
        aria-label="Espacio patrocinado"
        className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Espacio patrocinado</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-700 dark:text-slate-300">{sponsorName}</span>
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{headline}</p>
          {config.sponsorDescription.trim() && (
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {config.sponsorDescription.trim()}
            </p>
          )}
        </div>

        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => trackAffiliateClick(sponsorSlug, 'sponsor')}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <span>{sponsorCta}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </aside>
    );
  }

  if (isAdSenseReady) {
    return (
      <aside
        aria-label="Publicidad"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Publicidad
        </div>
        <ins
          key={`${cleanClientId}:${cleanSlotId}`}
          className="adsbygoogle block min-h-[90px] w-full"
          data-ad-client={cleanClientId}
          data-ad-slot={cleanSlotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </aside>
    );
  }

  return null;
}
