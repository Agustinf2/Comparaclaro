import { ArrowUpRight, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { trackAffiliateClick } from '../lib/analytics.ts';
import { PROVIDER_PROFILES, SUBSCRIPTION_SERVICES } from '../shared/catalog.ts';
import { calculateSubscriptionComparison } from '../shared/rulesEngine.ts';
import type {
  MarketSnapshot,
  PersistedProviderConfig,
  ProvinceId,
  SubscriptionService,
} from '../shared/types.ts';

type ServiceCategoryFilter = 'Populares' | SubscriptionService['category'];

const CATEGORY_FILTERS: ServiceCategoryFilter[] = [
  'Populares',
  'Streaming',
  'IA y Productividad',
  'Gaming',
  'Cloud y Dev',
];

interface SubscriptionsComparatorProps {
  snapshot: MarketSnapshot;
  initialService?: SubscriptionService;
  providerOverrides?: Record<string, PersistedProviderConfig>;
  onNavigate: (path: string) => void;
}

export function SubscriptionsComparator({
  snapshot,
  initialService,
  providerOverrides,
  onNavigate,
}: SubscriptionsComparatorProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>(initialService?.slug ?? 'chatgpt');
  const [amountInput, setAmountInput] = useState<string>(String(initialService?.defaultUsd ?? 20));
  const [province, setProvince] = useState<ProvinceId>('caba');
  const [applyIva, setApplyIva] = useState<boolean>(initialService?.isDigitalServiceIva ?? true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategoryFilter>('Populares');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const amountUsd = Math.max(0.5, Number.parseFloat(amountInput.replace(',', '.')) || 0);
  const activeService = SUBSCRIPTION_SERVICES.find((s) => s.slug === selectedSlug);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      // Search across all services regardless of active tab
      return SUBSCRIPTION_SERVICES.filter(
        (svc) =>
          svc.name.toLowerCase().includes(q) ||
          svc.category.toLowerCase().includes(q) ||
          svc.slug.includes(q) ||
          Boolean(svc.plans?.some((p) => p.label.toLowerCase().includes(q)))
      );
    }
    if (categoryFilter === 'Populares') {
      return SUBSCRIPTION_SERVICES.filter((svc) => svc.popular);
    }
    return SUBSCRIPTION_SERVICES.filter((svc) => svc.category === categoryFilter);
  }, [categoryFilter, searchQuery]);

  const rows = useMemo(
    () =>
      calculateSubscriptionComparison(
        snapshot,
        {
          amountUsd: amountUsd || 20,
          province,
          isDigitalServiceIva: applyIva,
        },
        providerOverrides
      ),
    [snapshot, amountUsd, province, applyIva, providerOverrides]
  );

  const bestRow = rows[0];
  const worstRow = rows[rows.length - 1];
  const maxSavings = bestRow && worstRow ? Math.max(0, worstRow.totalArs - bestRow.totalArs) : 0;

  const handleSelectService = (svc: SubscriptionService) => {
    setSelectedSlug(svc.slug);
    setAmountInput(String(svc.defaultUsd));
    setApplyIva(svc.isDigitalServiceIva);
  };

  const hasProviderProfile = (slug: string) => PROVIDER_PROFILES.some((p) => p.slug === slug);

  return (
    <div className="space-y-6">
      {/* Controls & Calculator Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Elegí entre {SUBSCRIPTION_SERVICES.length} servicios por categoría o ingresá cualquier monto en USD
          </div>
          {activeService && !initialService && (
            <button
              type="button"
              onClick={() => onNavigate(`/suscripciones/${activeService.slug}`)}
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver página detallada de {activeService.name}
            </button>
          )}
        </div>

        {/* Category filter + search */}
        <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            {CATEGORY_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat);
                  setSearchQuery('');
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat && !searchQuery.trim()
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar (Paramount+, Disney+, Apple TV+...)"
              aria-label="Buscar suscripción"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Service presets */}
        <div className="flex flex-wrap gap-1.5">
          {filteredServices.length > 0 ? (
            filteredServices.map((svc) => {
              const active = selectedSlug === svc.slug;
              return (
                <button
                  key={svc.slug}
                  type="button"
                  onClick={() => handleSelectService(svc)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {svc.name} · US$ {svc.defaultUsd}
                </button>
              );
            })
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No encontramos ese servicio en la lista rápida, pero podés ingresar su monto exacto en USD abajo.
            </p>
          )}
        </div>

        {/* Plan variant selector when active service has multiple tiers */}
        {activeService?.plans && activeService.plans.length > 1 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Plan de {activeService.name}:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activeService.plans.map((plan) => {
                const isSelectedPlan = Math.abs(amountUsd - plan.usd) < 0.01;
                return (
                  <button
                    key={plan.label}
                    type="button"
                    onClick={() => setAmountInput(String(plan.usd))}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelectedPlan
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {plan.label} · US$ {plan.usd}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inputs */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3 dark:border-slate-800">
          <div>
            <label
              htmlFor="sub-amount"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Monto a pagar (USD)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-slate-400">
                US$
              </span>
              <input
                id="sub-amount"
                type="number"
                min="0.5"
                step="0.5"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setSelectedSlug('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-12 pr-3 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sub-province"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Jurisdicción (IIBB en tarjeta)
            </label>
            <select
              id="sub-province"
              value={province}
              onChange={(e) => setProvince(e.target.value as ProvinceId)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {Object.entries(snapshot.rules.iibbByProvince).map(([id, cfg]) => (
                <option key={id} value={id}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300 cursor-pointer">
              <span className="text-xs font-medium">Alcanzado por IVA digital (21%)</span>
              <input
                type="checkbox"
                checked={applyIva}
                onChange={(e) => setApplyIva(e.target.checked)}
                className="h-4 w-4 accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Summary headline */}
        {bestRow && (
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <p className="text-slate-600 dark:text-slate-300">
              Mejor opción hoy:{' '}
              <strong className="font-semibold text-slate-900 dark:text-white">
                {bestRow.providerName}
              </strong>{' '}
              a{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                ${Math.round(bestRow.totalArs).toLocaleString('es-AR')}
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ahorro máximo vs. Dólar Tarjeta:{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                ${Math.round(maxSavings).toLocaleString('es-AR')}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Ranked Comparison Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="py-3 pl-5 pr-2 font-medium">#</th>
                <th className="px-3 py-3 font-medium">Medio de pago</th>
                <th className="px-3 py-3 text-right font-medium">USD efectivo</th>
                <th className="px-3 py-3 text-right font-medium">Total en pesos hoy</th>
                <th className="hidden px-3 py-3 text-right font-medium md:table-cell">Ahorro vs. tarjeta</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row, idx) => {
                const isBest = idx === 0;
                const isExpanded = expandedId === row.id;
                return (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                      isBest ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2 align-top font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {hasProviderProfile(row.slug) ? (
                          <button
                            type="button"
                            onClick={() => onNavigate(`/cotizacion-${row.slug}`)}
                            className="text-left text-sm font-semibold text-slate-900 hover:text-emerald-700 hover:underline dark:text-slate-100 dark:hover:text-emerald-400 cursor-pointer"
                          >
                            {row.providerName}
                          </button>
                        ) : (
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {row.providerName}
                          </span>
                        )}
                        {isBest && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            · Mejor precio hoy
                          </span>
                        )}
                        {row.sponsored && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · Patrocinado
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.methodType} · {row.settlementNote}
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <span>{isExpanded ? 'Ocultar desglose' : 'Ver fórmula e impuestos'}</span>
                        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                          {row.breakdown.map((b, bi) => (
                            <div key={bi} className="flex items-baseline justify-between gap-4">
                              <span className="text-slate-600 dark:text-slate-400">
                                {b.label}
                                {b.note ? ` (${b.note})` : ''}
                              </span>
                              <span className="font-mono text-slate-900 tabular-nums dark:text-slate-200">
                                ${Math.round(b.amountArs).toLocaleString('es-AR')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono text-sm text-slate-700 tabular-nums dark:text-slate-300">
                      ${row.effectiveRate.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <div
                        className={`font-mono text-base font-bold tabular-nums ${
                          isBest
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        ${Math.round(row.totalArs).toLocaleString('es-AR')}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {isBest ? 'Referencia base' : `+${row.diffVsBestPct.toFixed(1)}% vs. #1`}
                      </div>
                    </td>
                    <td className="hidden px-3 py-3.5 text-right align-top font-mono text-sm tabular-nums md:table-cell">
                      {row.savingsVsTarjetaArs > 0 ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          -${Math.round(row.savingsVsTarjetaArs).toLocaleString('es-AR')}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right align-top">
                      <a
                        href={row.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() => trackAffiliateClick(row.slug || row.id, 'subscriptions')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 whitespace-nowrap shrink-0"
                      >
                        <span>{row.affiliateCta}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contextual service tip */}
      {activeService && (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            Consejo para {activeService.name}:
          </strong>{' '}
          {activeService.tip}
        </div>
      )}
    </div>
  );
}
