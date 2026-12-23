import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../lib/firebase.ts';
import type {
  AdminFirestoreOverrides,
  PersistedMonetizationConfig,
  PersistedProviderConfig,
  PersistedRateHistoryEntry,
  PersistedTaxConfig,
  PersistedYieldConfig,
} from '../shared/types.ts';

const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const SLUG_RE = /^[a-z0-9-]+$/;
const HTTPS_RE = /^https:\/\/.+$/;
const ADSENSE_CLIENT_RE = /^$|^ca-pub-[0-9]{16}$/;
const ADSENSE_SLOT_RE = /^$|^[0-9]{6,15}$/;
const GA4_RE = /^$|^G-[A-Z0-9]{6,15}$/;

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val * 100) / 100));
}

export function useFirestoreConfig() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [dbLoading, setDbLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [overrides, setOverrides] = useState<AdminFirestoreOverrides>({
    rateHistory: [],
    providers: {},
    yields: {},
    taxAR: null,
    monetization: null,
  });

  // Track Firebase Auth readiness and verify admin membership
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }
      if (nextUser.email === BOOTSTRAP_ADMIN_EMAIL) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }
      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch (err) {
        setIsAdmin(false);
        try {
          handleFirestoreError(err, OperationType.GET, `admins/${nextUser.uid}`);
        } catch {
          // Swallow after structured logging so non-admins continue browsing normally
        }
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Load bounded public catalog overrides + persisted historical rates (one-time reads for quota efficiency)
  const reloadConfigs = useCallback(async () => {
    setDbLoading(true);
    setDbError(null);
    try {
      const [historySnap, providersSnap, yieldsSnap, taxSnap, monetizationSnap] = await Promise.all([
        getDocs(query(collection(db, 'rate_history'), where('isPublic', '==', true), limit(90))),
        getDocs(query(collection(db, 'provider_configs'), where('isPublic', '==', true), limit(50))),
        getDocs(query(collection(db, 'yield_configs'), where('isPublic', '==', true), limit(50))),
        getDoc(doc(db, 'tax_configs', 'AR')),
        getDoc(doc(db, 'monetization_configs', 'global')),
      ]);

      const rateHistory: PersistedRateHistoryEntry[] = [];
      historySnap.forEach((d) => {
        const data = d.data();
        if (typeof data.date === 'string' && typeof data.oficial === 'number') {
          rateHistory.push({
            date: data.date,
            oficial: data.oficial,
            mep: Number(data.mep),
            cripto: Number(data.cripto),
            tarjeta: Number(data.tarjeta),
            sourceNote: String(data.sourceNote ?? ''),
            isPublic: Boolean(data.isPublic),
          });
        }
      });
      rateHistory.sort((a, b) => a.date.localeCompare(b.date));

      const providers: Record<string, PersistedProviderConfig> = {};
      providersSnap.forEach((d) => {
        const data = d.data();
        if (typeof data.providerId === 'string') {
          providers[data.providerId] = {
            providerId: data.providerId,
            displayName: String(data.displayName),
            fixedFeeUsd: Number(data.fixedFeeUsd),
            percentFeePct: Number(data.percentFeePct),
            settlementTime: String(data.settlementTime),
            affiliateUrl: String(data.affiliateUrl),
            affiliateCta: String(data.affiliateCta),
            sponsored: Boolean(data.sponsored),
            sponsoredNote: String(data.sponsoredNote ?? ''),
            isActive: Boolean(data.isActive),
            isPublic: Boolean(data.isPublic),
          };
        }
      });

      const yields: Record<string, PersistedYieldConfig> = {};
      yieldsSnap.forEach((d) => {
        const data = d.data();
        if (typeof data.yieldId === 'string') {
          yields[data.yieldId] = {
            yieldId: data.yieldId,
            providerName: String(data.providerName),
            instrumentName: String(data.instrumentName),
            instrumentType: data.instrumentType,
            asset: data.asset,
            tnaPct: Number(data.tnaPct),
            liquidity: data.liquidity,
            riskLevel: data.riskLevel,
            minUsd: Number(data.minUsd),
            custodyNote: String(data.custodyNote ?? ''),
            affiliateUrl: String(data.affiliateUrl),
            affiliateCta: String(data.affiliateCta),
            sponsored: Boolean(data.sponsored),
            isActive: Boolean(data.isActive),
            isPublic: Boolean(data.isPublic),
          };
        }
      });

      let taxAR: PersistedTaxConfig | null = null;
      if (taxSnap.exists()) {
        const data = taxSnap.data();
        taxAR = {
          country: 'AR',
          ivaDigitalPct: Number(data.ivaDigitalPct),
          percepcionGananciasPct: Number(data.percepcionGananciasPct),
          comexAnnualLimitUsd: Number(data.comexAnnualLimitUsd),
          iibbCabaPct: Number(data.iibbCabaPct),
          iibbPbaPct: Number(data.iibbPbaPct),
          iibbCordobaPct: Number(data.iibbCordobaPct),
          isPublic: Boolean(data.isPublic),
        };
      }

      let monetization: PersistedMonetizationConfig | null = null;
      if (monetizationSnap.exists()) {
        const data = monetizationSnap.data();
        monetization = {
          configId: 'global',
          adMode: data.adMode === 'adsense' || data.adMode === 'direct_sponsor' ? data.adMode : 'off',
          adsenseClientId: String(data.adsenseClientId ?? ''),
          adsenseSlotId: String(data.adsenseSlotId ?? ''),
          ga4MeasurementId: String(data.ga4MeasurementId ?? ''),
          sponsorName: String(data.sponsorName ?? ''),
          sponsorHeadline: String(data.sponsorHeadline ?? ''),
          sponsorDescription: String(data.sponsorDescription ?? ''),
          sponsorCta: String(data.sponsorCta ?? ''),
          sponsorUrl: String(data.sponsorUrl ?? ''),
          isPublic: Boolean(data.isPublic),
        };
      }

      setOverrides({ rateHistory, providers, yields, taxAR, monetization });
    } catch (err) {
      setDbError('No se pudieron cargar los ajustes guardados desde Firestore.');
      try {
        handleFirestoreError(err, OperationType.LIST, 'provider_configs/rate_history');
      } catch {
        // Fallback smoothly to defaults if Firestore is temporarily unreachable
      }
    } finally {
      setDbLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadConfigs();
  }, [reloadConfigs]);

  // --- Verified Admin Mutations ---

  const requireVerifiedUid = (): string => {
    if (!auth.currentUser || !auth.currentUser.emailVerified || !isAdmin) {
      throw new Error('Acceso denegado: necesitás iniciar sesión como administrador verificado.');
    }
    return auth.currentUser.uid;
  };

  const saveRateHistoryEntry = useCallback(
    async (entry: Omit<PersistedRateHistoryEntry, 'isPublic'>) => {
      const uid = requireVerifiedUid();
      const dateId = entry.date.trim();
      if (!DATE_RE.test(dateId)) {
        throw new Error('La fecha debe tener formato AAAA-MM-DD.');
      }

      const ref = doc(db, 'rate_history', dateId);
      const path = `rate_history/${dateId}`;
      const sanitized = {
        oficial: clampNumber(entry.oficial, 1, 1000000),
        mep: clampNumber(entry.mep, 1, 1000000),
        cripto: clampNumber(entry.cripto, 1, 1000000),
        tarjeta: clampNumber(entry.tarjeta, 1, 1000000),
        sourceNote: entry.sourceNote.trim().slice(0, 120),
        isPublic: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, sanitized);
        } else {
          await setDoc(ref, {
            date: dateId,
            ...sanitized,
            createdAt: serverTimestamp(),
          });
        }
        await reloadConfigs();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [isAdmin, reloadConfigs]
  );

  const deleteRateHistoryEntry = useCallback(
    async (dateId: string) => {
      requireVerifiedUid();
      const path = `rate_history/${dateId}`;
      try {
        await deleteDoc(doc(db, 'rate_history', dateId));
        await reloadConfigs();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [isAdmin, reloadConfigs]
  );

  const saveProviderConfig = useCallback(
    async (cfg: Omit<PersistedProviderConfig, 'isPublic'>) => {
      const uid = requireVerifiedUid();
      const providerId = cfg.providerId.trim().toLowerCase();
      if (!SLUG_RE.test(providerId) || providerId.length < 2 || providerId.length > 64) {
        throw new Error('ID de proveedor inválido.');
      }
      const affiliateUrl = cfg.affiliateUrl.trim().slice(0, 300);
      if (!HTTPS_RE.test(affiliateUrl)) {
        throw new Error('El enlace de afiliado debe comenzar con https://');
      }

      const ref = doc(db, 'provider_configs', providerId);
      const path = `provider_configs/${providerId}`;
      const sanitized = {
        displayName: cfg.displayName.trim().slice(0, 80) || providerId,
        fixedFeeUsd: clampNumber(cfg.fixedFeeUsd, 0, 500),
        percentFeePct: clampNumber(cfg.percentFeePct, 0, 50),
        settlementTime: cfg.settlementTime.trim().slice(0, 80) || 'Inmediata',
        affiliateUrl,
        affiliateCta: cfg.affiliateCta.trim().slice(0, 40) || 'Abrir cuenta',
        sponsored: Boolean(cfg.sponsored),
        sponsoredNote: cfg.sponsoredNote.trim().slice(0, 120),
        isActive: Boolean(cfg.isActive),
        isPublic: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, sanitized);
        } else {
          await setDoc(ref, {
            providerId,
            ...sanitized,
            createdAt: serverTimestamp(),
          });
        }
        await reloadConfigs();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [isAdmin, reloadConfigs]
  );

  const saveYieldConfig = useCallback(
    async (cfg: Omit<PersistedYieldConfig, 'isPublic'>) => {
      const uid = requireVerifiedUid();
      const yieldId = cfg.yieldId.trim().toLowerCase();
      if (!SLUG_RE.test(yieldId) || yieldId.length < 2 || yieldId.length > 64) {
        throw new Error('ID de instrumento inválido.');
      }
      const affiliateUrl = cfg.affiliateUrl.trim().slice(0, 300);
      if (!HTTPS_RE.test(affiliateUrl)) {
        throw new Error('El enlace de afiliado debe comenzar con https://');
      }

      const ref = doc(db, 'yield_configs', yieldId);
      const path = `yield_configs/${yieldId}`;
      const sanitized = {
        providerName: cfg.providerName.trim().slice(0, 80),
        instrumentName: cfg.instrumentName.trim().slice(0, 100),
        instrumentType: cfg.instrumentType,
        asset: cfg.asset,
        tnaPct: clampNumber(cfg.tnaPct, 0, 100),
        liquidity: cfg.liquidity,
        riskLevel: cfg.riskLevel,
        minUsd: clampNumber(cfg.minUsd, 0, 1000000),
        custodyNote: cfg.custodyNote.trim().slice(0, 160),
        affiliateUrl,
        affiliateCta: cfg.affiliateCta.trim().slice(0, 40) || 'Ver tasa',
        sponsored: Boolean(cfg.sponsored),
        isActive: Boolean(cfg.isActive),
        isPublic: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, sanitized);
        } else {
          await setDoc(ref, {
            yieldId,
            ...sanitized,
            createdAt: serverTimestamp(),
          });
        }
        await reloadConfigs();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [isAdmin, reloadConfigs]
  );

  const saveTaxConfig = useCallback(
    async (cfg: Omit<PersistedTaxConfig, 'isPublic'>) => {
      const uid = requireVerifiedUid();
      const ref = doc(db, 'tax_configs', cfg.country);
      const path = `tax_configs/${cfg.country}`;
      const sanitized = {
        ivaDigitalPct: clampNumber(cfg.ivaDigitalPct, 0, 100),
        percepcionGananciasPct: clampNumber(cfg.percepcionGananciasPct, 0, 200),
        comexAnnualLimitUsd: clampNumber(cfg.comexAnnualLimitUsd, 0, 10000000),
        iibbCabaPct: clampNumber(cfg.iibbCabaPct, 0, 20),
        iibbPbaPct: clampNumber(cfg.iibbPbaPct, 0, 20),
        iibbCordobaPct: clampNumber(cfg.iibbCordobaPct, 0, 20),
        isPublic: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, sanitized);
        } else {
          await setDoc(ref, {
            country: cfg.country,
            ...sanitized,
            createdAt: serverTimestamp(),
          });
        }
        await reloadConfigs();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [isAdmin, reloadConfigs]
  );

  const saveMonetizationConfig = useCallback(
    async (cfg: Omit<PersistedMonetizationConfig, 'configId' | 'isPublic'>) => {
      const uid = requireVerifiedUid();
      const adsenseClientId = cfg.adsenseClientId.trim();
      const adsenseSlotId = cfg.adsenseSlotId.trim();
      const ga4MeasurementId = cfg.ga4MeasurementId.trim().toUpperCase();
      const sponsorUrl = cfg.sponsorUrl.trim().slice(0, 300);

      if (!ADSENSE_CLIENT_RE.test(adsenseClientId)) {
        throw new Error('El ID de AdSense debe tener formato ca-pub- seguido de 16 dígitos (o quedar vacío).');
      }
      if (!ADSENSE_SLOT_RE.test(adsenseSlotId)) {
        throw new Error('El Slot ID de AdSense debe ser numérico de 6 a 15 dígitos (o quedar vacío).');
      }
      if (!GA4_RE.test(ga4MeasurementId)) {
        throw new Error('El ID de Google Analytics 4 debe tener formato G-XXXXXXXXXX (o quedar vacío).');
      }
      if (sponsorUrl && !HTTPS_RE.test(sponsorUrl)) {
        throw new Error('La URL del sponsor debe comenzar con https://');
      }

      const ref = doc(db, 'monetization_configs', 'global');
      const path = 'monetization_configs/global';
      const sanitized = {
        adMode: cfg.adMode,
        adsenseClientId,
        adsenseSlotId,
        ga4MeasurementId,
        sponsorName: cfg.sponsorName.trim().slice(0, 60),
        sponsorHeadline: cfg.sponsorHeadline.trim().slice(0, 120),
        sponsorDescription: cfg.sponsorDescription.trim().slice(0, 220),
        sponsorCta: cfg.sponsorCta.trim().slice(0, 40),
        sponsorUrl,
        isPublic: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, sanitized);
        } else {
          await setDoc(ref, {
            configId: 'global',
            ...sanitized,
            createdAt: serverTimestamp(),
          });
        }
        await reloadConfigs();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [isAdmin, reloadConfigs]
  );

  return {
    user,
    authReady,
    isAdmin,
    dbLoading,
    dbError,
    overrides,
    reloadConfigs,
    saveRateHistoryEntry,
    deleteRateHistoryEntry,
    saveProviderConfig,
    saveYieldConfig,
    saveTaxConfig,
    saveMonetizationConfig,
  };
}
