declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: unknown[];
  }
}

const GA4_ID_RE = /^G-[A-Z0-9]{6,15}$/;
let loadedGa4Id: string | null = null;

export function ensureGa4Loaded(measurementId?: string): void {
  if (typeof window === 'undefined' || !measurementId) return;
  const cleanId = measurementId.trim().toUpperCase();
  if (!GA4_ID_RE.test(cleanId) || loadedGa4Id === cleanId) return;

  loadedGa4Id = cleanId;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', cleanId, { anonymize_ip: true });

  const existingScript = document.querySelector(`script[data-ga4-id="${cleanId}"]`);
  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
    script.setAttribute('data-ga4-id', cleanId);
    document.head.appendChild(script);
  }
}

export type TrackVertical = 'subscriptions' | 'freelance' | 'travel' | 'yields' | 'sponsor';

export function trackAffiliateClick(providerId: string, vertical: TrackVertical): void {
  if (typeof window === 'undefined') return;
  const cleanProvider = providerId.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 48);
  if (cleanProvider.length < 2) return;

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'affiliate_click', {
      provider_id: cleanProvider,
      vertical,
    });
  }

  const payload = JSON.stringify({ providerId: cleanProvider, vertical });
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/track/click', blob);
    } else {
      void fetch('/api/track/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      });
    }
  } catch {
    // Never block outbound navigation if tracking fails
  }
}
