import { Lock, Moon, Sun, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import { ArchitectureBlueprintView } from './components/ArchitectureBlueprintView.tsx';
import { FreelanceComparator } from './components/FreelanceComparator.tsx';
import { LegalView } from './components/LegalView.tsx';
import { MarketStrip } from './components/MarketStrip.tsx';
import { MethodologyView } from './components/MethodologyView.tsx';
import { ProgrammaticDetailView } from './components/ProgrammaticDetailView.tsx';
import { ProgrammaticDirectory } from './components/ProgrammaticDirectory.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SubscriptionsComparator } from './components/SubscriptionsComparator.tsx';
import { TravelComparator } from './components/TravelComparator.tsx';
import { YieldsComparator } from './components/YieldsComparator.tsx';
import { useFirestoreConfig } from './hooks/useFirestoreConfig.ts';
import { useMarketData } from './hooks/useMarketData.ts';
import { useRoute } from './hooks/useRoute.ts';
import { ensureGa4Loaded } from './lib/analytics.ts';
import { applyFirestoreOverridesToSnapshot } from './shared/rulesEngine.ts';
import { resolveSeoMetadata } from './shared/seo.ts';

type PrimaryTab =
  | 'suscripciones'
  | 'cobrar'
  | 'viajes'
  | 'rendimientos'
  | 'metodologia'
  | 'privacidad'
  | 'terminos'
  | 'arquitectura'
  | 'admin';

function resolveActiveTab(pathname: string): PrimaryTab {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/cobrar-exterior') || pathname.startsWith('/cotizacion-')) return 'cobrar';
  if (pathname.startsWith('/pagar-exterior')) return 'viajes';
  if (pathname.startsWith('/rendimientos-usd')) return 'rendimientos';
  if (pathname.startsWith('/metodologia')) return 'metodologia';
  if (pathname.startsWith('/privacidad')) return 'privacidad';
  if (pathname.startsWith('/terminos')) return 'terminos';
  if (pathname.startsWith('/arquitectura')) return 'arquitectura';
  return 'suscripciones';
}

function isProgrammaticDetailRoute(pathname: string): boolean {
  return (
    pathname.startsWith('/suscripciones/') ||
    pathname.startsWith('/cobrar-exterior/') ||
    pathname.startsWith('/cotizacion-') ||
    pathname.startsWith('/pagar-exterior/')
  );
}

export default function App() {
  const {
    snapshot,
    workerStats,
    loading,
    refreshing,
    refreshMessage,
    error,
    isOnline,
    triggerManualRefresh,
  } = useMarketData();

  const {
    user,
    authReady,
    isAdmin,
    overrides,
    saveRateHistoryEntry,
    deleteRateHistoryEntry,
    saveProviderConfig,
    saveYieldConfig,
    saveTaxConfig,
    saveMonetizationConfig,
  } = useFirestoreConfig();

  const effectiveSnapshot = useMemo(
    () => (snapshot ? applyFirestoreOverridesToSnapshot(snapshot, overrides) : null),
    [snapshot, overrides]
  );

  const { pathname, navigate } = useRoute(effectiveSnapshot ?? undefined);

  const [darkMode, setDarkMode] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('comparaclaro_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    ensureGa4Loaded(overrides.monetization?.ga4MeasurementId);
  }, [overrides.monetization?.ga4MeasurementId]);

  const activeTab = resolveActiveTab(pathname);
  const isDetail = isProgrammaticDetailRoute(pathname);
  const seo = resolveSeoMetadata(pathname, effectiveSnapshot ?? undefined);

  const navItems: Array<{ id: PrimaryTab; label: string; href: string }> = [
    { id: 'suscripciones', label: 'Suscripciones', href: '/' },
    { id: 'cobrar', label: 'Cobrar exterior', href: '/cobrar-exterior' },
    { id: 'viajes', label: 'Viajes', href: '/pagar-exterior' },
    { id: 'rendimientos', label: 'Rendimientos', href: '/rendimientos-usd' },
    { id: 'metodologia', label: 'Metodología', href: '/metodologia' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0B1120]/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            ComparaClaro
          </a>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.href);
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-emerald-700 underline decoration-emerald-500 decoration-2 underline-offset-8 dark:text-emerald-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (PWA Install) */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Workspace Utility Row (Mobile nav + Country indicator + Theme Switch) */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-200">Argentina (ARS / USD)</span>
            <span aria-hidden="true">·</span>
            <span>Escalable a UY, CL, BR</span>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'admin'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin activo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Modo claro</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Modo oscuro</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile navigation strip (scrollable single-line tabs on < md) */}
        <div className="mb-6 flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-1 md:hidden dark:bg-slate-800/80">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.href)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {error}
          </div>
        )}

        {/* Loading skeleton */}
        {loading || !effectiveSnapshot ? (
          <div className="space-y-6" aria-busy="true">
            <div className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Live Market Reference Strip */}
            <MarketStrip
              snapshot={effectiveSnapshot}
              refreshing={refreshing}
              refreshMessage={refreshMessage}
              onRefresh={triggerManualRefresh}
            />

            {/* Main View Routing */}
            {activeTab === 'admin' ? (
              <AdminPanelView
                snapshot={effectiveSnapshot}
                user={user}
                authReady={authReady}
                isAdmin={isAdmin}
                overrides={overrides}
                onSaveRateHistory={saveRateHistoryEntry}
                onDeleteRateHistory={deleteRateHistoryEntry}
                onSaveProvider={saveProviderConfig}
                onSaveYield={saveYieldConfig}
                onSaveTax={saveTaxConfig}
                onSaveMonetization={saveMonetizationConfig}
              />
            ) : isDetail ? (
              <ProgrammaticDetailView
                pathname={pathname}
                snapshot={effectiveSnapshot}
                providerOverrides={overrides.providers}
                onNavigate={navigate}
              />
            ) : activeTab === 'metodologia' ? (
              <MethodologyView snapshot={effectiveSnapshot} onNavigate={navigate} />
            ) : activeTab === 'privacidad' || activeTab === 'terminos' ? (
              <LegalView mode={activeTab} onNavigate={navigate} />
            ) : activeTab === 'arquitectura' ? (
              <ArchitectureBlueprintView
                snapshot={effectiveSnapshot}
                workerStats={workerStats}
                onNavigate={navigate}
              />
            ) : (
              <div className="space-y-6">
                {/* Section Hero */}
                <section>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {activeTab === 'suscripciones'
                        ? 'Suscripciones y compras en USD'
                        : activeTab === 'cobrar'
                          ? 'Freelancers y exportación de servicios'
                          : activeTab === 'viajes'
                            ? 'Pagos internacionales multi-destino'
                            : 'Rendimientos en dólares y stablecoins'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Ordenado de mejor a peor precio hoy</span>
                  </div>
                  <h1 className="mt-2 max-w-3xl text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
                    {seo.h1}
                  </h1>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
                    {seo.subtitle}
                  </p>
                </section>

                {/* Active Comparator Module */}
                {activeTab === 'suscripciones' && (
                  <SubscriptionsComparator
                    snapshot={effectiveSnapshot}
                    providerOverrides={overrides.providers}
                    onNavigate={navigate}
                  />
                )}
                {activeTab === 'cobrar' && (
                  <FreelanceComparator
                    snapshot={effectiveSnapshot}
                    providerOverrides={overrides.providers}
                    onNavigate={navigate}
                  />
                )}
                {activeTab === 'viajes' && (
                  <TravelComparator
                    snapshot={effectiveSnapshot}
                    providerOverrides={overrides.providers}
                    onNavigate={navigate}
                  />
                )}
                {activeTab === 'rendimientos' && (
                  <YieldsComparator yieldOverrides={overrides.yields} />
                )}
              </div>
            )}

            {/* Production AdSlot (renders only when AdSense or direct sponsor is active in /admin) */}
            {activeTab !== 'admin' && <AdSlot config={overrides.monetization} />}

            {/* Internal Programmatic SEO Directory */}
            <ProgrammaticDirectory onNavigate={navigate} />
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white py-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 dark:text-slate-400">
          <div>
            <span className="font-display font-semibold text-slate-800 dark:text-slate-200">ComparaClaro</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Información financiera orientativa en tiempo real para Argentina y LATAM.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/metodologia"
              onClick={(e) => {
                e.preventDefault();
                navigate('/metodologia');
              }}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              Metodología
            </a>
            <a
              href="/privacidad"
              onClick={(e) => {
                e.preventDefault();
                navigate('/privacidad');
              }}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              Privacidad
            </a>
            <a
              href="/terminos"
              onClick={(e) => {
                e.preventDefault();
                navigate('/terminos');
              }}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              Términos
            </a>
            <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-slate-200">
              Sitemap XML
            </a>
          </div>
        </div>
      </footer>

      {/* Offline Connectivity Indicator (PWA §6) */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sin conexión · Mostrando último snapshot en caché</span>
        </div>
      )}
    </div>
  );
}
