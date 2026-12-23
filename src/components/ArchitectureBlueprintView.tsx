import type { WorkerStats } from '../hooks/useMarketData.ts';
import type { MarketSnapshot } from '../shared/types.ts';

interface ArchitectureBlueprintViewProps {
  snapshot: MarketSnapshot;
  workerStats: WorkerStats | null;
  onNavigate: (path: string) => void;
}

export function ArchitectureBlueprintView({
  snapshot,
  workerStats,
  onNavigate,
}: ArchitectureBlueprintViewProps) {
  const stackItems = [
    {
      layer: 'Frontend + SEO (SSR / ISR)',
      choice: 'Next.js (App Router) o Astro + React + Tailwind CSS',
      why: 'Pre-renderizado SSR/ISR con revalidación cada 15 min, metadatos dinámicos por ruta, JSON-LD nativo y Core Web Vitals > 95.',
    },
    {
      layer: 'Worker desacoplado',
      choice: 'Cloudflare Workers (Cron Trigger) o Node/TypeScript en Railway/Fly.io',
      why: 'Consulta APIs públicas cada 10–15 min en segundo plano, normaliza spreads y escribe snapshots sin bloquear nunca al usuario.',
    },
    {
      layer: 'Base de datos + Caché',
      choice: 'PostgreSQL (Supabase / Neon) + Upstash Redis',
      why: 'Postgres guarda catálogo, reglas fiscales por país e historial diario; Redis sirve el último snapshot en < 15 ms.',
    },
    {
      layer: 'Hosting y costo inicial',
      choice: 'Vercel (Hobby/Pro) + Supabase Free + Upstash Free',
      why: 'Arranque en USD 0–10/mes soportando cientos de miles de visitas SEO antes de escalar infraestructura.',
    },
  ];

  const dbTables = [
    { name: 'countries', cols: 'code (AR, UY, CL, BR), currency_code, active, locale, created_at' },
    { name: 'providers', cols: 'id, slug, name, category, country_codes[], affiliate_url, is_sponsored, metadata_json' },
    { name: 'raw_quotes', cols: 'id, country_code, source, pair, buy_rate, sell_rate, captured_at (índice compuesto)' },
    { name: 'tax_rules', cols: 'id, country_code, rule_key (iva_digital, percepcion_30, iibb), rate_pct, valid_from, valid_to' },
    { name: 'fee_schedules', cols: 'id, provider_id, vertical, origin_type, fixed_fee_usd, pct_fee, settlement_sla' },
    { name: 'seo_entities', cols: 'id, vertical, slug, title_tpl, meta_desc_tpl, faq_json, default_params_json' },
  ];

  const weeks = [
    {
      week: 'Semana 1',
      title: 'Cimientos, Worker y Motor de Reglas',
      tasks: [
        'Modelar esquema Postgres + Redis y levantar cron worker cada 12 min (DolarApi + CriptoYa).',
        'Implementar motor de reglas puro en TypeScript desacoplado de las fuentes (impuestos AR + comisiones).',
        'Exponer API interna /api/snapshot y /api/compare/* con respuesta 100% desde caché.',
      ],
    },
    {
      week: 'Semana 2',
      title: 'Fase 1 MVP: Suscripciones USD + Cobrar del Exterior',
      tasks: [
        'Construir tablas ordenadas de mejor a peor precio/neto en mano con desglose de fórmula por fila.',
        'Agregar calculadoras interactivas, selector de jurisdicción IIBB y presets (ChatGPT, Netflix, Steam, AWS).',
        'Integrar gráfico histórico de 7/30 días, modo claro/oscuro y diseño mobile-first.',
      ],
    },
    {
      week: 'Semana 3',
      title: 'SEO Programático, PWA y Monetización Nativa',
      tasks: [
        'Generar rutas limpias (/suscripciones/:slug, /cobrar-exterior/:slug, /cotizacion-:slug) con SSR/ISR y sitemap dinámico.',
        'Inyectar OpenGraph, canonicals y JSON-LD (WebApplication + FAQPage) por cada entidad.',
        'Activar PWA instalable con caché offline, enlaces de afiliados con tracking UTM y espacios patrocinados transparentes.',
      ],
    },
    {
      week: 'Semana 4',
      title: 'QA, Performance, Analítica y Lanzamiento',
      tasks: [
        'Auditar Core Web Vitals, contraste AA y resiliencia ante caídas de APIs externas (circuit breaker + fallback).',
        'Instrumentar eventos de conversión (clics en afiliados, uso de calculadoras, retención PWA) y Google Search Console.',
        'Lanzamiento público en comunidades tech/freelance de Argentina y preparación de datos para Fase 2 (Viajes).',
      ],
    },
  ];

  const folderTree = `comparaclaro/
├── apps/web/                     # Frontend + SSR/ISR + PWA
│   ├── app/
│   │   ├── page.tsx              # Hub principal (Suscripciones USD)
│   │   ├── suscripciones/[slug]/ # SEO: /suscripciones/chatgpt, /netflix
│   │   ├── cobrar-exterior/[slug]/ # SEO: /cobrar-exterior/wise, /dolarapp
│   │   ├── cotizacion-[slug]/    # SEO: /cotizacion-belo, /cotizacion-lemon
│   │   ├── pagar-exterior/[slug]/# Fase 2: /pagar-exterior/brasil, /chile
│   │   └── rendimientos-usd/     # Fase 3: TNA/TEA y liquidez
│   └── public/                   # Manifest PWA + íconos 192/512/maskable
├── packages/rules-engine/        # Motor puro multi-país (AR -> LATAM)
│   ├── countries/ar.rules.ts     # IVA digital, percepciones, IIBB, Comex
│   ├── calculators/              # subscriptions, freelance, travel, yields
│   └── seo/                      # Plantillas de títulos, FAQs y JSON-LD
└── services/quote-worker/        # Cron Worker independiente (cada 10-15 min)
    ├── adapters/                 # dolarapi.ts, criptoya.ts, bcra.ts
    ├── normalizer.ts             # Unifica formatos y valida outliers
    └── cache-writer.ts           # Upstash Redis (vivo) + Postgres (histórico)`;

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Documento técnico interactivo · Multi-módulo Argentina → LATAM
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          Arquitectura del Hub Financiero y Plan MVP (4 semanas)
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Esta misma aplicación ya ejecuta el flujo desacoplado real: un worker en Express consulta cotizaciones cada{' '}
          {snapshot.refreshIntervalMinutes} minutos, las cachea en servidor y las combina con un motor de reglas independiente.
        </p>
      </div>

      {/* 1. Recommended Stack */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          01. Stack tecnológico recomendado
        </h2>
        <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {stackItems.map((item) => (
            <div key={item.layer} className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-12">
              <div className="text-xs font-semibold text-slate-500 sm:col-span-3 dark:text-slate-400">
                {item.layer}
              </div>
              <div className="text-sm font-semibold text-slate-900 sm:col-span-4 dark:text-slate-100">
                {item.choice}
              </div>
              <div className="text-sm text-slate-600 sm:col-span-5 dark:text-slate-400">
                {item.why}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Data Flow (Live) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          02. Flujo de datos desacoplado (Worker → Caché/DB → API → Frontend)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
          {[
            {
              step: '1. Worker en segundo plano',
              desc: 'Cron cada 12 min consulta DolarApi y CriptoYa con timeout estricto (6s) y fallback ante caídas.',
              meta: `Ciclos ejecutados: ${workerStats?.refreshCount ?? 1}`,
            },
            {
              step: '2. Caché / Base de datos',
              desc: 'Normaliza cotizaciones y spreads por billetera; guarda el último snapshot en memoria/Redis y serie diaria en DB.',
              meta: `Fuente actual: ${snapshot.sourceStatus}`,
            },
            {
              step: '3. Motor de reglas + API',
              desc: 'Aplica impuestos locales (IVA 21%, percepción 30%, IIBB) y comisiones separadas de los datos crudos.',
              meta: 'Endpoints: /api/snapshot, /api/compare/*',
            },
            {
              step: '4. Frontend SSR/ISR + PWA',
              desc: 'Nunca golpea APIs externas. Inyecta meta tags + JSON-LD por ruta y funciona offline con último snapshot.',
              meta: 'Latencia de lectura < 15 ms',
            },
          ].map((node) => (
            <div
              key={node.step}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{node.step}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{node.desc}</p>
              <div className="mt-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">{node.meta}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Database Schema & Folder Structure */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            03. Esquema de base de datos multi-país
          </h2>
          <div className="mt-4 space-y-3">
            {dbTables.map((t) => (
              <div key={t.name} className="border-b border-slate-200 pb-3 last:border-b-0 last:pb-0 dark:border-slate-800">
                <div className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {t.name}
                </div>
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{t.cols}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Estructura de carpetas (Monorepo escalable)
          </h2>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
            {folderTree}
          </pre>
        </div>
      </section>

      {/* 4. 4-Week MVP Plan */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          04. Plan de desarrollo del MVP en 4 semanas
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {weeks.map((w) => (
            <div
              key={w.week}
              className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{w.week}</div>
              <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{w.title}</h3>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {w.tasks.map((task, ti) => (
                  <li key={ti} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                    <span>{task}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Probá las rutas SEO programáticas en vivo con los comparadores ya integrados.</span>
          <button
            type="button"
            onClick={() => onNavigate('/suscripciones/chatgpt')}
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
          >
            Abrir ejemplo /suscripciones/chatgpt
          </button>
        </div>
      </section>
    </div>
  );
}
