import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { trackAffiliateClick } from '../lib/analytics.ts';
import { calculateFreelanceComparison, type FreelanceOrigin } from '../shared/rulesEngine.ts';
import type { MarketSnapshot, PersistedProviderConfig } from '../shared/types.ts';

interface FreelanceComparatorProps {
  snapshot: MarketSnapshot;
  highlightSlug?: string;
  providerOverrides?: Record<string, PersistedProviderConfig>;
  onNavigate: (path: string) => void;
}

const QUICK_AMOUNTS = [500, 1500, 2500, 5000];

export function FreelanceComparator({
  snapshot,
  highlightSlug,
  providerOverrides,
  onNavigate,
}: FreelanceComparatorProps) {
  const [amountInput, setAmountInput] = useState<string>('2000');
  const [origin, setOrigin] = useState<FreelanceOrigin>('usa_ach');
  const [expandedId, setExpandedId] = useState<string | null>(highlightSlug ?? null);

  const amountUsd = Math.max(50, Number.parseFloat(amountInput.replace(',', '.')) || 0);

  const rows = useMemo(
    () =>
      calculateFreelanceComparison(
        snapshot,
        {
          amountUsd: amountUsd || 2000,
          origin,
        },
        providerOverrides
      ),
    [snapshot, amountUsd, origin, providerOverrides]
  );

  const bestRow = rows[0];
  const worstRow = rows[rows.length - 1];
  const spreadBestWorst = bestRow && worstRow ? bestRow.netArsInHand - worstRow.netArsInHand : 0;

  return (
    <div className="space-y-6">
      {/* Calculator controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="freelance-amount"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Monto que te transfieren desde el exterior (USD)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-slate-400">
                US$
              </span>
              <input
                id="freelance-amount"
                type="number"
                min="50"
                step="100"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-12 pr-3 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountInput(String(amt))}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    Number(amountInput) === amt
                      ? 'bg-slate-900 text-white dark:bg-emerald-600'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  US$ {amt.toLocaleString('es-AR')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Origen del pago
            </span>
            <div className="mt-1.5 inline-flex w-full items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/90">
              {(
                [
                  { id: 'usa_ach', label: 'ACH EE. UU.' },
                  { id: 'eu_sepa', label: 'SEPA Europa' },
                  { id: 'platform', label: 'Plataforma / Cliente' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOrigin(opt.id)}
                  className={`flex-1 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    origin === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
              Ordenado de mayor a menor monto limpio en mano (ARS hoy) descontando comisiones fijas, porcentuales y spread cambiario.
            </p>
          </div>
        </div>

        {bestRow && (
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <p className="text-slate-600 dark:text-slate-300">
              Mayor neto en mano hoy:{' '}
              <strong className="font-semibold text-slate-900 dark:text-white">
                {bestRow.providerName}
              </strong>{' '}
              con{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                ${Math.round(bestRow.netArsInHand).toLocaleString('es-AR')}
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Diferencia entre #1 y #{rows.length}:{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                ${Math.round(spreadBestWorst).toLocaleString('es-AR')}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Ranked Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="py-3 pl-5 pr-2 font-medium">#</th>
                <th className="px-3 py-3 font-medium">Plataforma / Ruta</th>
                <th className="hidden px-3 py-3 text-right font-medium sm:table-cell">Comisiones USD</th>
                <th className="px-3 py-3 text-right font-medium">Cambio neto</th>
                <th className="px-3 py-3 text-right font-medium">Limpio en mano hoy</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row, idx) => {
                const isBest = idx === 0;
                const isHighlighted = highlightSlug === row.slug;
                const isExpanded = expandedId === row.id;
                const totalFeeUsd = row.fixedFeeUsd + row.percentFeeUsd;

                return (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                      isHighlighted
                        ? 'bg-sky-50/50 dark:bg-sky-950/25'
                        : isBest
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : ''
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2 align-top font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/cobrar-exterior/${row.slug}`)}
                          className="text-left text-sm font-semibold text-slate-900 hover:text-emerald-700 hover:underline dark:text-slate-100 dark:hover:text-emerald-400 cursor-pointer"
                        >
                          {row.providerName}
                        </button>
                        {isBest && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            · Más pesos hoy
                          </span>
                        )}
                        {row.sponsored && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · Patrocinado
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.category} · {row.settlementTime}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <span>{isExpanded ? 'Ocultar paso a paso' : 'Ver recorrido y costos'}</span>
                        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>

                      {isExpanded && (
                        <ol className="mt-2.5 list-decimal space-y-1 border-t border-slate-200 pl-4 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                          {row.routeSteps.map((step, si) => (
                            <li key={si}>{step}</li>
                          ))}
                        </ol>
                      )}
                    </td>
                    <td className="hidden px-3 py-3.5 text-right align-top font-mono text-sm text-slate-700 tabular-nums sm:table-cell dark:text-slate-300">
                      <div>-US$ {totalFeeUsd.toFixed(2)}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Neto US$ {row.netUsdBeforeFx.toFixed(0)}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono text-sm text-slate-700 tabular-nums dark:text-slate-300">
                      <div>${Math.round(row.effectiveFxRate).toLocaleString('es-AR')}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        -{row.lossVsMidMarketPct.toFixed(1)}% costo total
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <div
                        className={`font-mono text-base font-bold tabular-nums ${
                          isBest
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        ${Math.round(row.netArsInHand).toLocaleString('es-AR')}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {isBest ? 'Máximo hoy' : `-$${Math.round(row.diffVsBestArs).toLocaleString('es-AR')} vs. #1`}
                      </div>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right align-top">
                      <a
                        href={row.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() => trackAffiliateClick(row.slug || row.id, 'freelance')}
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
    </div>
  );
}
