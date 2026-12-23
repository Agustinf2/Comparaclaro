import { TRAVEL_DESTINATIONS, YIELD_PRODUCTS } from './catalog.ts';
import type {
  AdminFirestoreOverrides,
  FreelanceComparisonRow,
  HistoricalDay,
  MarketSnapshot,
  PersistedProviderConfig,
  PersistedYieldConfig,
  ProvinceId,
  SubscriptionComparisonRow,
  TravelComparisonRow,
  TravelDestinationCode,
  YieldComparisonRow,
  YieldProduct,
} from './types.ts';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function applyFirestoreOverridesToSnapshot(
  snapshot: MarketSnapshot,
  overrides?: AdminFirestoreOverrides
): MarketSnapshot {
  if (!overrides) return snapshot;

  const mergedRules = overrides.taxAR
    ? {
        ...snapshot.rules,
        ivaDigitalPct: overrides.taxAR.ivaDigitalPct,
        percepcionGananciasPct: overrides.taxAR.percepcionGananciasPct,
        comexAnnualLimitUsd: overrides.taxAR.comexAnnualLimitUsd,
        iibbByProvince: {
          ...snapshot.rules.iibbByProvince,
          caba: { label: `CABA (${overrides.taxAR.iibbCabaPct}%)`, ratePct: overrides.taxAR.iibbCabaPct },
          pba: { label: `Buenos Aires (${overrides.taxAR.iibbPbaPct}%)`, ratePct: overrides.taxAR.iibbPbaPct },
          cordoba: { label: `Córdoba (${overrides.taxAR.iibbCordobaPct}%)`, ratePct: overrides.taxAR.iibbCordobaPct },
        },
      }
    : snapshot.rules;

  // Merge persisted Firestore daily history entries over baseline curve
  const historyMap = new Map<string, HistoricalDay>();
  for (const day of snapshot.history30d) {
    historyMap.set(day.date, day);
  }
  for (const saved of overrides.rateHistory) {
    historyMap.set(saved.date, {
      date: saved.date,
      oficial: saved.oficial,
      mep: saved.mep,
      cripto: saved.cripto,
      tarjeta: saved.tarjeta,
    });
  }
  const mergedHistory = Array.from(historyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-90);

  const tarjetaSell = overrides.taxAR
    ? round2(snapshot.quotes.oficial.sell * (1 + mergedRules.percepcionGananciasPct / 100))
    : snapshot.quotes.tarjeta.sell;

  return {
    ...snapshot,
    quotes: {
      ...snapshot.quotes,
      tarjeta: {
        ...snapshot.quotes.tarjeta,
        sell: tarjetaSell,
      },
    },
    rules: mergedRules,
    history30d: mergedHistory,
  };
}

export interface SubscriptionCalcParams {
  amountUsd: number;
  province: ProvinceId;
  isDigitalServiceIva: boolean;
}

export function calculateSubscriptionComparison(
  snapshot: MarketSnapshot,
  params: SubscriptionCalcParams,
  providerOverrides?: Record<string, PersistedProviderConfig>
): SubscriptionComparisonRow[] {
  const amountUsd = Math.max(0.5, Number.isFinite(params.amountUsd) ? params.amountUsd : 20);
  const rules = snapshot.rules;
  const iibbPct = rules.iibbByProvince[params.province]?.ratePct ?? 2;
  const ivaPct = params.isDigitalServiceIva ? rules.ivaDigitalPct : 0;

  const oficialSell = snapshot.quotes.oficial.sell;
  const mepSell = snapshot.quotes.mep.sell;
  const criptoSell = snapshot.quotes.cripto.sell;

  const wDolarApp = snapshot.wallets.dolarapp?.buyUsdt ?? criptoSell * 1.005;
  const wAstroPay = snapshot.wallets.astropay?.buyUsdt ?? criptoSell * 0.996;
  const wBelo = snapshot.wallets.belo?.buyUsdt ?? criptoSell * 1.012;
  const wLemon = snapshot.wallets.lemon?.buyUsdt ?? criptoSell * 1.015;
  const wWallbit = snapshot.wallets.wallbit?.buyUsdt ?? criptoSell * 1.008;
  const wTakenos = snapshot.wallets.takenos?.buyUsdt ?? criptoSell * 1.014;
  const wBrubank = snapshot.wallets.brubank?.buyUsdt ?? mepSell * 1.012;
  const wPrex = snapshot.wallets.prex?.buyUsdt ?? mepSell * 1.018;

  const tarjetaBase = amountUsd * oficialSell;
  const tarjetaPercepcion = tarjetaBase * (rules.percepcionGananciasPct / 100);
  const tarjetaIva = tarjetaBase * (ivaPct / 100);
  const tarjetaIibb = tarjetaBase * (iibbPct / 100);
  const tarjetaTotal = tarjetaBase + tarjetaPercepcion + tarjetaIva + tarjetaIibb;

  const mepCardBase = amountUsd * mepSell;
  const mepCardIva = amountUsd * oficialSell * (ivaPct / 100);
  const mepCardIibb = amountUsd * oficialSell * (iibbPct / 100);
  const mepCardTotal = mepCardBase + mepCardIva + mepCardIibb;

  const rawRows: Array<Omit<SubscriptionComparisonRow, 'diffVsBestPct' | 'savingsVsTarjetaArs'>> = [
    {
      id: 'astropay-global',
      slug: 'astropay',
      providerName: 'AstroPay (Tarjeta Global)',
      methodType: 'Tarjeta internacional USD',
      settlementNote: 'Debita en USD · Sin percepción 30%',
      effectiveRate: round2(wAstroPay),
      baseArs: round2(amountUsd * wAstroPay),
      taxesArs: 0,
      feesArs: 0,
      totalArs: round2(amountUsd * wAstroPay),
      breakdown: [
        { label: `Conversión ${amountUsd.toFixed(2)} USD a tasa AstroPay`, amountArs: round2(amountUsd * wAstroPay), note: `$${round2(wAstroPay)}/USD` },
        { label: `Percepción Ganancias (${rules.percepcionGananciasPct}%)`, amountArs: 0, note: 'No aplica en tarjeta global emitida en el exterior' },
      ],
      affiliateUrl: 'https://www.astropay.com',
      affiliateCta: 'Usar AstroPay',
    },
    {
      id: 'dolarapp-card',
      slug: 'dolarapp',
      providerName: 'DolarApp (Mastercard USDc)',
      methodType: 'Tarjeta internacional USDc',
      settlementNote: 'Sin percepción 30% · Recarga en ARS por CVU',
      effectiveRate: round2(wDolarApp),
      baseArs: round2(amountUsd * wDolarApp),
      taxesArs: 0,
      feesArs: 0,
      totalArs: round2(amountUsd * wDolarApp),
      breakdown: [
        { label: `Compra de ${amountUsd.toFixed(2)} USDc`, amountArs: round2(amountUsd * wDolarApp), note: `$${round2(wDolarApp)}/USDc` },
        { label: 'Impuestos locales sobre tarjeta', amountArs: 0, note: 'Tarjeta internacional debitada en USDc' },
      ],
      affiliateUrl: 'https://www.dolarapp.com',
      affiliateCta: 'Abrir DolarApp',
      sponsored: true,
      sponsoredNote: 'Patrocinado · Posición real sin alterar',
    },
    {
      id: 'wallbit-card',
      slug: 'wallbit',
      providerName: 'Wallbit (Tarjeta Virtual USD)',
      methodType: 'Cuenta en EE. UU.',
      settlementNote: 'Ideal si ya cobrás saldo en USD',
      effectiveRate: round2(wWallbit * 1.005),
      baseArs: round2(amountUsd * wWallbit),
      taxesArs: 0,
      feesArs: round2(amountUsd * wWallbit * 0.005),
      totalArs: round2(amountUsd * wWallbit * 1.005),
      breakdown: [
        { label: `Fondeo equivalente a ${amountUsd.toFixed(2)} USD`, amountArs: round2(amountUsd * wWallbit), note: `$${round2(wWallbit)}/USD` },
        { label: 'Costo operativo estimado (0.5%)', amountArs: round2(amountUsd * wWallbit * 0.005) },
      ],
      affiliateUrl: 'https://www.wallbit.io',
      affiliateCta: 'Abrir Wallbit',
    },
    {
      id: 'belo-usdc',
      slug: 'belo',
      providerName: 'Belo (Gift Card / Saldo USDC)',
      methodType: 'Billetera cripto',
      settlementNote: 'Acreditación instantánea · Ideal Steam / Digital',
      effectiveRate: round2(wBelo),
      baseArs: round2(amountUsd * wBelo),
      taxesArs: 0,
      feesArs: 0,
      totalArs: round2(amountUsd * wBelo),
      breakdown: [
        { label: `Compra de ${amountUsd.toFixed(2)} USDC en Belo`, amountArs: round2(amountUsd * wBelo), note: `$${round2(wBelo)}/USDC` },
        { label: 'Percepción Ganancias', amountArs: 0, note: 'Evitada usando saldo cripto / gift cards' },
      ],
      affiliateUrl: 'https://www.belo.app',
      affiliateCta: 'Abrir Belo',
    },
    {
      id: 'takenos-card',
      slug: 'takenos',
      providerName: 'Takenos (Takecard USD)',
      methodType: 'Billetera global USD',
      settlementNote: 'Tarjeta virtual en USD · Recarga directa',
      effectiveRate: round2(wTakenos),
      baseArs: round2(amountUsd * wTakenos),
      taxesArs: 0,
      feesArs: 0,
      totalArs: round2(amountUsd * wTakenos),
      breakdown: [
        { label: `Equivalente en saldo USD (${amountUsd.toFixed(2)} USD)`, amountArs: round2(amountUsd * wTakenos), note: `$${round2(wTakenos)}/USD` },
      ],
      affiliateUrl: 'https://www.takenos.com',
      affiliateCta: 'Abrir Takenos',
    },
    {
      id: 'brubank-usd-sub',
      slug: 'brubank',
      providerName: 'Brubank (Visa Débito en USD)',
      methodType: 'Débito directo en caja USD',
      settlementNote: `Sin percepción ${rules.percepcionGananciasPct}% · Con IVA digital si aplica`,
      effectiveRate: round2((amountUsd * wBrubank + mepCardIva + mepCardIibb) / amountUsd),
      baseArs: round2(amountUsd * wBrubank),
      taxesArs: round2(mepCardIva + mepCardIibb),
      feesArs: 0,
      totalArs: round2(amountUsd * wBrubank + mepCardIva + mepCardIibb),
      breakdown: [
        { label: `Dólares comprados en Brubank (${amountUsd.toFixed(2)} USD)`, amountArs: round2(amountUsd * wBrubank), note: `$${round2(wBrubank)}/USD` },
        ...(ivaPct > 0 ? [{ label: `IVA Servicios Digitales (${ivaPct}%)`, amountArs: round2(mepCardIva) }] : []),
        ...(iibbPct > 0 ? [{ label: `IIBB provincial (${iibbPct}%)`, amountArs: round2(mepCardIibb) }] : []),
      ],
      affiliateUrl: 'https://www.brubank.com',
      affiliateCta: 'Ver Brubank',
    },
    {
      id: 'prex-usd-sub',
      slug: 'prex',
      providerName: 'Prex (Mastercard en USD)',
      methodType: 'Billetera prepaga USD',
      settlementNote: 'Debita saldo USD propio · Sin percepción 30%',
      effectiveRate: round2((amountUsd * wPrex + mepCardIva) / amountUsd),
      baseArs: round2(amountUsd * wPrex),
      taxesArs: round2(mepCardIva),
      feesArs: 0,
      totalArs: round2(amountUsd * wPrex + mepCardIva),
      breakdown: [
        { label: `Saldo USD en Prex (${amountUsd.toFixed(2)} USD)`, amountArs: round2(amountUsd * wPrex), note: `$${round2(wPrex)}/USD` },
        ...(ivaPct > 0 ? [{ label: `IVA Servicios Digitales (${ivaPct}%)`, amountArs: round2(mepCardIva) }] : []),
      ],
      affiliateUrl: 'https://www.prexcard.com.ar',
      affiliateCta: 'Abrir Prex',
    },
    {
      id: 'tarjeta-mep',
      slug: 'dolar-mep',
      providerName: 'Tarjeta de Crédito + Dólar MEP',
      methodType: 'Stop Debit + USD propios',
      settlementNote: `Evitás el ${rules.percepcionGananciasPct}% de percepción · Pagás IVA si es servicio digital`,
      effectiveRate: round2(mepCardTotal / amountUsd),
      baseArs: round2(mepCardBase),
      taxesArs: round2(mepCardIva + mepCardIibb),
      feesArs: 0,
      totalArs: round2(mepCardTotal),
      breakdown: [
        { label: `Compra de ${amountUsd.toFixed(2)} USD al Dólar MEP`, amountArs: round2(mepCardBase), note: `$${round2(mepSell)}/USD` },
        ...(ivaPct > 0 ? [{ label: `IVA Servicios Digitales (${ivaPct}% sobre oficial)`, amountArs: round2(mepCardIva) }] : []),
        ...(iibbPct > 0 ? [{ label: `IIBB ${rules.iibbByProvince[params.province]?.label ?? ''}`, amountArs: round2(mepCardIibb) }] : []),
      ],
      affiliateUrl: 'https://www.bcra.gob.ar',
      affiliateCta: 'Cómo hacer Stop Debit',
    },
    {
      id: 'lemon-card',
      slug: 'lemon',
      providerName: 'Lemon (Pago en cripto USDT/USDC)',
      methodType: 'Billetera cripto',
      settlementNote: 'Incluye comisión cripto + IVA digital en tarjeta local',
      effectiveRate: round2((amountUsd * wLemon + mepCardIva) / amountUsd),
      baseArs: round2(amountUsd * wLemon),
      taxesArs: round2(mepCardIva),
      feesArs: 0,
      totalArs: round2(amountUsd * wLemon + mepCardIva),
      breakdown: [
        { label: `Compra de ${amountUsd.toFixed(2)} USDT en Lemon`, amountArs: round2(amountUsd * wLemon), note: `$${round2(wLemon)}/USDT` },
        ...(ivaPct > 0 ? [{ label: `IVA Servicios Digitales (${ivaPct}%)`, amountArs: round2(mepCardIva) }] : []),
      ],
      affiliateUrl: 'https://www.lemon.me',
      affiliateCta: 'Abrir Lemon',
    },
    {
      id: 'tarjeta-pesos',
      slug: 'dolar-tarjeta',
      providerName: 'Tarjeta Bancaria en Pesos (Dólar Tarjeta)',
      methodType: 'Débito / Crédito en ARS',
      settlementNote: `Incluye ${rules.percepcionGananciasPct}% percepción${ivaPct > 0 ? ` + ${ivaPct}% IVA` : ''}${iibbPct > 0 ? ` + ${iibbPct}% IIBB` : ''}`,
      effectiveRate: round2(tarjetaTotal / amountUsd),
      baseArs: round2(tarjetaBase),
      taxesArs: round2(tarjetaPercepcion + tarjetaIva + tarjetaIibb),
      feesArs: 0,
      totalArs: round2(tarjetaTotal),
      breakdown: [
        { label: `Base Dólar Oficial (${amountUsd.toFixed(2)} USD)`, amountArs: round2(tarjetaBase), note: `$${round2(oficialSell)}/USD` },
        { label: `Percepción Ganancias (${rules.percepcionGananciasPct}%)`, amountArs: round2(tarjetaPercepcion) },
        ...(ivaPct > 0 ? [{ label: `IVA Servicios Digitales (${ivaPct}%)`, amountArs: round2(tarjetaIva) }] : []),
        ...(iibbPct > 0 ? [{ label: `IIBB provincial (${iibbPct}%)`, amountArs: round2(tarjetaIibb) }] : []),
      ],
      affiliateUrl: 'https://www.afip.gob.ar',
      affiliateCta: 'Ver desglose impositivo',
    },
  ];

  // Apply admin-edited affiliate links, sponsorship flags, and active toggles from Firestore
  const patched = rawRows
    .filter((row) => {
      const ov = providerOverrides?.[row.slug];
      return ov ? ov.isActive : true;
    })
    .map((row) => {
      const ov = providerOverrides?.[row.slug];
      if (!ov) return row;
      return {
        ...row,
        affiliateUrl: ov.affiliateUrl,
        affiliateCta: ov.affiliateCta,
        sponsored: ov.sponsored,
        sponsoredNote: ov.sponsoredNote || row.sponsoredNote,
      };
    });

  patched.sort((a, b) => a.totalArs - b.totalArs);
  const bestTotal = patched[0]?.totalArs ?? 1;

  return patched.map((row) => ({
    ...row,
    diffVsBestPct: round2(((row.totalArs - bestTotal) / bestTotal) * 100),
    savingsVsTarjetaArs: round2(Math.max(0, tarjetaTotal - row.totalArs)),
  }));
}

export type FreelanceOrigin = 'usa_ach' | 'eu_sepa' | 'platform';

export interface FreelanceCalcParams {
  amountUsd: number;
  origin: FreelanceOrigin;
}

export interface DefaultFreelanceFeePreset {
  providerId: string;
  displayName: string;
  fixedFeeUsd: number;
  percentFeePct: number;
  settlementTime: string;
  affiliateUrl: string;
  affiliateCta: string;
  sponsored: boolean;
  sponsoredNote: string;
}

export const DEFAULT_FREELANCE_FEES: DefaultFreelanceFeePreset[] = [
  {
    providerId: 'dolarapp',
    displayName: 'DolarApp',
    fixedFeeUsd: 3,
    percentFeePct: 0,
    settlementTime: 'Inmediata al acreditar ACH',
    affiliateUrl: 'https://www.dolarapp.com',
    affiliateCta: 'Abrir DolarApp',
    sponsored: true,
    sponsoredNote: 'Patrocinado · Ranking transparente',
  },
  {
    providerId: 'wallbit',
    displayName: 'Wallbit',
    fixedFeeUsd: 0,
    percentFeePct: 0.75,
    settlementTime: 'Mismo día a 24 hs hábiles',
    affiliateUrl: 'https://www.wallbit.io',
    affiliateCta: 'Abrir Wallbit',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'banco-comex',
    displayName: 'Banco Local (Export. Servicios + MEP)',
    fixedFeeUsd: 55,
    percentFeePct: 0.25,
    settlementTime: '2 a 4 días hábiles',
    affiliateUrl: 'https://www.bcra.gob.ar',
    affiliateCta: 'Ver guía Factura E',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'takenos',
    displayName: 'Takenos',
    fixedFeeUsd: 0,
    percentFeePct: 1.25,
    settlementTime: 'Inmediata (ARS / USDT)',
    affiliateUrl: 'https://www.takenos.com',
    affiliateCta: 'Abrir Takenos',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'wise',
    displayName: 'Wise (vía puente USD/Cripto)',
    fixedFeeUsd: 4.14,
    percentFeePct: 1.15,
    settlementTime: '1 a 2 días hábiles',
    affiliateUrl: 'https://wise.com',
    affiliateCta: 'Ver Wise',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'deel',
    displayName: 'Deel (Retiro a USDC / Billetera)',
    fixedFeeUsd: 5,
    percentFeePct: 1.5,
    settlementTime: 'Inmediata a 24 hs',
    affiliateUrl: 'https://www.deel.com',
    affiliateCta: 'Ver Deel',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'belo',
    displayName: 'Belo (Cobro USDc / Payoneer)',
    fixedFeeUsd: 0,
    percentFeePct: 1.8,
    settlementTime: 'Inmediata 24/7',
    affiliateUrl: 'https://www.belo.app',
    affiliateCta: 'Abrir Belo',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'lemon',
    displayName: 'Lemon (Recibir USDT / USDC)',
    fixedFeeUsd: 0,
    percentFeePct: 1.0,
    settlementTime: 'Inmediata 24/7',
    affiliateUrl: 'https://www.lemon.me',
    affiliateCta: 'Abrir Lemon',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'astropay',
    displayName: 'AstroPay',
    fixedFeeUsd: 0,
    percentFeePct: 1.9,
    settlementTime: 'Inmediata a 24 hs',
    affiliateUrl: 'https://www.astropay.com',
    affiliateCta: 'Abrir AstroPay',
    sponsored: false,
    sponsoredNote: '',
  },
  {
    providerId: 'payoneer',
    displayName: 'Payoneer (Retiro vía Belo / Puente)',
    fixedFeeUsd: 0,
    percentFeePct: 3.9,
    settlementTime: 'Inmediata a 24 hs',
    affiliateUrl: 'https://www.payoneer.com',
    affiliateCta: 'Abrir Payoneer',
    sponsored: false,
    sponsoredNote: '',
  },
];

export function calculateFreelanceComparison(
  snapshot: MarketSnapshot,
  params: FreelanceCalcParams,
  providerOverrides?: Record<string, PersistedProviderConfig>
): FreelanceComparisonRow[] {
  const grossUsd = Math.max(50, Number.isFinite(params.amountUsd) ? params.amountUsd : 2000);
  const mepBuy = snapshot.quotes.mep.buy;
  const criptoBuy = snapshot.quotes.cripto.buy;
  const midMarketRef = grossUsd * Math.max(mepBuy, criptoBuy);

  const sDolarApp = snapshot.wallets.dolarapp?.sellUsdt ?? criptoBuy * 0.996;
  const sWallbit = snapshot.wallets.wallbit?.sellUsdt ?? criptoBuy * 0.994;
  const sTakenos = snapshot.wallets.takenos?.sellUsdt ?? criptoBuy * 0.992;
  const sBelo = snapshot.wallets.belo?.sellUsdt ?? criptoBuy * 0.991;
  const sLemon = snapshot.wallets.lemon?.sellUsdt ?? criptoBuy * 0.99;
  const sAstroPay = snapshot.wallets.astropay?.sellUsdt ?? criptoBuy * 0.988;

  const extraSepaFeePct = params.origin === 'eu_sepa' ? 0.35 : 0;

  const fxById: Record<string, { fxRate: number; category: string; routeSteps: (fx: number, fixed: number, pct: number) => string[] }> = {
    dolarapp: {
      fxRate: sDolarApp,
      category: 'Cuenta USD en EE. UU.',
      routeSteps: (fx, fixed) => [
        `Recibís por transferencia ACH en tu cuenta USDc (US$ ${fixed} fijos).`,
        `Convertís USDc a pesos dentro de la app a $${round2(fx)}/USD.`,
        'Transferís ARS al instante a tu CBU/CVU bancario sin costo.',
      ],
    },
    wallbit: {
      fxRate: sWallbit,
      category: 'Cuenta USD en EE. UU.',
      routeSteps: (_fx, _fixed, pct) => [
        'Recibís ACH en tu cuenta bancaria en EE. UU. a tu nombre.',
        `Liquidás a pesos argentinos con comisión operativa del ${pct.toFixed(2)}%.`,
        'Recibís los pesos en tu cuenta bancaria local.',
      ],
    },
    'banco-comex': {
      fxRate: mepBuy,
      category: 'Banco local · 100% formal',
      routeSteps: (fx, fixed, pct) => [
        `Emitís Factura E y recibís SWIFT en tu caja de ahorro USD (cupo anual US$ ${snapshot.rules.comexAnnualLimitUsd.toLocaleString('es-AR')}).`,
        `Comisión estimada SWIFT + banco corresponsal + Comex: US$ ${fixed} + ${pct.toFixed(2)}%.`,
        `Vendés tus dólares vía Dólar MEP a $${round2(fx)}/USD y obtenés pesos bancarizados.`,
      ],
    },
    takenos: {
      fxRate: sTakenos,
      category: 'Billetera global',
      routeSteps: (fx, _fixed, pct) => [
        'Recibís tu pago en cuenta ACH/SEPA a tu nombre en Takenos.',
        `Comisión de retiro a pesos: ${pct.toFixed(2)}%.`,
        `Acreditación en ARS a $${round2(fx)}/USD.`,
      ],
    },
    wise: {
      fxRate: criptoBuy * 0.993,
      category: 'Cuenta multidivisa',
      routeSteps: () => [
        'Recibís el pago en tu cuenta Wise (USD/EUR) con tarifa local mínima.',
        'Enviás por ACH a billetera puente (ej. DolarApp/Takenos/Wallbit).',
        'Convertís a ARS al dólar cripto vigente en el día.',
      ],
    },
    deel: {
      fxRate: sLemon,
      category: 'Plataforma freelance',
      routeSteps: (fx) => [
        'Tu cliente deposita tu contrato en Deel.',
        'Retirás en USDC hacia Lemon/Belo o por ACH hacia cuenta USD.',
        `Vendés stablecoins a pesos al tipo de cambio del día ($${round2(fx)}/USD).`,
      ],
    },
    belo: {
      fxRate: sBelo,
      category: 'Billetera cripto',
      routeSteps: (fx) => [
        'Recibís saldo USD/USDC mediante integración directa o puente.',
        `Vendés USDC a ARS en Belo a $${round2(fx)}/USD.`,
        'Disponibilidad inmediata 24/7 por transferencia CVU.',
      ],
    },
    lemon: {
      fxRate: sLemon,
      category: 'Billetera cripto',
      routeSteps: (fx) => [
        'Si tu cliente paga directo en USDC/USDT por red Polygon, Arbitrum o Solana (fee mínimo).',
        `Vendés a pesos en Lemon a $${round2(fx)}/USD (spread incluido).`,
        'Transferís ARS gratis a cualquier banco o billetera.',
      ],
    },
    astropay: {
      fxRate: sAstroPay,
      category: 'Billetera global',
      routeSteps: (fx) => [
        'Recibís fondos en tu billetera USD en AstroPay.',
        `Convertís a pesos argentinos al tipo de cambio operativo ($${round2(fx)}/USD).`,
        'Retirás a tu CBU/CVU en el día.',
      ],
    },
    payoneer: {
      fxRate: sBelo,
      category: 'Plataforma freelance',
      routeSteps: (fx, _fixed, pct) => [
        'Comisión de recepción de pago en Payoneer + enlace hacia billetera local.',
        `Costo total combinado aplicado: ${pct.toFixed(2)}%.`,
        `Conversión final a pesos en mano a $${round2(fx)}/USD.`,
      ],
    },
  };

  const computed = DEFAULT_FREELANCE_FEES.filter((preset) => {
    const ov = providerOverrides?.[preset.providerId];
    return ov ? ov.isActive : true;
  }).map((preset) => {
    const ov = providerOverrides?.[preset.providerId];
    const meta = fxById[preset.providerId];
    const fixedFeeUsd = ov ? ov.fixedFeeUsd : preset.fixedFeeUsd;
    const basePct = ov ? ov.percentFeePct : preset.percentFeePct;
    const addSepa = ['dolarapp', 'wallbit', 'takenos', 'belo', 'lemon', 'astropay'].includes(preset.providerId);
    const totalPct = basePct + (addSepa ? extraSepaFeePct : 0);

    const percentFeeUsd = round2(grossUsd * (totalPct / 100));
    const netUsdBeforeFx = Math.max(0, round2(grossUsd - fixedFeeUsd - percentFeeUsd));
    const netArsInHand = round2(netUsdBeforeFx * meta.fxRate);
    const effectiveFxRate = round2(netArsInHand / grossUsd);
    const lossVsMidMarketPct = round2(Math.max(0, ((midMarketRef - netArsInHand) / midMarketRef) * 100));

    return {
      id: preset.providerId,
      slug: preset.providerId,
      providerName: ov ? ov.displayName : preset.displayName,
      category: meta.category,
      settlementTime: ov ? ov.settlementTime : preset.settlementTime,
      grossUsd,
      fixedFeeUsd,
      percentFeeUsd,
      netUsdBeforeFx,
      effectiveFxRate,
      netArsInHand,
      lossVsMidMarketPct,
      diffVsBestArs: 0,
      routeSteps: meta.routeSteps(meta.fxRate, fixedFeeUsd, totalPct),
      affiliateUrl: ov ? ov.affiliateUrl : preset.affiliateUrl,
      affiliateCta: ov ? ov.affiliateCta : preset.affiliateCta,
      sponsored: ov ? ov.sponsored : preset.sponsored,
      sponsoredNote: ov ? ov.sponsoredNote : preset.sponsoredNote,
    };
  });

  computed.sort((a, b) => b.netArsInHand - a.netArsInHand);
  const bestArs = computed[0]?.netArsInHand ?? 0;

  return computed.map((row) => ({
    ...row,
    diffVsBestArs: round2(bestArs - row.netArsInHand),
  }));
}

export interface TravelCalcParams {
  destination: TravelDestinationCode;
  localAmount: number;
}

export function calculateTravelComparison(
  snapshot: MarketSnapshot,
  params: TravelCalcParams,
  providerOverrides?: Record<string, PersistedProviderConfig>
): TravelComparisonRow[] {
  const dest = TRAVEL_DESTINATIONS.find((d) => d.code === params.destination) ?? TRAVEL_DESTINATIONS[0];
  const localAmount = Math.max(1, Number.isFinite(params.localAmount) ? params.localAmount : dest.defaultLocalAmount);

  const fxPerUsd =
    dest.code === 'BR'
      ? snapshot.fxCrossRates.USD_BRL
      : dest.code === 'CL'
        ? snapshot.fxCrossRates.USD_CLP
        : dest.code === 'EU'
          ? snapshot.fxCrossRates.USD_EUR
          : dest.code === 'UY'
            ? snapshot.fxCrossRates.USD_UYU
            : 1;

  const usdEquivalent = round2(localAmount / fxPerUsd);
  const mepSell = snapshot.quotes.mep.sell;
  const criptoSell = snapshot.quotes.cripto.sell;
  const blueSell = snapshot.quotes.blue.sell;
  const tarjetaRate = snapshot.quotes.oficial.sell * (1 + snapshot.rules.percepcionGananciasPct / 100);
  const tarjetaTotal = round2(usdEquivalent * tarjetaRate);

  const walletRate = (id: string, fallback: number, spreadMult = 1): { rate: number; source: 'live' | 'estimated' } => {
    const w = snapshot.wallets[id];
    const base = w?.buyUsdt ?? fallback;
    const isLive = w?.source === 'criptoya';
    return {
      rate: round2(base * spreadMult),
      source: isLive ? 'live' : 'estimated',
    };
  };

  const makeRow = (
    item: Omit<TravelComparisonRow, 'diffVsBestArs' | 'savingsVsTarjetaArs' | 'arsPerLocalUnit' | 'totalArs'> & {
      effectiveArsPerUsd: number;
    }
  ): Omit<TravelComparisonRow, 'diffVsBestArs' | 'savingsVsTarjetaArs'> => {
    const totalArs = round2(usdEquivalent * item.effectiveArsPerUsd);
    const arsPerLocalUnit = Math.round((totalArs / localAmount) * 10000) / 10000;
    return {
      ...item,
      totalArs,
      arsPerLocalUnit,
    };
  };

  const wCocos = walletRate('cocos', criptoSell, 1.004);
  const wFiwind = walletRate('fiwind', criptoSell, 1.006);
  const wBelo = walletRate('belo', criptoSell, 1.01);
  const wLemon = walletRate('lemon', criptoSell, 1.012);
  const wAstroPay = walletRate('astropay', criptoSell, 1.008);
  const wTakenos = walletRate('takenos', criptoSell, 1.011);
  const wDolarApp = walletRate('dolarapp', criptoSell, 1.006);
  const wPrex = walletRate('prex', mepSell * 1.018, 1.005);
  const wBrubank = walletRate('brubank', mepSell * 1.012, 1.004);
  const wMercadoPago = walletRate('mercadopago', mepSell * 1.032, 1.006);
  const wSatoshiTango = walletRate('satoshitango', criptoSell, 1.014);
  const wRipio = walletRate('ripio', criptoSell, 1.015);
  const wWallbit = walletRate('wallbit', criptoSell, 1.008);

  const brazilPixRows: Array<Omit<TravelComparisonRow, 'diffVsBestArs' | 'savingsVsTarjetaArs'>> =
    dest.code === 'BR'
      ? [
          makeRow({
            id: 'cocos-pix',
            slug: 'cocos',
            providerName: 'Cocos Pay (PIX)',
            methodLabel: 'QR PIX directo desde ARS o USD',
            methodGroup: 'pix',
            availabilityNote: 'Sin percepción · Aceptado en todo Brasil',
            quoteSource: wCocos.source,
            usdEquivalent,
            effectiveArsPerUsd: wCocos.rate,
            breakdown: [
              'Escaneás cualquier QR PIX desde la app de Cocos y debitás en pesos o dólares.',
              'Cotización vinculada al mercado en tiempo real sin percepción del 30%.',
            ],
            affiliateUrl: 'https://cocos.capital',
            affiliateCta: 'Abrir Cocos',
          }),
          makeRow({
            id: 'fiwind-pix',
            slug: 'fiwind',
            providerName: 'Fiwind (PIX)',
            methodLabel: 'QR PIX desde ARS o USDT',
            methodGroup: 'pix',
            availabilityNote: 'Spread cripto muy bajo · 24/7',
            quoteSource: wFiwind.source,
            usdEquivalent,
            effectiveArsPerUsd: wFiwind.rate,
            breakdown: [
              'Conversión instantánea ARS/USDT a Reales mediante red PIX.',
              'Sin impuesto ni percepción de Dólar Tarjeta.',
            ],
            affiliateUrl: 'https://www.fiwind.io',
            affiliateCta: 'Abrir Fiwind',
          }),
          makeRow({
            id: 'belo-pix',
            slug: 'belo',
            providerName: 'Belo (PIX)',
            methodLabel: 'Pago instantáneo con QR PIX desde ARS/USDT',
            methodGroup: 'pix',
            availabilityNote: 'Muy usada en Brasil · Aceptada en 99% de comercios',
            quoteSource: wBelo.source,
            usdEquivalent,
            effectiveArsPerUsd: wBelo.rate,
            breakdown: [
              'Escaneás cualquier QR PIX en reales y pagás directo desde saldo en pesos o USDT.',
              'Sin impuesto ni percepción de Dólar Tarjeta.',
            ],
            affiliateUrl: 'https://www.belo.app',
            affiliateCta: 'Abrir Belo',
          }),
          makeRow({
            id: 'lemon-pix',
            slug: 'lemon',
            providerName: 'Lemon (PIX)',
            methodLabel: 'QR PIX directo con pesos o cripto',
            methodGroup: 'pix',
            availabilityNote: 'Instantáneo 24/7 en Brasil',
            quoteSource: wLemon.source,
            usdEquivalent,
            effectiveArsPerUsd: wLemon.rate,
            breakdown: ['Pagás en reales mediante PIX con débito inmediato en ARS o USDC.'],
            affiliateUrl: 'https://www.lemon.me',
            affiliateCta: 'Abrir Lemon',
          }),
          makeRow({
            id: 'astropay-pix',
            slug: 'astropay',
            providerName: 'AstroPay (PIX Brasil)',
            methodLabel: 'QR PIX + Tarjeta Global multimoneda',
            methodGroup: 'pix',
            availabilityNote: 'Compatible con PIX y contactless · Sin percepción',
            quoteSource: wAstroPay.source,
            usdEquivalent,
            effectiveArsPerUsd: wAstroPay.rate,
            breakdown: ['Pagás escaneando PIX en Brasil o usando tu tarjeta AstroPay en reales/USD.'],
            affiliateUrl: 'https://www.astropay.com',
            affiliateCta: 'Abrir AstroPay',
          }),
          makeRow({
            id: 'takenos-pix',
            slug: 'takenos',
            providerName: 'Takenos (PIX)',
            methodLabel: 'QR PIX desde saldo USD o ARS',
            methodGroup: 'pix',
            availabilityNote: 'Ideal si ya tenés saldo freelance USD',
            quoteSource: wTakenos.source,
            usdEquivalent,
            effectiveArsPerUsd: wTakenos.rate,
            breakdown: ['Pagás cualquier QR PIX en Brasil directamente desde Takenos sin percepción local.'],
            affiliateUrl: 'https://www.takenos.com',
            affiliateCta: 'Abrir Takenos',
          }),
          makeRow({
            id: 'dolarapp-pix',
            slug: 'dolarapp',
            providerName: 'DolarApp (PIX / Mastercard)',
            methodLabel: 'QR PIX en reales o tarjeta USDc contactless',
            methodGroup: 'pix',
            availabilityNote: 'Sin percepción · Apple Pay / Google Pay',
            quoteSource: wDolarApp.source,
            usdEquivalent,
            effectiveArsPerUsd: wDolarApp.rate,
            breakdown: [
              'Cargás ARS o USDc y pagás por PIX o con Mastercard internacional en Brasil.',
              'Evitás el 30% de percepción de Ganancias.',
            ],
            affiliateUrl: 'https://www.dolarapp.com',
            affiliateCta: 'Abrir DolarApp',
            sponsored: true,
          }),
          makeRow({
            id: 'prex-pix',
            slug: 'prex',
            providerName: 'Prex (PIX Brasil)',
            methodLabel: 'QR PIX directo desde Prex Argentina',
            methodGroup: 'pix',
            availabilityNote: 'Cotización estimada MEP+spread · Sin percepción',
            quoteSource: 'estimated',
            usdEquivalent,
            effectiveArsPerUsd: wPrex.rate,
            breakdown: ['Pagás en reales vía PIX desde tu saldo en pesos o dólares en Prex.'],
            affiliateUrl: 'https://www.prexcard.com.ar',
            affiliateCta: 'Abrir Prex',
          }),
          makeRow({
            id: 'brubank-pix',
            slug: 'brubank',
            providerName: 'Brubank (PIX / Débito USD)',
            methodLabel: 'Débito desde caja USD o PIX en la app',
            methodGroup: 'pix',
            availabilityNote: 'Banco regulado · Comprando MEP en la app',
            quoteSource: 'estimated',
            usdEquivalent,
            effectiveArsPerUsd: wBrubank.rate,
            breakdown: ['Usás dólares MEP en tu caja de ahorro Brubank para pagar en Brasil sin percepción del 30%.'],
            affiliateUrl: 'https://www.brubank.com',
            affiliateCta: 'Ver Brubank',
          }),
          makeRow({
            id: 'satoshitango-pix',
            slug: 'satoshitango',
            providerName: 'SatoshiTango (PIX)',
            methodLabel: 'QR PIX desde ARS o USDT',
            methodGroup: 'pix',
            availabilityNote: 'Instantáneo 24/7 en Brasil',
            quoteSource: wSatoshiTango.source,
            usdEquivalent,
            effectiveArsPerUsd: wSatoshiTango.rate,
            breakdown: ['Conversión directa de pesos o USDT a reales vía PIX.'],
            affiliateUrl: 'https://www.satoshitango.com',
            affiliateCta: 'Abrir SatoshiTango',
          }),
          makeRow({
            id: 'ripio-pix',
            slug: 'ripio',
            providerName: 'Ripio (PIX)',
            methodLabel: 'QR PIX desde pesos o cripto',
            methodGroup: 'pix',
            availabilityNote: 'Operación local en Argentina y Brasil',
            quoteSource: wRipio.source,
            usdEquivalent,
            effectiveArsPerUsd: wRipio.rate,
            breakdown: ['Pagás en comercios brasileños escaneando QR PIX desde Ripio.'],
            affiliateUrl: 'https://www.ripio.com',
            affiliateCta: 'Abrir Ripio',
          }),
          makeRow({
            id: 'mercadopago-pix',
            slug: 'mercadopago',
            providerName: 'Mercado Pago (PIX Brasil)',
            methodLabel: 'Escaneo QR PIX desde saldo en ARS',
            methodGroup: 'pix',
            availabilityNote: 'Cotización estimada · Muy simple, spread mayor',
            quoteSource: 'estimated',
            usdEquivalent,
            effectiveArsPerUsd: wMercadoPago.rate,
            breakdown: [
              'Pagás cualquier PIX en Brasil directo con tus pesos de Mercado Pago sin abrir otras apps.',
              'Cotización orientativa estimada; verificá el total en la pantalla antes de confirmar.',
            ],
            affiliateUrl: 'https://www.mercadopago.com.ar',
            affiliateCta: 'Ver Mercado Pago',
          }),
        ]
      : [];

  const nonBrazilWallets: Array<Omit<TravelComparisonRow, 'diffVsBestArs' | 'savingsVsTarjetaArs'>> =
    dest.code !== 'BR'
      ? [
          makeRow({
            id: 'dolarapp-travel',
            slug: 'dolarapp',
            providerName: 'DolarApp Mastercard Internacional',
            methodLabel: 'Débito directo en USDc (Apple Pay / Google Pay)',
            methodGroup: 'card_usd',
            availabilityNote: 'Sin percepción · Tipo de cambio Mastercard',
            quoteSource: wDolarApp.source,
            usdEquivalent,
            effectiveArsPerUsd: wDolarApp.rate,
            breakdown: [
              'Cargás ARS y convertís a USDc antes o durante el viaje.',
              'Pagás contactless en cualquier posnet internacional sin sorpresas al cierre.',
            ],
            affiliateUrl: 'https://www.dolarapp.com',
            affiliateCta: 'Abrir DolarApp',
            sponsored: true,
          }),
          makeRow({
            id: 'astropay-travel',
            slug: 'astropay',
            providerName: 'AstroPay Global Card',
            methodLabel: 'Tarjeta internacional prepaga',
            methodGroup: 'card_usd',
            availabilityNote: 'Compatible con wallets móviles · Sin percepción',
            quoteSource: wAstroPay.source,
            usdEquivalent,
            effectiveArsPerUsd: wAstroPay.rate,
            breakdown: ['Debita directo de tu saldo en dólares o moneda local de la billetera.'],
            affiliateUrl: 'https://www.astropay.com',
            affiliateCta: 'Abrir AstroPay',
          }),
          makeRow({
            id: 'brubank-usd-travel',
            slug: 'brubank',
            providerName: 'Brubank (Visa Débito en USD)',
            methodLabel: 'Debita directo de tu caja de ahorro en USD',
            methodGroup: 'card_usd',
            availabilityNote: 'Comprando Dólar MEP en la app · Sin percepción',
            quoteSource: 'estimated',
            usdEquivalent,
            effectiveArsPerUsd: wBrubank.rate,
            breakdown: ['Activás débito internacional en USD en Brubank y pagás sin recargo de Dólar Tarjeta.'],
            affiliateUrl: 'https://www.brubank.com',
            affiliateCta: 'Ver Brubank',
          }),
          makeRow({
            id: 'prex-travel',
            slug: 'prex',
            providerName: 'Prex Internacional (Mastercard USD)',
            methodLabel: 'Tarjeta prepaga con saldo en dólares',
            methodGroup: 'card_usd',
            availabilityNote: dest.code === 'UY' ? 'Incluye puente directo con Prex Uruguay' : 'Sin percepción usando saldo USD',
            quoteSource: 'estimated',
            usdEquivalent,
            effectiveArsPerUsd: wPrex.rate,
            breakdown: ['Cargás dólares en tu cuenta Prex y pagás en moneda local con conversión Mastercard.'],
            affiliateUrl: 'https://www.prexcard.com.ar',
            affiliateCta: 'Abrir Prex',
          }),
          makeRow({
            id: 'wallbit-travel',
            slug: 'wallbit',
            providerName: 'Wallbit (Tarjeta Virtual USD)',
            methodLabel: 'Cuenta USD en EE. UU. · Apple Pay / Google Pay',
            methodGroup: 'card_usd',
            availabilityNote: 'Ideal si ya tenés saldo en USD',
            quoteSource: wWallbit.source,
            usdEquivalent,
            effectiveArsPerUsd: wWallbit.rate,
            breakdown: ['Pagás consumos en el exterior debitando directo de tu saldo en dólares en Wallbit.'],
            affiliateUrl: 'https://www.wallbit.io',
            affiliateCta: 'Abrir Wallbit',
          }),
          makeRow({
            id: 'takenos-travel',
            slug: 'takenos',
            providerName: 'Takenos (Takecard USD)',
            methodLabel: 'Tarjeta virtual internacional en USD',
            methodGroup: 'card_usd',
            availabilityNote: 'Sin percepción 30% · Fondeo ARS o USD',
            quoteSource: wTakenos.source,
            usdEquivalent,
            effectiveArsPerUsd: wTakenos.rate,
            breakdown: ['Usás la tarjeta internacional de Takenos para gastos físicos o digitales en el exterior.'],
            affiliateUrl: 'https://www.takenos.com',
            affiliateCta: 'Abrir Takenos',
          }),
          makeRow({
            id: 'belo-travel',
            slug: 'belo',
            providerName: 'Belo (Mastercard saldo USDc)',
            methodLabel: 'Tarjeta prepaga vinculada a stablecoins',
            methodGroup: 'card_usd',
            availabilityNote: 'Conversión instantánea desde USDC/USDT',
            quoteSource: wBelo.source,
            usdEquivalent,
            effectiveArsPerUsd: wBelo.rate,
            breakdown: ['Pagás con tu saldo en stablecoins en comercios internacionales.'],
            affiliateUrl: 'https://www.belo.app',
            affiliateCta: 'Abrir Belo',
          }),
        ]
      : [];

  const rows: Array<Omit<TravelComparisonRow, 'diffVsBestArs' | 'savingsVsTarjetaArs'>> = [
    makeRow({
      id: 'tarjeta-mep-stopdebit',
      slug: 'dolar-mep',
      providerName: 'Tarjeta de Crédito + Stop Debit (Dólar MEP)',
      methodLabel: 'Pagando el resumen con USD propios',
      methodGroup: 'card_mep',
      availabilityNote: `Aceptada en todo el destino · Sin percepción ${snapshot.rules.percepcionGananciasPct}%`,
      quoteSource: 'live',
      usdEquivalent,
      effectiveArsPerUsd: round2(mepSell * 1.008),
      breakdown: [
        `Consumo en moneda local (${dest.currencySymbol} ${localAmount.toLocaleString('es-AR')}) convertido por Visa/Mastercard (~${usdEquivalent} USD).`,
        `Cancelás el saldo USD antes del vencimiento con dólares comprados a MEP ($${round2(mepSell)}).`,
      ],
      affiliateUrl: 'https://www.bcra.gob.ar',
      affiliateCta: 'Guía Stop Debit',
    }),
    ...brazilPixRows,
    ...nonBrazilWallets,
    ...(dest.code === 'BR'
      ? [
          makeRow({
            id: 'wallbit-travel-br',
            slug: 'wallbit',
            providerName: 'Wallbit (Tarjeta Virtual USD)',
            methodLabel: 'Apple Pay / Google Pay en USD',
            methodGroup: 'card_usd',
            availabilityNote: 'Ideal si ya cobrás saldo en USD',
            quoteSource: wWallbit.source,
            usdEquivalent,
            effectiveArsPerUsd: wWallbit.rate,
            breakdown: ['Pagás contactless en posnets de Brasil debitando directo de tu saldo en USD.'],
            affiliateUrl: 'https://www.wallbit.io',
            affiliateCta: 'Abrir Wallbit',
          }),
        ]
      : []),
    makeRow({
      id: 'efectivo-blue',
      slug: 'efectivo',
      providerName: 'Efectivo (USD billete cambiado en destino)',
      methodLabel: 'Cambio físico en casas de cambio locales',
      methodGroup: 'cash',
      availabilityNote: 'Incluye spread estimado de casa de cambio (~3.5%)',
      quoteSource: 'live',
      usdEquivalent,
      effectiveArsPerUsd: round2(blueSell * 1.035),
      breakdown: [
        `Referencia USD billete ($${round2(blueSell)}) más spread promedio de cambio físico en destino (3.5%).`,
        'Útil solo como respaldo para gastos menores donde no aceptan tarjeta/PIX.',
      ],
      affiliateUrl: 'https://dolarapi.com',
      affiliateCta: 'Ver cotización billete',
    }),
    makeRow({
      id: 'tarjeta-pesos-travel',
      slug: 'dolar-tarjeta',
      providerName: 'Tarjeta de Crédito pagada en Pesos',
      methodLabel: `Dólar Oficial + ${snapshot.rules.percepcionGananciasPct}% Percepción Ganancias`,
      methodGroup: 'card_ars',
      availabilityNote: 'La opción más costosa si no pagás con dólares propios',
      quoteSource: 'live',
      usdEquivalent,
      effectiveArsPerUsd: round2(tarjetaRate),
      breakdown: [
        `Dólar Oficial ($${round2(snapshot.quotes.oficial.sell)}) + ${snapshot.rules.percepcionGananciasPct}% percepción de Ganancias.`,
      ],
      affiliateUrl: 'https://www.afip.gob.ar',
      affiliateCta: 'Ver percepción',
    }),
  ];

  const patched = rows
    .filter((r) => {
      const ov = providerOverrides?.[r.slug];
      return ov ? ov.isActive : true;
    })
    .map((r) => {
      const ov = providerOverrides?.[r.slug];
      if (!ov) return r;
      return {
        ...r,
        affiliateUrl: ov.affiliateUrl,
        affiliateCta: ov.affiliateCta,
        sponsored: ov.sponsored,
      };
    });

  patched.sort((a, b) => a.totalArs - b.totalArs);
  const bestTotal = patched[0]?.totalArs ?? 0;

  return patched.map((r) => ({
    ...r,
    diffVsBestArs: round2(r.totalArs - bestTotal),
    savingsVsTarjetaArs: round2(Math.max(0, tarjetaTotal - r.totalArs)),
  }));
}

export interface YieldCalcParams {
  capitalUsd: number;
  days: number;
  instrumentFilter: 'all' | YieldComparisonRow['instrumentType'];
}

export function calculateYieldComparison(
  params: YieldCalcParams,
  yieldOverrides?: Record<string, PersistedYieldConfig>
): YieldComparisonRow[] {
  const capital = Math.max(10, Number.isFinite(params.capitalUsd) ? params.capitalUsd : 5000);
  const days = Math.max(1, Math.min(3650, params.days || 365));

  // Merge base catalog with Firestore overrides and any newly added custom instruments
  const mergedMap = new Map<string, YieldProduct>();
  for (const base of YIELD_PRODUCTS) {
    const ov = yieldOverrides?.[base.id];
    if (ov) {
      if (!ov.isActive) continue;
      mergedMap.set(base.id, {
        ...base,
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
      });
    } else {
      mergedMap.set(base.id, base);
    }
  }

  if (yieldOverrides) {
    for (const ov of Object.values(yieldOverrides)) {
      if (!ov.isActive || mergedMap.has(ov.yieldId)) continue;
      mergedMap.set(ov.yieldId, {
        id: ov.yieldId,
        slug: ov.yieldId,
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
      });
    }
  }

  const allProducts = Array.from(mergedMap.values());
  const filtered =
    params.instrumentFilter === 'all'
      ? allProducts
      : allProducts.filter((p) => p.instrumentType === params.instrumentFilter);

  const rows: YieldComparisonRow[] = filtered.map((p) => {
    const dailyRate = p.tnaPct / 100 / 365;
    const teaPct = round2((Math.pow(1 + dailyRate, 365) - 1) * 100);
    const projectedFinalUsd = round2(capital * Math.pow(1 + dailyRate, days));
    const projectedGainUsd = round2(projectedFinalUsd - capital);
    const monthlyAvgUsd = round2((projectedGainUsd / days) * 30);

    return {
      ...p,
      teaPct,
      projectedGainUsd,
      projectedFinalUsd,
      monthlyAvgUsd,
    };
  });

  rows.sort((a, b) => b.teaPct - a.teaPct);
  return rows;
}
