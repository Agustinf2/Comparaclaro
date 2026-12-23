import { ArrowUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { trackAffiliateClick } from '../lib/analytics.ts';
import { calculateYieldComparison } from '../shared/rulesEngine.ts';
import type { PersistedYieldConfig, YieldComparisonRow } from '../shared/types.ts';

const INSTRUMENT_FILTERS: Array<{ id: 'all' | YieldComparisonRow['instrumentType']; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'Billetera remunerada', label: 'Billeteras cripto' },
  { id: 'FCI en USD', label: 'FCI en USD' },
  { id: 'Broker ALyC', label: 'Brokers ALyC' },
  { id: 'Cuenta en EE. UU.', label: 'Cuentas EE. UU.' },
];

const HORIZON_OPTIONS = [
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '1 año' },
];

interface YieldsComparatorProps {
  yieldOverrides?: Record<string, PersistedYieldConfig>;
}

export function YieldsComparator({ yieldOverrides }: YieldsComparatorProps) {
  const [capitalInput, setCapitalInput] = useState<string>('5000');
  const [days, setDays] = useState<number>(365);
  const [instrumentFilter, setInstrumentFilter] = useState<'all' | YieldComparisonRow['instrumentType']>('all');

  const capitalUsd = Math.max(10, Number.parseFloat(capitalInput.replace(',', '.')) || 5000);

  const rows = useMemo(
    () => calculateYieldComparison({ capitalUsd, days, instrumentFilter }, yieldOverrides),
    [capitalUsd, days, instrumentFilter, yieldOverrides]
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="yield-capital"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Capital a invertir (USD / Stablecoins)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-slate-400">
                US$
              </span>
              <input
                id="yield-capital"
                type="number"
                min="10"
                step="500"
                value={capitalInput}
                onChange={(e) => setCapitalInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-12 pr-3 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Horizonte estimado
            </span>
            <div className="mt-1.5 inline-flex w-full items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/90">
              {HORIZON_OPTIONS.map((h) => (
                <button
                  key={h.days}
                  type="button"
                  onClick={() => setDays(h.days)}
                  className={`flex-1 rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    days === h.days
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-4 dark:border-slate-800">
          {INSTRUMENT_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setInstrumentFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                instrumentFilter === f.id
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="py-3 pl-5 pr-2 font-medium">#</th>
                <th className="px-3 py-3 font-medium">Plataforma e instrumento</th>
                <th className="px-3 py-3 text-right font-medium">TNA / TEA</th>
                <th className="hidden px-3 py-3 text-right font-medium md:table-cell">Liquidez · Riesgo</th>
                <th className="px-3 py-3 text-right font-medium">Ganancia ({days}d)</th>
                <th className="py-3 pl-3 pr-5 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row, idx) => {
                const isBest = idx === 0;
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
                          {row.providerName} — {row.instrumentName}
                        </span>
                        {row.sponsored && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">· Patrocinado</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.instrumentType} · {row.asset} · Mínimo US$ {row.minUsd} · {row.custodyNote}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono tabular-nums">
                      <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                        {row.tnaPct.toFixed(2)}% TNA
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.teaPct.toFixed(2)}% TEA
                      </div>
                    </td>
                    <td className="hidden px-3 py-3.5 text-right align-top text-xs text-slate-600 md:table-cell dark:text-slate-300">
                      <div>{row.liquidity}</div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">Riesgo: {row.riskLevel}</div>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top font-mono tabular-nums">
                      <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                        +US$ {row.projectedGainUsd.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Final US$ {row.projectedFinalUsd.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                      </div>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right align-top">
                      <a
                        href={row.affiliateUrl}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() => trackAffiliateClick(row.slug || row.id, 'yields')}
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

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Tasas nominales anuales de referencia histórica/vigente con fines informativos. Los rendimientos variables en FCI y DeFi no garantizan resultados futuros.
      </p>
    </div>
  );
}
