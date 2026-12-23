import { useMemo, useState } from 'react';
import type { HistoricalDay } from '../shared/types.ts';

export interface HistoryChartProps {
  history: HistoricalDay[];
  title?: string;
  currencyLabel?: string; // e.g., '1 USD', '1 Real (BRL)', '1 Euro (EUR)', '1.000 CLP', '100 UYU'
  fxPerUsd?: number; // Local currency units per 1 USD (e.g. 5.75 for BRL, 0.92 for EUR, 1 for USD)
  unitMultiplier?: number; // Multiplier for readable unit (e.g. 1000 for CLP, 100 for UYU, 1 for BRL/EUR/USD)
  borderless?: boolean;
}

function formatChartArs(value: number): string {
  if (value >= 500) {
    return `$${Math.round(value).toLocaleString('es-AR')}`;
  }
  if (value >= 50) {
    return `$${value.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  }
  return `$${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function HistoryChart({
  history,
  title,
  currencyLabel = '1 USD',
  fxPerUsd = 1,
  unitMultiplier = 1,
  borderless = false,
}: HistoryChartProps) {
  const [range, setRange] = useState<'7d' | '30d'>('30d');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const safeFx = fxPerUsd > 0 ? fxPerUsd : 1;
  const scaleFactor = unitMultiplier / safeFx;

  const convertedHistory = useMemo(
    () =>
      history.map((d) => ({
        date: d.date,
        oficial: d.oficial * scaleFactor,
        mep: d.mep * scaleFactor,
        cripto: d.cripto * scaleFactor,
        tarjeta: d.tarjeta * scaleFactor,
      })),
    [history, scaleFactor]
  );

  const data = range === '7d' ? convertedHistory.slice(-7) : convertedHistory;
  if (data.length < 2) return null;

  const width = 760;
  const height = 210;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = data.flatMap((d) => [d.oficial, d.mep, d.cripto, d.tarjeta]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const step = rawMax >= 1000 ? 10 : rawMax >= 100 ? 5 : rawMax >= 20 ? 1 : 0.2;
  const minVal = Math.floor((rawMin * 0.985) / step) * step;
  const maxVal = Math.ceil((rawMax * 1.015) / step) * step;
  const span = Math.max(0.1, maxVal - minVal);

  const xAt = (i: number) => padL + (i / (data.length - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;

  const buildPath = (key: 'oficial' | 'mep' | 'cripto' | 'tarjeta') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(d[key]).toFixed(1)}`).join(' ');

  const activePoint = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : data[data.length - 1];
  const yTicks = [minVal, minVal + span * 0.5, maxVal];
  const resolvedTitle = title ?? `Evolución últimos ${range === '7d' ? '7' : '30'} días (ARS por ${currencyLabel})`;
  const isNonUsd = currencyLabel !== '1 USD';

  return (
    <div className={borderless ? '' : 'border-t border-slate-200 pt-5 dark:border-slate-800'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{resolvedTitle}</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {activePoint.date} · Tarjeta{' '}
            <span className="font-mono font-medium text-rose-600 dark:text-rose-400 tabular-nums">
              {formatChartArs(activePoint.tarjeta)}
            </span>{' '}
            · {isNonUsd ? 'PIX / Cripto' : 'Cripto'}{' '}
            <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatChartArs(activePoint.cripto)}
            </span>{' '}
            · MEP{' '}
            <span className="font-mono font-medium text-sky-600 dark:text-sky-400 tabular-nums">
              {formatChartArs(activePoint.mep)}
            </span>{' '}
            · Oficial{' '}
            <span className="font-mono font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              {formatChartArs(activePoint.oficial)}
            </span>
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setRange('7d');
              setHoverIdx(null);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              range === '7d'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            7 días
          </button>
          <button
            type="button"
            onClick={() => {
              setRange('30d');
              setHoverIdx(null);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              range === '30d'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            30 días
          </button>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full min-w-[520px] select-none"
          role="img"
          aria-label={`Gráfico histórico en pesos argentinos por ${currencyLabel}`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {yTicks.map((val, idx) => {
            const y = yAt(val);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
                >
                  {formatChartArs(val)}
                </text>
              </g>
            );
          })}

          <path d={buildPath('tarjeta')} fill="none" stroke="#e11d48" strokeWidth="1.75" strokeDasharray="4 3" />
          <path d={buildPath('cripto')} fill="none" stroke="#10b981" strokeWidth="2.2" />
          <path d={buildPath('mep')} fill="none" stroke="#0284c7" strokeWidth="2" />
          <path d={buildPath('oficial')} fill="none" stroke="#64748b" strokeWidth="1.5" />

          {hoverIdx !== null && data[hoverIdx] && (
            <line
              x1={xAt(hoverIdx)}
              x2={xAt(hoverIdx)}
              y1={padT}
              y2={height - padB}
              className="stroke-slate-400/60 dark:stroke-slate-600"
              strokeWidth="1"
            />
          )}

          {data.map((d, i) => (
            <g key={d.date}>
              <rect
                x={xAt(i) - plotW / data.length / 2}
                y={padT}
                width={plotW / data.length}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
              {(i === 0 || i === Math.floor(data.length / 2) || i === data.length - 1) && (
                <text
                  x={xAt(i)}
                  y={height - 8}
                  textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                  className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
                >
                  {d.date.slice(5)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>

      {isNonUsd && (
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Serie convertida automáticamente a pesos por {currencyLabel} usando la paridad vigente de mercado (1 USD ={' '}
          <span className="font-mono tabular-nums">{safeFx.toLocaleString('es-AR', { maximumFractionDigits: 2 })}</span>{' '}
          en moneda local).
        </p>
      )}
    </div>
  );
}
