import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROVIDER_PROFILES,
  SUBSCRIPTION_SERVICES,
  TRAVEL_DESTINATIONS,
  YIELD_PRODUCTS,
} from '../shared/catalog.ts';
import {
  calculateFreelanceComparison,
  calculateSubscriptionComparison,
  calculateTravelComparison,
  calculateYieldComparison,
  type FreelanceOrigin,
} from '../shared/rulesEngine.ts';
import { resolveSeoMetadata } from '../shared/seo.ts';
import type { ProvinceId, TravelDestinationCode, YieldComparisonRow } from '../shared/types.ts';
import { marketWorker } from './worker.ts';

const FIREBASE_IDENTITY_LOOKUP_BASE = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const ADMIN_EMAIL = 'agusfau@gmail.com';

function loadFirebaseWebApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: unknown };
    return typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

async function verifyAdminBearerToken(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ') || !FIREBASE_WEB_API_KEY) {
    return false;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) return false;
  try {
    const res = await fetch(`${FIREBASE_IDENTITY_LOOKUP_BASE}?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    return Boolean(user && user.emailVerified === true && user.email?.toLowerCase() === ADMIN_EMAIL);
  } catch {
    return false;
  }
}

const VALID_PROVINCES = new Set<ProvinceId>(['caba', 'pba', 'cordoba', 'santa_fe', 'mendoza', 'sin_iibb']);
const VALID_ORIGINS = new Set<FreelanceOrigin>(['usa_ach', 'eu_sepa', 'platform']);
const VALID_DESTINATIONS = new Set<TravelDestinationCode>(['BR', 'CL', 'US', 'EU', 'UY']);
const VALID_INSTRUMENTS = new Set<string>([
  'all',
  'Billetera remunerada',
  'FCI en USD',
  'Broker ALyC',
  'Cuenta en EE. UU.',
]);

function parsePositiveNumber(raw: unknown, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function createApiRouter(): Router {
  const router = Router();

  router.get('/snapshot', (_req, res) => {
    const snapshot = marketWorker.getSnapshot();
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      snapshot,
      worker: marketWorker.getWorkerStats(),
      catalogSummary: {
        subscriptionsCount: SUBSCRIPTION_SERVICES.length,
        providersCount: PROVIDER_PROFILES.length,
        destinationsCount: TRAVEL_DESTINATIONS.length,
        yieldsCount: YIELD_PRODUCTS.length,
      },
    });
  });

  router.get('/compare/subscriptions', (req, res) => {
    const snapshot = marketWorker.getSnapshot();
    const amountUsd = parsePositiveNumber(req.query.amount, 20, 1, 100000);
    const provinceRaw = String(req.query.province ?? 'caba') as ProvinceId;
    const province: ProvinceId = VALID_PROVINCES.has(provinceRaw) ? provinceRaw : 'caba';
    const isDigitalServiceIva = String(req.query.iva ?? 'true') !== 'false';

    const rows = calculateSubscriptionComparison(snapshot, {
      amountUsd,
      province,
      isDigitalServiceIva,
    });

    res.json({
      updatedAt: snapshot.updatedAt,
      params: { amountUsd, province, isDigitalServiceIva },
      rows,
    });
  });

  router.get('/compare/freelance', (req, res) => {
    const snapshot = marketWorker.getSnapshot();
    const amountUsd = parsePositiveNumber(req.query.amount, 2000, 50, 250000);
    const originRaw = String(req.query.origin ?? 'usa_ach') as FreelanceOrigin;
    const origin: FreelanceOrigin = VALID_ORIGINS.has(originRaw) ? originRaw : 'usa_ach';

    const rows = calculateFreelanceComparison(snapshot, { amountUsd, origin });
    res.json({
      updatedAt: snapshot.updatedAt,
      params: { amountUsd, origin },
      rows,
    });
  });

  router.get('/compare/travel', (req, res) => {
    const snapshot = marketWorker.getSnapshot();
    const destRaw = String(req.query.destination ?? 'BR').toUpperCase() as TravelDestinationCode;
    const destination: TravelDestinationCode = VALID_DESTINATIONS.has(destRaw) ? destRaw : 'BR';
    const destMeta = TRAVEL_DESTINATIONS.find((d) => d.code === destination) ?? TRAVEL_DESTINATIONS[0];
    const localAmount = parsePositiveNumber(req.query.amount, destMeta.defaultLocalAmount, 1, 50000000);

    const rows = calculateTravelComparison(snapshot, { destination, localAmount });
    res.json({
      updatedAt: snapshot.updatedAt,
      params: { destination, localAmount },
      rows,
    });
  });

  router.get('/compare/yields', (req, res) => {
    const capitalUsd = parsePositiveNumber(req.query.capital, 5000, 10, 10000000);
    const days = parsePositiveNumber(req.query.days, 365, 1, 3650);
    const filterRaw = String(req.query.type ?? 'all');
    const instrumentFilter = (
      VALID_INSTRUMENTS.has(filterRaw) ? filterRaw : 'all'
    ) as 'all' | YieldComparisonRow['instrumentType'];

    const rows = calculateYieldComparison({ capitalUsd, days, instrumentFilter });
    res.json({
      params: { capitalUsd, days, instrumentFilter },
      rows,
    });
  });

  router.get('/seo', (req, res) => {
    const rawPath = typeof req.query.path === 'string' ? req.query.path : '/';
    const safePath = rawPath.startsWith('/') ? rawPath.slice(0, 120) : '/';
    const meta = resolveSeoMetadata(safePath, marketWorker.getSnapshot());
    res.json(meta);
  });

  // Lightweight, strictly-validated affiliate click tracker (in-memory, rate-limited per IP)
  const clickStats = {
    totalClicks: 0,
    byProvider: {} as Record<string, number>,
    byVertical: {} as Record<string, number>,
    recent: [] as Array<{ providerId: string; vertical: string; at: string }>,
  };
  const validVerticals = new Set(['subscriptions', 'freelance', 'travel', 'yields', 'sponsor']);
  const ipWindow = new Map<string, { count: number; resetAt: number }>();

  router.post('/track/click', (req, res) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const bucket = ipWindow.get(ip);
    if (!bucket || now > bucket.resetAt) {
      ipWindow.set(ip, { count: 1, resetAt: now + 60_000 });
    } else if (bucket.count >= 40) {
      res.status(429).json({ ok: false });
      return;
    } else {
      bucket.count += 1;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const providerId = typeof body.providerId === 'string' ? body.providerId.trim().toLowerCase() : '';
    const vertical = typeof body.vertical === 'string' ? body.vertical.trim().toLowerCase() : '';

    if (!/^[a-z0-9-]{2,48}$/.test(providerId) || !validVerticals.has(vertical)) {
      res.status(400).json({ ok: false });
      return;
    }

    clickStats.totalClicks += 1;
    clickStats.byProvider[providerId] = (clickStats.byProvider[providerId] || 0) + 1;
    clickStats.byVertical[vertical] = (clickStats.byVertical[vertical] || 0) + 1;
    clickStats.recent.unshift({ providerId, vertical, at: new Date().toISOString() });
    if (clickStats.recent.length > 30) {
      clickStats.recent.pop();
    }

    res.status(204).end();
  });

  router.get('/track/stats', async (req, res) => {
    const isVerifiedAdmin = await verifyAdminBearerToken(req.get('authorization'));
    if (!isVerifiedAdmin) {
      res.status(403).json({ error: 'Acceso restringido a administradores verificados.' });
      return;
    }
    res.json(clickStats);
  });

  router.post('/worker/refresh', async (_req, res) => {
    const result = await marketWorker.pollNow(false);
    res.json({
      refreshed: result.refreshed,
      cooldownRemainingSec: result.cooldownRemainingSec ?? 0,
      snapshot: result.snapshot,
      worker: marketWorker.getWorkerStats(),
    });
  });

  return router;
}
