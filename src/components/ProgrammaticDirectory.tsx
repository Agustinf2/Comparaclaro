import { PROVIDER_PROFILES, SUBSCRIPTION_SERVICES, TRAVEL_DESTINATIONS } from '../shared/catalog.ts';

interface ProgrammaticDirectoryProps {
  onNavigate: (path: string) => void;
}

export function ProgrammaticDirectory({ onNavigate }: ProgrammaticDirectoryProps) {
  return (
    <section
      aria-label="Directorio de comparadores y cotizaciones"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Guías rápidas por servicio, billetera y destino
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Precios actualizados en tiempo real con impuestos, comisiones y preguntas frecuentes
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Suscripciones en USD ({SUBSCRIPTION_SERVICES.length})
          </h3>
          <ul className="mt-2.5 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 md:grid-cols-1">
            {SUBSCRIPTION_SERVICES.slice(0, 10).map((s) => (
              <li key={s.slug}>
                <button
                  type="button"
                  onClick={() => onNavigate(`/suscripciones/${s.slug}`)}
                  className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
                >
                  Cuánto sale {s.name} hoy
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Cobrar del exterior y cotizaciones
          </h3>
          <ul className="mt-2.5 space-y-2 text-sm">
            {PROVIDER_PROFILES.slice(0, 3).map((p) => (
              <li key={p.slug}>
                <button
                  type="button"
                  onClick={() => onNavigate(`/cobrar-exterior/${p.slug}`)}
                  className="text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
                >
                  Cobrar del exterior con {p.name}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/cotizacion-belo')}
                className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
              >
                Cotización Belo hoy (USDT/ARS)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/cotizacion-lemon')}
                className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
              >
                Cotización Lemon hoy (USDT/ARS)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/cotizacion-cocos')}
                className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
              >
                Cotización Cocos Pay hoy (PIX / USD)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/cotizacion-fiwind')}
                className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
              >
                Cotización Fiwind hoy (USDT/ARS)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/cotizacion-prex')}
                className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
              >
                Cotización Prex hoy (PIX / USD)
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/cotizacion-mercadopago')}
                className="text-left text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
              >
                Cotización Mercado Pago PIX Brasil
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Pagar en el exterior por destino
          </h3>
          <ul className="mt-2.5 space-y-2 text-sm">
            {TRAVEL_DESTINATIONS.map((d) => (
              <li key={d.slug}>
                <button
                  type="button"
                  onClick={() => onNavigate(`/pagar-exterior/${d.slug}`)}
                  className="text-slate-700 hover:text-emerald-700 hover:underline dark:text-slate-300 dark:hover:text-emerald-400 cursor-pointer"
                >
                  Cómo pagar en {d.name} ({d.currencyCode})
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
