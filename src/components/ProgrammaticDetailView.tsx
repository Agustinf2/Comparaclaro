import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { trackAffiliateClick } from '../lib/analytics.ts';
import { PROVIDER_PROFILES, SUBSCRIPTION_SERVICES, TRAVEL_DESTINATIONS } from '../shared/catalog.ts';
import { resolveSeoMetadata } from '../shared/seo.ts';
import type { MarketSnapshot, PersistedProviderConfig } from '../shared/types.ts';
import { FreelanceComparator } from './FreelanceComparator.tsx';
import { HistoryChart } from './HistoryChart.tsx';
import { SubscriptionsComparator } from './SubscriptionsComparator.tsx';
import { TravelComparator } from './TravelComparator.tsx';

interface ProgrammaticDetailViewProps {
  pathname: string;
  snapshot: MarketSnapshot;
  providerOverrides?: Record<string, PersistedProviderConfig>;
  onNavigate: (path: string) => void;
}

export function ProgrammaticDetailView({
  pathname,
  snapshot,
  providerOverrides,
  onNavigate,
}: ProgrammaticDetailViewProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const seo = resolveSeoMetadata(pathname, snapshot);

  const isSubscriptionDetail = pathname.startsWith('/suscripciones/');
  const isFreelanceDetail = pathname.startsWith('/cobrar-exterior/');
  const isQuoteDetail = pathname.startsWith('/cotizacion-');
  const isTravelDetail = pathname.startsWith('/pagar-exterior/');

  const serviceSlug = isSubscriptionDetail ? pathname.replace('/suscripciones/', '') : '';
  const service = SUBSCRIPTION_SERVICES.find((s) => s.slug === serviceSlug);

  const providerSlug = isFreelanceDetail
    ? pathname.replace('/cobrar-exterior/', '')
    : isQuoteDetail
      ? pathname.replace('/cotizacion-', '')
      : '';
  const provider = PROVIDER_PROFILES.find((p) => p.slug === providerSlug);
  const walletQuote = provider ? snapshot.wallets[provider.id] : undefined;

  const travelSlug = isTravelDetail ? pathname.replace('/pagar-exterior/', '') : '';
  const destination = TRAVEL_DESTINATIONS.find((d) => d.slug === travelSlug);

  const backHref = isFreelanceDetail
    ? '/cobrar-exterior'
    : isTravelDetail
      ? '/pagar-exterior'
      : '/';

  const backLabel = isFreelanceDetail
    ? 'Volver a Cobrar del exterior'
    : isTravelDetail
      ? 'Volver a Pagar en el exterior'
      : 'Volver al comparador principal';

  return (
    <div className="space-y-8">
      {/* Breadcrumb & SEO Hero */}
      <div>
        <button
          type="button"
          onClick={() => onNavigate(backHref)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>ComparaClaro · Argentina</span>
          <span aria-hidden="true">·</span>
          <span>Datos actualizados cada {snapshot.refreshIntervalMinutes} min</span>
        </div>

        <h1 className="mt-2 max-w-3xl text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          {seo.h1}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
          {seo.subtitle}
        </p>
      </div>

      {/* Wallet Quote Snapshot (for /cotizacion-:slug or provider with live wallet quote) */}
      {provider && walletQuote && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Cotización USDT / USD en {provider.name} hoy · {provider.settlementTime}
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-6">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Pagás para comprar 1 USD</span>
                  <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                    ${Math.round(walletQuote.buyUsdt).toLocaleString('es-AR')}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Recibís al vender 1 USD</span>
                  <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                    ${Math.round(walletQuote.sellUsdt).toLocaleString('es-AR')}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Spread estimado</span>
                  <div className="font-mono text-lg font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                    {(((walletQuote.buyUsdt - walletQuote.sellUsdt) / walletQuote.buyUsdt) * 100).toFixed(2)}%
                  </div>
                </div>
              </div>
            </div>

            <a
              href={providerOverrides?.[provider.id]?.affiliateUrl ?? provider.affiliateUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => trackAffiliateClick(provider.slug, 'freelance')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <span>{providerOverrides?.[provider.id]?.affiliateCta ?? provider.affiliateCta}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}

      {/* Pre-configured live comparator */}
      {isSubscriptionDetail && service && (
        <SubscriptionsComparator
          snapshot={snapshot}
          initialService={service}
          providerOverrides={providerOverrides}
          onNavigate={onNavigate}
        />
      )}

      {(isFreelanceDetail || isQuoteDetail) && (
        <FreelanceComparator
          snapshot={snapshot}
          highlightSlug={provider?.slug}
          providerOverrides={providerOverrides}
          onNavigate={onNavigate}
        />
      )}

      {isTravelDetail && destination && (
        <TravelComparator
          snapshot={snapshot}
          initialDestination={destination.code}
          providerOverrides={providerOverrides}
          onNavigate={onNavigate}
        />
      )}

      {/* Provider Pros & Cons */}
      {provider && (
        <section className="grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ventajas de {provider.name}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {provider.pros.map((pro, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>{pro}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Puntos a considerar
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {provider.cons.map((con, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                  <span>{con}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Historical chart (TravelComparator already renders its own live currency-synced chart) */}
      {!isTravelDetail && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <HistoryChart
            history={snapshot.history30d}
            currencyLabel="1 USD"
            borderless
          />
        </section>
      )}

      {/* Structured FAQ Accordion (mirrors JSON-LD FAQPage) */}
      {seo.faqs.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Preguntas frecuentes
          </h2>
          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {seo.faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-medium text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
