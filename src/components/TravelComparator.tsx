import { ArrowUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { trackAffiliateClick } from '../lib/analytics.ts';
import { TRAVEL_DESTINATIONS } from '../shared/catalog.ts';
import { calculateTravelComparison } from '../shared/rulesEngine.ts';
import type { MarketSnapshot, PersistedProviderConfig, TravelDestinationCode } from '../shared/types.ts';
import { HistoryChart } from './HistoryChart.tsx';

interface TravelComparatorProps {
  snapshot: MarketSnapshot;
  initialDestination?: TravelDestinationCode;
  providerOverrides?: Record<string, PersistedProviderConfig>;
  onNavigate: (path: string) => void;
}

type MethodFilter = 'all' | 'pix' | 'cards' | 'other';

function getDestinationCurrencyMeta(code: TravelDestinationCode, snapshot: MarketSnapshot) {
  switch (code) {
    case 'BR':
      return {
        fxPerUsd: snapshot.fxCrossRates.USD_BRL,
        unitMultiplier: 1,
        rateColLabel: 'ARS / 1 BRL',
        chartCurrencyLabel: '1 Real (BRL)',
      };
    case 'CL':
      return {
        fxPerUsd: snapshot.fxCrossRates.USD_CLP,
        unitMultiplier: 1000,
        rateColLabel: 'ARS / 1.000 CLP',
        chartCurrencyLabel: '1.000 CLP',
      };
    case 'EU':
      return {
        fxPerUsd: snapshot.fxCrossRates.USD_EUR,
        unitMultiplier: 1,
        rateColLabel: 'ARS / 1 EUR',
        chartCurrencyLabel: '1 Euro (EUR)',
      };
    case 'UY':
      return {
        fxPerUsd: snapshot.fxCrossRates.USD_UYU,
        unitMultiplier: 100,
        rateColLabel: 'ARS / 100 UYU',
        chartCurrencyLabel: '100 UYU',
      };
    case 'US':
    default:
      return {
        fxPerUsd: 1,
        unitMultiplier: 1,
        rateColLabel: 'ARS / 1 USD',
        chartCurrencyLabel: '1 USD',
      };
  }
}

function formatUnitRate(value: number): string {
  if (value >= 500) {
    return `$${Math.round(value).toLocaleString('es-AR')}`;
  }
  return `$${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function TravelComparator({
  snapshot,
  initialDestination,
  providerOverrides,
  onNavigate,
}: TravelComparatorProps) {
  const [destCode, setDestCode] = useState<TravelDestinationCode>(initialDestination ?? 'BR');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');
  const activeDest = TRAVEL_DESTINATIONS.find((d) => d.code === destCode) ?? TRAVEL_DESTINATIONS[0];
  const [localInput, setLocalInput] = useState<string>(String(activeDest.defaultLocalAmount));

  const localAmount = Math.max(1, Number.parseFloat(localInput.replace(',', '.')) || activeDest.defaultLocalAmount);
  const currencyMeta = getDestinationCurrencyMeta(destCode, snapshot);

  const allRows = useMemo(
    () => calculateTravelComparison(snapshot, { destination: destCode, localAmount }, providerOverrides),
    [snapshot, destCode, localAmount, providerOverrides]
  );

  const filteredRows = useMemo(() => {
    if (methodFilter === 'all') return allRows;
    if (methodFilter === 'pix') return allRows.filter((r) => r.methodGroup === 'pix');
    if (methodFilter === 'cards') return allRows.filter((r) => r.methodGroup === 'card_usd' || r.methodGroup === 'card_mep');
    return allRows.filter((r) => r.methodGroup === 'cash' || r.methodGroup === 'card_ars');
  }, [allRows, methodFilter]);

  const pixCount = useMemo(() => allRows.filter((r) => r.methodGroup === 'pix').length, [allRows]);

  const handleSelectDest = (code: TravelDestinationCode) => {
    const found = TRAVEL_DESTINATIONS.find((d) => d.code === code);
    setDestCode(code);
    setMethodFilter('all');
    if (found) setLocalInput(String(found.defaultLocalAmount));
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Seleccioná tu destino de viaje o compra internacional
          </span>
          {!initialDestination && (
            <button
              type="button"
              onClick={() => onNavigate(`/pagar-exterior/${activeDest.slug}`)}
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
            >
              Ver guía detallada para {activeDest.name}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TRAVEL_DESTINATIONS.map((d) => (
            <button
              key={d.code}
              type="button"
              onClick={() => handleSelectDest(d.code)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                destCode === d.code
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {d.name} · {d.currencyCode}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
          <div>
            <label
              htmlFor="travel-amount"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Gasto en moneda local ({activeDest.currencyCode})
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-slate-400">
                {activeDest.currencySymbol}
              </span>
              <input
                id="travel-amount"
                type="number"
                min="1"
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-14 pr-3 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Equivalente en dólares · Paridad live 1 USD ={' '}
              <span className="font-mono tabular-nums">
                {currencyMeta.fxPerUsd.toLocaleString('es-AR', { maximumFractionDigits: 2 })} {activeDest.currencyCode}
              </span>
            </div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              US$ {(allRows[0]?.usdEquivalent ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {activeDest.popularMethodTip}
            </p>
          </div>
        </div>

        {/* Interactive method filter bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setMethodFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                methodFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Todos ({allRows.length})
            </button>
            {destCode === 'BR' && (
              <button
                type="button"
                onClick={() => setMethodFilter('pix')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  methodFilter === 'pix'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Solo PIX ({pixCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setMethodFilter('cards')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                methodFilter === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {destCode === 'BR' ? 'Tarjetas / MEP' : 'Billeteras USD / MEP'}
            </button>
            <button
              type="button"
              onClick={() => setMethodFilter('other')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                methodFilter === 'other'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Efectivo / Tarjeta ARS
            </button>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            Ordenado de menor a mayor costo real en pesos
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="py-3 pl-5 pr-2 font-medium">#</th>
                <th className="px-3 py-3 font-medium">Cómo pagar en {activeDest.name}</th>
                <th className="px-3 py-3 text-right font-medium whitespace-nowrap">{currencyMeta.rateColLabel}</th>
                <th className="px-3 py-3 text-right font-medium whitespace-nowrap">Total en pesos hoy</th>
                <th className="hidden px-3 py-3 text-right font-medium md:table-cell whitespace-nowrap">Ahorro vs. tarjeta</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRows.map((row, idx) => {
                const isBest = idx === 0;
                const unitRateValue = row.arsPerLocalUnit * currencyMeta.unitMultiplier;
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
                      <div className="flex flex-wrap items-center gap-x-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {row.providerName}
                        </span>
                        {isBest && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            · Más conveniente hoy
                          </span>
                        )}
                        {row.sponsored && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">· Patrocinado</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.methodLabel} · {row.availabilityNote}
                        {row.quoteSource === 'live' ? ' · Cotización en vivo' : row.quoteSource === 'estimated' ? ' · Estimada' : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <div className="font-mono text-sm font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                        {formatUnitRate(unitRateValue)}
                      </div>
                      {destCode !== 'US' && (
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          ${Math.round(row.effectiveArsPerUsd).toLocaleString('es-AR')}/USD
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <div
                        className={`font-mono text-base font-bold tabular-nums ${
                          isBest ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        ${Math.round(row.totalArs).toLocaleString('es-AR')}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {isBest ? 'Mejor tarifa' : `+$${Math.round(row.diffVsBestArs).toLocaleString('es-AR')} vs. #1`}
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
                        onClick={() => trackAffiliateClick(row.slug || row.id, 'travel')}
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

      {/* Destination currency-aware 30-day historical chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <HistoryChart
          history={snapshot.history30d}
          currencyLabel={currencyMeta.chartCurrencyLabel}
          fxPerUsd={currencyMeta.fxPerUsd}
          unitMultiplier={currencyMeta.unitMultiplier}
          borderless
        />
      </section>

      {/* Contextual native travel affiliates (eSIM + Travel Insurance) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <a
          href={activeDest.esimPartner.url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => trackAffiliateClick(`esim-${activeDest.slug}`, 'travel')}
          className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500"
        >
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Conectividad para {activeDest.name} · Enlace afiliado
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {activeDest.esimPartner.name}
            </div>
            <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {activeDest.esimPartner.offer}
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </a>

        <a
          href={activeDest.insurancePartner.url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => trackAffiliateClick(`asistencia-${activeDest.slug}`, 'travel')}
          className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500"
        >
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Asistencia al viajero · Enlace afiliado
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {activeDest.insurancePartner.name}
            </div>
            <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {activeDest.insurancePartner.offer}
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
