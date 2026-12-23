import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import type { MarketSnapshot } from '../shared/types.ts';
import { HistoryChart } from './HistoryChart.tsx';

interface MarketStripProps {
  snapshot: MarketSnapshot;
  refreshing: boolean;
  refreshMessage: string | null;
  onRefresh: () => void;
}

export function MarketStrip({ snapshot, refreshing, refreshMessage, onRefresh }: MarketStripProps) {
  const [showChart, setShowChart] = useState(false);

  const cards = [
    snapshot.quotes.oficial,
    snapshot.quotes.mep,
    snapshot.quotes.cripto,
    snapshot.quotes.tarjeta,
  ];

  const updatedTime = new Date(snapshot.updatedAt).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const sourceLabel =
    snapshot.sourceStatus === 'live'
      ? 'Datos en vivo'
      : snapshot.sourceStatus === 'partial'
        ? 'Datos parciales'
        : 'Referencia en caché';

  return (
    <section
      aria-label="Cotizaciones de referencia en Argentina"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/90"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-800 dark:text-slate-200">Referencias del mercado (AR)</span>
          <span aria-hidden="true">·</span>
          <span>{sourceLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Actualizado {updatedTime} hs</span>
          <span aria-hidden="true">·</span>
          <span>Caché cada {snapshot.refreshIntervalMinutes} min</span>
        </div>

        <div className="flex items-center gap-3">
          {refreshMessage && (
            <span className="text-xs text-emerald-700 dark:text-emerald-400">{refreshMessage}</span>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Actualizar</span>
          </button>
          <button
            type="button"
            onClick={() => setShowChart((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{showChart ? 'Ocultar histórico' : 'Ver histórico'}</span>
            {showChart ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4 dark:border-slate-800">
        {cards.map((q) => {
          const isUp = q.change24hPct > 0;
          const isDown = q.change24hPct < 0;
          return (
            <div key={q.code} className="min-w-0">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{q.label}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                  ${Math.round(q.sell).toLocaleString('es-AR')}
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isDown
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : isUp
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isUp ? '+' : ''}
                  {q.change24hPct.toFixed(2)}%
                </span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {q.buy > 0 ? (
                  <span className="font-mono tabular-nums">Compra ${Math.round(q.buy).toLocaleString('es-AR')}</span>
                ) : (
                  <span>Oficial + 30% percepción</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showChart && (
        <div className="mt-4">
          <HistoryChart history={snapshot.history30d} />
        </div>
      )}
    </section>
  );
}
