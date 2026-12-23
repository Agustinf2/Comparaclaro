import { ArrowRight } from 'lucide-react';
import type { MarketSnapshot } from '../shared/types.ts';

interface MethodologyViewProps {
  snapshot: MarketSnapshot;
  onNavigate: (path: string) => void;
}

export function MethodologyView({ snapshot, onNavigate }: MethodologyViewProps) {
  const { rules } = snapshot;

  return (
    <article className="space-y-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Transparencia y fuentes de datos</span>
          <span aria-hidden="true">·</span>
          <span>Actualización cada {snapshot.refreshIntervalMinutes} minutos</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          Metodología de cálculo de ComparaClaro
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
          Explicamos de dónde salen las cotizaciones en tiempo real, qué impuestos y comisiones aplica nuestro motor de cálculo y cómo garantizamos la independencia de cada ranking.
        </p>
      </header>

      {/* Section 1: Data sources */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          1. Fuentes de cotizaciones en tiempo real
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Tipos de cambio de referencia
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Consultamos Dólar Oficial (Banco Nación / minorista), Dólar MEP, Contado con Liquidación (CCL), Blue y Dólar Tarjeta a través de APIs públicas de mercado (DolarApi) en un proceso de servidor cada {snapshot.refreshIntervalMinutes} minutos.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Spreads reales por billetera
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Para cotizaciones USDT/USDC en pesos relevamos precios de compra y venta efectivos en exchanges y billeteras locales (Belo, Lemon, Fiwind, Ripio, Buenbit, SatoshiTango y Binance P2P) vía CriptoYa.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Historial de cierres diarios
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Los cierres verificados se almacenan en base de datos para mostrar la evolución de los últimos 30 días y la brecha entre el dólar cripto, el MEP y el dólar tarjeta.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Active AR Tax & Fee Rules */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          2. Parámetros fiscales y fórmulas vigentes (Argentina)
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Las fórmulas se mantienen separadas de los precios crudos para adaptarse de inmediato ante cambios normativos o al expandir la plataforma a otros países de LATAM.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Concepto</th>
                <th className="py-2.5 pr-4 font-medium">Valor aplicado hoy</th>
                <th className="py-2.5 font-medium">Dónde impacta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                  IVA Servicios Digitales
                </td>
                <td className="py-3 pr-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {rules.ivaDigitalPct}%
                </td>
                <td className="py-3 text-slate-600 dark:text-slate-400">
                  Suscripciones y plataformas del exterior pagadas con tarjeta emitida en Argentina (ej. Netflix, Spotify, ChatGPT, Steam).
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                  Percepción Ganancias (Dólar Tarjeta)
                </td>
                <td className="py-3 pr-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {rules.percepcionGananciasPct}%
                </td>
                <td className="py-3 text-slate-600 dark:text-slate-400">
                  Consumos en moneda extranjera cancelados en pesos al cierre del resumen. Se evita pagando con dólares propios (MEP) antes del vencimiento.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                  Ingresos Brutos (IIBB) provincial
                </td>
                <td className="py-3 pr-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {rules.iibbByProvince.caba.ratePct}% CABA · {rules.iibbByProvince.pba.ratePct}% PBA · {rules.iibbByProvince.cordoba.ratePct}% Cba
                </td>
                <td className="py-3 text-slate-600 dark:text-slate-400">
                  Configurable por provincia en el comparador de suscripciones según domicilio fiscal del titular.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                  Cupo Exportación de Servicios (Comex)
                </td>
                <td className="py-3 pr-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  USD {rules.comexAnnualLimitUsd.toLocaleString('es-AR')} / año
                </td>
                <td className="py-3 text-slate-600 dark:text-slate-400">
                  Referencia informativa para freelancers que ingresan divisas directo a banco local con Factura E sin pesificación obligatoria dentro del cupo.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-950/60">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Suscripciones y viajes al exterior
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Calculamos el costo final en pesos multiplicando el monto en USD (o moneda local convertida a USD) por la cotización efectiva de cada medio de pago, sumando comisiones explícitas e impuestos aplicables. Las filas se ordenan siempre de menor a mayor total a pagar.
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-950/60">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Cobrar del exterior y rendimientos USD
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              En cobros freelance restamos comisiones fijas (USD) y porcentuales (%) antes de convertir el saldo neto al tipo de cambio de salida real de cada ruta, ordenando de mayor a menor dinero limpio en mano. En rendimientos USD convertimos la TNA informada a TEA compuesta y proyectamos la ganancia según el plazo elegido.
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: Editorial independence & monetization */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          3. Independencia del ranking y modelo de financiamiento
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          ComparaClaro es gratuito para los usuarios y se sostiene mediante enlaces de referidos contextuales, anuncios display no intrusivos y espacios patrocinados claramente identificados.
        </p>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          <li>
            <strong className="text-slate-800 dark:text-slate-200">Orden matemático estricto:</strong> ninguna plataforma puede pagar para alterar su posición en una tabla comparativa. El puesto #1 siempre corresponde al mejor precio o rendimiento calculado con los datos vigentes.
          </li>
          <li>
            <strong className="text-slate-800 dark:text-slate-200">Etiquetado explícito:</strong> cuando una fintech participa como sponsor o socio comercial, su espacio o fila se identifica de forma visible como <em>Patrocinado</em>.
          </li>
          <li>
            <strong className="text-slate-800 dark:text-slate-200">Sin costo extra para vos:</strong> abrir una cuenta desde nuestros enlaces de afiliados nunca encarece las comisiones y, en varios casos, incluye bonificaciones de bienvenida.
          </li>
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
          >
            <span>Ir al comparador de suscripciones</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/privacidad')}
            className="text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            Política de Privacidad
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/terminos')}
            className="text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            Términos de Uso y Aviso Financiero
          </button>
        </div>
      </section>
    </article>
  );
}
