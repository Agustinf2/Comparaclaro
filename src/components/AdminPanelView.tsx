import type { User } from 'firebase/auth';
import { Check, LogIn, LogOut, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { signInWithGoogle, signOutUser } from '../lib/firebase.ts';
import { YIELD_PRODUCTS } from '../shared/catalog.ts';
import { DEFAULT_FREELANCE_FEES } from '../shared/rulesEngine.ts';
import type {
  AdMode,
  AdminFirestoreOverrides,
  ClickStatsSnapshot,
  MarketSnapshot,
  PersistedMonetizationConfig,
  PersistedProviderConfig,
  PersistedRateHistoryEntry,
  PersistedTaxConfig,
  PersistedYieldConfig,
} from '../shared/types.ts';

interface AdminPanelViewProps {
  snapshot: MarketSnapshot;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  overrides: AdminFirestoreOverrides;
  onSaveRateHistory: (entry: Omit<PersistedRateHistoryEntry, 'isPublic'>) => Promise<void>;
  onDeleteRateHistory: (dateId: string) => Promise<void>;
  onSaveProvider: (cfg: Omit<PersistedProviderConfig, 'isPublic'>) => Promise<void>;
  onSaveYield: (cfg: Omit<PersistedYieldConfig, 'isPublic'>) => Promise<void>;
  onSaveTax: (cfg: Omit<PersistedTaxConfig, 'isPublic'>) => Promise<void>;
  onSaveMonetization: (cfg: Omit<PersistedMonetizationConfig, 'configId' | 'isPublic'>) => Promise<void>;
}

type AdminTab = 'history' | 'providers' | 'yields' | 'taxes' | 'monetization';

export function AdminPanelView({
  snapshot,
  user,
  authReady,
  isAdmin,
  overrides,
  onSaveRateHistory,
  onDeleteRateHistory,
  onSaveProvider,
  onSaveYield,
  onSaveTax,
  onSaveMonetization,
}: AdminPanelViewProps) {
  const [tab, setTab] = useState<AdminTab>('history');
  const [authLoading, setAuthLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // History form state (pre-filled with today's live worker snapshot)
  const todayIso = new Date().toISOString().slice(0, 10);
  const [histDate, setHistDate] = useState(todayIso);
  const [histOficial, setHistOficial] = useState(String(Math.round(snapshot.quotes.oficial.sell)));
  const [histMep, setHistMep] = useState(String(Math.round(snapshot.quotes.mep.sell)));
  const [histCripto, setHistCripto] = useState(String(Math.round(snapshot.quotes.cripto.sell)));
  const [histTarjeta, setHistTarjeta] = useState(String(Math.round(snapshot.quotes.tarjeta.sell)));
  const [histNote, setHistNote] = useState('Cierre capturado desde worker en vivo');

  // Provider editor state
  const [selectedProviderId, setSelectedProviderId] = useState<string>(DEFAULT_FREELANCE_FEES[0].providerId);
  const [provForm, setProvForm] = useState<Omit<PersistedProviderConfig, 'isPublic'>>(() => {
    const p = DEFAULT_FREELANCE_FEES[0];
    return { ...p, isActive: true };
  });

  // Yield editor state
  const [selectedYieldId, setSelectedYieldId] = useState<string>(YIELD_PRODUCTS[0].id);
  const [yieldForm, setYieldForm] = useState<Omit<PersistedYieldConfig, 'isPublic'>>(() => {
    const y = YIELD_PRODUCTS[0];
    return {
      yieldId: y.id,
      providerName: y.providerName,
      instrumentName: y.instrumentName,
      instrumentType: y.instrumentType,
      asset: y.asset,
      tnaPct: y.tnaPct,
      liquidity: y.liquidity,
      riskLevel: y.riskLevel,
      minUsd: y.minUsd,
      custodyNote: y.custodyNote,
      affiliateUrl: y.affiliateUrl,
      affiliateCta: y.affiliateCta,
      sponsored: Boolean(y.sponsored),
      isActive: true,
    };
  });

  // Tax rules editor state
  const [taxForm, setTaxForm] = useState<Omit<PersistedTaxConfig, 'isPublic'>>({
    country: 'AR',
    ivaDigitalPct: snapshot.rules.ivaDigitalPct,
    percepcionGananciasPct: snapshot.rules.percepcionGananciasPct,
    comexAnnualLimitUsd: snapshot.rules.comexAnnualLimitUsd,
    iibbCabaPct: snapshot.rules.iibbByProvince.caba.ratePct,
    iibbPbaPct: snapshot.rules.iibbByProvince.pba.ratePct,
    iibbCordobaPct: snapshot.rules.iibbByProvince.cordoba.ratePct,
  });

  // Monetization & analytics state
  const [monetForm, setMonetForm] = useState<Omit<PersistedMonetizationConfig, 'configId' | 'isPublic'>>({
    adMode: 'off',
    adsenseClientId: 'ca-pub-2365219398513324',
    adsenseSlotId: '',
    ga4MeasurementId: '',
    sponsorName: '',
    sponsorHeadline: '',
    sponsorDescription: '',
    sponsorCta: 'Conocer oferta',
    sponsorUrl: '',
  });
  const [clickStats, setClickStats] = useState<ClickStatsSnapshot | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Sync provider form when switching provider or after Firestore reload
  useEffect(() => {
    const ov = overrides.providers[selectedProviderId];
    const base = DEFAULT_FREELANCE_FEES.find((p) => p.providerId === selectedProviderId) ?? DEFAULT_FREELANCE_FEES[0];
    if (ov) {
      setProvForm({
        providerId: ov.providerId,
        displayName: ov.displayName,
        fixedFeeUsd: ov.fixedFeeUsd,
        percentFeePct: ov.percentFeePct,
        settlementTime: ov.settlementTime,
        affiliateUrl: ov.affiliateUrl,
        affiliateCta: ov.affiliateCta,
        sponsored: ov.sponsored,
        sponsoredNote: ov.sponsoredNote,
        isActive: ov.isActive,
      });
    } else {
      setProvForm({ ...base, isActive: true });
    }
  }, [selectedProviderId, overrides.providers]);

  // Sync yield form when switching instrument or after Firestore reload
  useEffect(() => {
    const ov = overrides.yields[selectedYieldId];
    const base = YIELD_PRODUCTS.find((y) => y.id === selectedYieldId);
    if (ov) {
      setYieldForm({
        yieldId: ov.yieldId,
        providerName: ov.providerName,
        instrumentName: ov.instrumentName,
        instrumentType: ov.instrumentType,
        asset: ov.asset,
        tnaPct: ov.tnaPct,
        liquidity: ov.liquidity,
        riskLevel: ov.riskLevel,
        minUsd: ov.minUsd,
        custodyNote: ov.custodyNote,
        affiliateUrl: ov.affiliateUrl,
        affiliateCta: ov.affiliateCta,
        sponsored: ov.sponsored,
        isActive: ov.isActive,
      });
    } else if (base) {
      setYieldForm({
        yieldId: base.id,
        providerName: base.providerName,
        instrumentName: base.instrumentName,
        instrumentType: base.instrumentType,
        asset: base.asset,
        tnaPct: base.tnaPct,
        liquidity: base.liquidity,
        riskLevel: base.riskLevel,
        minUsd: base.minUsd,
        custodyNote: base.custodyNote,
        affiliateUrl: base.affiliateUrl,
        affiliateCta: base.affiliateCta,
        sponsored: Boolean(base.sponsored),
        isActive: true,
      });
    }
  }, [selectedYieldId, overrides.yields]);

  // Sync tax form when Firestore taxAR loads
  useEffect(() => {
    if (overrides.taxAR) {
      setTaxForm({
        country: 'AR',
        ivaDigitalPct: overrides.taxAR.ivaDigitalPct,
        percepcionGananciasPct: overrides.taxAR.percepcionGananciasPct,
        comexAnnualLimitUsd: overrides.taxAR.comexAnnualLimitUsd,
        iibbCabaPct: overrides.taxAR.iibbCabaPct,
        iibbPbaPct: overrides.taxAR.iibbPbaPct,
        iibbCordobaPct: overrides.taxAR.iibbCordobaPct,
      });
    }
  }, [overrides.taxAR]);

  // Sync monetization form when Firestore monetization_configs/global loads
  useEffect(() => {
    if (overrides.monetization) {
      setMonetForm({
        adMode: overrides.monetization.adMode,
        adsenseClientId: overrides.monetization.adsenseClientId,
        adsenseSlotId: overrides.monetization.adsenseSlotId,
        ga4MeasurementId: overrides.monetization.ga4MeasurementId,
        sponsorName: overrides.monetization.sponsorName,
        sponsorHeadline: overrides.monetization.sponsorHeadline,
        sponsorDescription: overrides.monetization.sponsorDescription,
        sponsorCta: overrides.monetization.sponsorCta || 'Conocer oferta',
        sponsorUrl: overrides.monetization.sponsorUrl,
      });
    }
  }, [overrides.monetization]);

  const fetchClickStats = useCallback(async () => {
    if (!user) return;
    setLoadingStats(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/track/stats', {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (res.ok) {
        const data = (await res.json()) as ClickStatsSnapshot;
        setClickStats(data);
      }
    } catch {
      // Non-blocking stats fetch
    } finally {
      setLoadingStats(false);
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'monetization' && isAdmin && user) {
      void fetchClickStats();
    }
  }, [tab, isAdmin, user, fetchClickStats]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleLogin = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveTodayLive = async () => {
    setSaving(true);
    try {
      await onSaveRateHistory({
        date: todayIso,
        oficial: Math.round(snapshot.quotes.oficial.sell * 100) / 100,
        mep: Math.round(snapshot.quotes.mep.sell * 100) / 100,
        cripto: Math.round(snapshot.quotes.cripto.sell * 100) / 100,
        tarjeta: Math.round(snapshot.quotes.tarjeta.sell * 100) / 100,
        sourceNote: `Worker en vivo (${snapshot.sourceStatus})`,
      });
      showToast('ok', `Snapshot del ${todayIso} guardado en Firestore.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar el snapshot.');
    } finally {
      setSaving(false);
    }
  };

  const handleHistorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveRateHistory({
        date: histDate,
        oficial: Number(histOficial),
        mep: Number(histMep),
        cripto: Number(histCripto),
        tarjeta: Number(histTarjeta),
        sourceNote: histNote,
      });
      showToast('ok', `Registro histórico ${histDate} guardado en Firestore.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  const handleProviderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProvider(provForm);
      showToast('ok', `Configuración de ${provForm.displayName} actualizada en vivo.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar proveedor.');
    } finally {
      setSaving(false);
    }
  };

  const handleYieldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveYield(yieldForm);
      showToast('ok', `Instrumento ${yieldForm.providerName} actualizado en Firestore.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar rendimiento.');
    } finally {
      setSaving(false);
    }
  };

  const handleTaxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveTax(taxForm);
      showToast('ok', 'Reglas fiscales de Argentina actualizadas en todos los comparadores.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar reglas fiscales.');
    } finally {
      setSaving(false);
    }
  };

  const handleMonetizationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveMonetization(monetForm);
      showToast('ok', 'Configuración de anuncios y analítica guardada en Firestore.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar configuración de anuncios.');
    } finally {
      setSaving(false);
    }
  };

  if (!authReady) {
    return (
      <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
    );
  }

  // Unauthenticated gate
  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Acceso restringido · Firebase Auth + Firestore
        </div>
        <h1 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-50">
          Panel de administración de ComparaClaro
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Iniciá sesión con tu cuenta de Google autorizada para guardar el historial diario de cotizaciones, ajustar comisiones, tasas TNA, enlaces de afiliados y reglas fiscales sin tocar código.
        </p>

        <button
          type="button"
          onClick={handleLogin}
          disabled={authLoading}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{authLoading ? 'Conectando...' : 'Iniciar sesión con Google'}</span>
        </button>

        {feedback && (
          <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{feedback.text}</p>
        )}
      </div>
    );
  }

  // Authenticated but not an authorized admin
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50">
          Cuenta sin permisos de administrador
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Ingresaste como <strong className="text-slate-900 dark:text-slate-100">{user.email}</strong>. Esta cuenta no tiene permisos para modificar la configuración del sitio.
        </p>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    );
  }

  const allYieldOptions = [
    ...YIELD_PRODUCTS.map((y) => ({ id: y.id, label: `${y.providerName} — ${y.instrumentName}` })),
    ...Object.values(overrides.yields)
      .filter((ov) => !YIELD_PRODUCTS.some((y) => y.id === ov.yieldId))
      .map((ov) => ({ id: ov.yieldId, label: `${ov.providerName} — ${ov.instrumentName}` })),
  ];

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Firestore conectado · Sesión verificada: {user.email}
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-50">
            Panel de administración y persistencia
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSaveTodayLive}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Guardar cotización de hoy</span>
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Salir</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'ok' && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Admin Sub-tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/90">
        {(
          [
            { id: 'history', label: `Historial diario (${overrides.rateHistory.length})` },
            { id: 'providers', label: `Proveedores (${Object.keys(overrides.providers).length} editados)` },
            { id: 'yields', label: `Tasas USD (${Object.keys(overrides.yields).length} editadas)` },
            { id: 'taxes', label: 'Reglas fiscales AR' },
            { id: 'monetization', label: 'Anuncios y clics' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DAILY RATE HISTORY */}
      {tab === 'history' && (
        <div className="space-y-6">
          <form
            onSubmit={handleHistorySubmit}
            className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Registrar o corregir cierre diario en Firestore
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Cada fecha guardada reemplaza la curva sintética y alimenta en tiempo real el gráfico histórico público.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Fecha</label>
                <input
                  type="date"
                  required
                  value={histDate}
                  onChange={(e) => setHistDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Oficial (ARS)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={histOficial}
                  onChange={(e) => setHistOficial(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">MEP (ARS)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={histMep}
                  onChange={(e) => setHistMep(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Cripto (ARS)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={histCripto}
                  onChange={(e) => setHistCripto(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Tarjeta (ARS)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={histTarjeta}
                  onChange={(e) => setHistTarjeta(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Nota de fuente</label>
                <input
                  type="text"
                  maxLength={120}
                  value={histNote}
                  onChange={(e) => setHistNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-700 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guardar cierre</span>
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:text-slate-300">
              Registros guardados en Firestore ({overrides.rateHistory.length})
            </div>
            {overrides.rateHistory.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Todavía no hay cierres diarios persistidos en Firestore. Hacé clic en <strong>Guardar cotización de hoy</strong> para registrar el primer punto real.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                      <th className="px-5 py-2.5 font-medium">Fecha</th>
                      <th className="px-3 py-2.5 text-right font-medium">Oficial</th>
                      <th className="px-3 py-2.5 text-right font-medium">MEP</th>
                      <th className="px-3 py-2.5 text-right font-medium">Cripto</th>
                      <th className="px-3 py-2.5 text-right font-medium">Tarjeta</th>
                      <th className="px-3 py-2.5 font-medium">Fuente</th>
                      <th className="px-5 py-2.5 text-right font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {[...overrides.rateHistory].reverse().map((row) => (
                      <tr key={row.date}>
                        <td className="px-5 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                          {row.date}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">${row.oficial}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">${row.mep}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          ${row.cripto}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">${row.tarjeta}</td>
                        <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">{row.sourceNote}</td>
                        <td className="px-5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeleteRateHistory(row.date)}
                            className="inline-flex items-center gap-1 text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Eliminar</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PROVIDER FEES, AFFILIATES & SPONSORSHIPS */}
      {tab === 'providers' && (
        <form
          onSubmit={handleProviderSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Editar comisiones, links de afiliados y destacados patrocinados
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Los cambios se guardan en <code className="font-mono">provider_configs</code> y se aplican al instante en Suscripciones, Cobrar exterior y Viajes.
              </p>
            </div>
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {DEFAULT_FREELANCE_FEES.map((p) => (
                <option key={p.providerId} value={p.providerId}>
                  {p.displayName} {overrides.providers[p.providerId] ? '(Editado)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Nombre visible</label>
              <input
                type="text"
                required
                maxLength={80}
                value={provForm.displayName}
                onChange={(e) => setProvForm({ ...provForm, displayName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Comisión fija (USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="500"
                required
                value={provForm.fixedFeeUsd}
                onChange={(e) => setProvForm({ ...provForm, fixedFeeUsd: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Comisión porcentual (%)</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="50"
                required
                value={provForm.percentFeePct}
                onChange={(e) => setProvForm({ ...provForm, percentFeePct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Tiempo de acreditación</label>
              <input
                type="text"
                required
                maxLength={80}
                value={provForm.settlementTime}
                onChange={(e) => setProvForm({ ...provForm, settlementTime: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Enlace afiliado (https://)</label>
              <input
                type="url"
                required
                maxLength={300}
                value={provForm.affiliateUrl}
                onChange={(e) => setProvForm({ ...provForm, affiliateUrl: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Texto del botón CTA</label>
              <input
                type="text"
                required
                maxLength={40}
                value={provForm.affiliateCta}
                onChange={(e) => setProvForm({ ...provForm, affiliateCta: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300 cursor-pointer">
              <span>Etiqueta "Patrocinado"</span>
              <input
                type="checkbox"
                checked={provForm.sponsored}
                onChange={(e) => setProvForm({ ...provForm, sponsored: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300 cursor-pointer">
              <span>Activo en tablas públicas</span>
              <input
                type="checkbox"
                checked={provForm.isActive}
                onChange={(e) => setProvForm({ ...provForm, isActive: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <div>
              <input
                type="text"
                maxLength={120}
                placeholder="Nota patrocinado (opcional)"
                value={provForm.sponsoredNote}
                onChange={(e) => setProvForm({ ...provForm, sponsoredNote: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guardar cambios en Firestore</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: USD & STABLECOIN YIELDS */}
      {tab === 'yields' && (
        <form
          onSubmit={handleYieldSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Editar tasas TNA/TEA y rendimientos en USD
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Actualizá tasas vigentes o creá un nuevo instrumento directamente en <code className="font-mono">yield_configs</code>.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedYieldId}
                onChange={(e) => setSelectedYieldId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {allYieldOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const newId = `custom-usd-${Date.now().toString().slice(-4)}`;
                  setSelectedYieldId(newId);
                  setYieldForm({
                    yieldId: newId,
                    providerName: 'Nueva Plataforma',
                    instrumentName: 'Cuenta Remunerada USD',
                    instrumentType: 'FCI en USD',
                    asset: 'USD',
                    tnaPct: 4.5,
                    liquidity: '24 hs hábiles (T+1)',
                    riskLevel: 'Bajo',
                    minUsd: 10,
                    custodyNote: 'Regulado · Tasa actualizada por admin',
                    affiliateUrl: 'https://comparaclaro.com.ar',
                    affiliateCta: 'Ver opción',
                    sponsored: false,
                    isActive: true,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nuevo</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Proveedor</label>
              <input
                type="text"
                required
                maxLength={80}
                value={yieldForm.providerName}
                onChange={(e) => setYieldForm({ ...yieldForm, providerName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Instrumento</label>
              <input
                type="text"
                required
                maxLength={100}
                value={yieldForm.instrumentName}
                onChange={(e) => setYieldForm({ ...yieldForm, instrumentName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">TNA anual (%)</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="100"
                required
                value={yieldForm.tnaPct}
                onChange={(e) => setYieldForm({ ...yieldForm, tnaPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Tipo</label>
              <select
                value={yieldForm.instrumentType}
                onChange={(e) =>
                  setYieldForm({
                    ...yieldForm,
                    instrumentType: e.target.value as PersistedYieldConfig['instrumentType'],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Billetera remunerada">Billetera remunerada</option>
                <option value="FCI en USD">FCI en USD</option>
                <option value="Broker ALyC">Broker ALyC</option>
                <option value="Cuenta en EE. UU.">Cuenta en EE. UU.</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Liquidez</label>
              <select
                value={yieldForm.liquidity}
                onChange={(e) =>
                  setYieldForm({
                    ...yieldForm,
                    liquidity: e.target.value as PersistedYieldConfig['liquidity'],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Inmediata 24/7">Inmediata 24/7</option>
                <option value="24 hs hábiles (T+1)">24 hs hábiles (T+1)</option>
                <option value="48 hs hábiles">48 hs hábiles</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Enlace afiliado (https://)</label>
              <input
                type="url"
                required
                maxLength={300}
                value={yieldForm.affiliateUrl}
                onChange={(e) => setYieldForm({ ...yieldForm, affiliateUrl: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300 cursor-pointer">
              <span>Etiqueta "Patrocinado"</span>
              <input
                type="checkbox"
                checked={yieldForm.sponsored}
                onChange={(e) => setYieldForm({ ...yieldForm, sponsored: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-300 cursor-pointer">
              <span>Activo en comparador</span>
              <input
                type="checkbox"
                checked={yieldForm.isActive}
                onChange={(e) => setYieldForm({ ...yieldForm, isActive: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guardar rendimiento</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 4: TAX RULES (AR) */}
      {tab === 'taxes' && (
        <form
          onSubmit={handleTaxSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Reglas impositivas vigentes — Argentina (AR)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Si cambia la percepción de Dólar Tarjeta, el IVA digital o el cupo anual Comex, actualizalo acá y todo el motor de cálculo se recalibra sin redesplegar.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                IVA Servicios Digitales (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                required
                value={taxForm.ivaDigitalPct}
                onChange={(e) => setTaxForm({ ...taxForm, ivaDigitalPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Percepción Ganancias / Tarjeta (%)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="200"
                required
                value={taxForm.percepcionGananciasPct}
                onChange={(e) => setTaxForm({ ...taxForm, percepcionGananciasPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Cupo anual Export. Servicios (USD)
              </label>
              <input
                type="number"
                step="1000"
                min="0"
                max="10000000"
                required
                value={taxForm.comexAnnualLimitUsd}
                onChange={(e) => setTaxForm({ ...taxForm, comexAnnualLimitUsd: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">IIBB CABA (%)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="20"
                required
                value={taxForm.iibbCabaPct}
                onChange={(e) => setTaxForm({ ...taxForm, iibbCabaPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">IIBB Buenos Aires (%)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="20"
                required
                value={taxForm.iibbPbaPct}
                onChange={(e) => setTaxForm({ ...taxForm, iibbPbaPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">IIBB Córdoba (%)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="20"
                required
                value={taxForm.iibbCordobaPct}
                onChange={(e) => setTaxForm({ ...taxForm, iibbCordobaPct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guardar reglas fiscales</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 5: MONETIZATION (ADSENSE, DIRECT SPONSOR, GA4 & AFFILIATE CLICKS) */}
      {tab === 'monetization' && (
        <div className="space-y-6">
          <form
            onSubmit={handleMonetizationSubmit}
            className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Anuncios Display (Google AdSense), Sponsor directo y Google Analytics 4
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Se guarda en <code className="font-mono">monetization_configs/global</code>. Cuando el modo está en <strong>Desactivado</strong>, el espacio publicitario no aparece en el sitio público.
            </p>

            {/* Ad Mode selector */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  { id: 'off', title: 'Desactivado', desc: 'Sin banner publicitario visible' },
                  { id: 'adsense', title: 'Google AdSense', desc: 'Anuncios display automáticos por Slot ID' },
                  { id: 'direct_sponsor', title: 'Sponsor directo', desc: 'Tarjeta patrocinada propia sin intermediarios' },
                ] as Array<{ id: AdMode; title: string; desc: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMonetForm({ ...monetForm, adMode: opt.id })}
                  className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                    monetForm.adMode === opt.id
                      ? 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{opt.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</div>
                </button>
              ))}
            </div>

            {/* AdSense & GA4 IDs */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  AdSense Publisher ID
                </label>
                <input
                  type="text"
                  placeholder="ca-pub-1234567890123456"
                  maxLength={23}
                  value={monetForm.adsenseClientId}
                  onChange={(e) => setMonetForm({ ...monetForm, adsenseClientId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  AdSense Slot ID (bloque display)
                </label>
                <input
                  type="text"
                  placeholder="1234567890"
                  maxLength={15}
                  value={monetForm.adsenseSlotId}
                  onChange={(e) => setMonetForm({ ...monetForm, adsenseSlotId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Google Analytics 4 (Measurement ID)
                </label>
                <input
                  type="text"
                  placeholder="G-XXXXXXXXXX"
                  maxLength={20}
                  value={monetForm.ga4MeasurementId}
                  onChange={(e) => setMonetForm({ ...monetForm, ga4MeasurementId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600 dark:bg-slate-950/60 dark:text-slate-400">
              Para que Google valide tu archivo <code className="font-mono">/ads.txt</code> automáticamente, cargá también la variable de entorno{' '}
              <code className="font-mono font-semibold">ADSENSE_PUBLISHER_ID</code> (ej. <code className="font-mono">pub-1234567890123456</code>) en los Secrets/Variables de tu servidor.
            </div>

            {/* Direct Sponsor configuration */}
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Configuración de Sponsor directo (solo cuando el modo es "Sponsor directo")
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Nombre de la marca
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Ej. Wallbit / DolarApp"
                    value={monetForm.sponsorName}
                    onChange={(e) => setMonetForm({ ...monetForm, sponsorName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Titular de la oferta
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="Ej. Abrí tu cuenta en USD sin costo de mantenimiento y cobrá del exterior"
                    value={monetForm.sponsorHeadline}
                    onChange={(e) => setMonetForm({ ...monetForm, sponsorHeadline: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Descripción breve (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={220}
                    placeholder="Beneficio adicional, bono de bienvenida o condición transparente."
                    value={monetForm.sponsorDescription}
                    onChange={(e) => setMonetForm({ ...monetForm, sponsorDescription: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Texto del botón CTA
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Conocer oferta"
                    value={monetForm.sponsorCta}
                    onChange={(e) => setMonetForm({ ...monetForm, sponsorCta: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    URL de destino (https://)
                  </label>
                  <input
                    type="url"
                    maxLength={300}
                    placeholder="https://..."
                    value={monetForm.sponsorUrl}
                    onChange={(e) => setMonetForm({ ...monetForm, sponsorUrl: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guardar configuración de anuncios</span>
              </button>
            </div>
          </form>

          {/* Affiliate click tracking metrics */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Clics salientes en afiliados y sponsors (sesión del servidor)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Cada clic también se envía como evento <code className="font-mono">affiliate_click</code> a Google Analytics 4 si configuraste tu Measurement ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void fetchClickStats()}
                disabled={loadingStats}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingStats ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Actualizar</span>
              </button>
            </div>

            {!clickStats || clickStats.totalClicks === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Todavía no se registraron clics salientes en esta sesión del servidor.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Clics totales</div>
                    <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {clickStats.totalClicks}
                    </div>
                  </div>
                  {Object.entries(clickStats.byVertical).map(([vertical, count]) => (
                    <div key={vertical} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                      <div className="text-[11px] capitalize text-slate-500 dark:text-slate-400">{vertical}</div>
                      <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {count}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2 pr-4 font-medium">Proveedor / Sponsor</th>
                        <th className="py-2 text-right font-medium">Clics registrados</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {Object.entries(clickStats.byProvider)
                        .sort((a, b) => b[1] - a[1])
                        .map(([providerId, count]) => (
                          <tr key={providerId}>
                            <td className="py-2 pr-4 font-mono text-slate-900 dark:text-slate-100">{providerId}</td>
                            <td className="py-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                              {count}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
