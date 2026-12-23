export type CountryCode = 'AR' | 'UY' | 'CL' | 'BR';

export type ProvinceId = 'caba' | 'pba' | 'cordoba' | 'santa_fe' | 'mendoza' | 'sin_iibb';

export interface QuotePoint {
  code: string;
  label: string;
  buy: number;
  sell: number;
  change24hPct: number;
  updatedAt: string;
}

export interface WalletQuote {
  id: string;
  name: string;
  buyUsdt: number; // Price to buy 1 USDT with ARS
  sellUsdt: number; // Price received in ARS when selling 1 USDT
  source: 'criptoya' | 'derived';
}

export interface HistoricalDay {
  date: string; // YYYY-MM-DD
  oficial: number;
  mep: number;
  cripto: number;
  tarjeta: number;
}

export interface CountryTaxRules {
  country: CountryCode;
  currency: string;
  currencySymbol: string;
  ivaDigitalPct: number; // e.g., 21
  percepcionGananciasPct: number; // e.g., 30 (Dolar Tarjeta)
  iibbByProvince: Record<ProvinceId, { label: string; ratePct: number }>;
  comexAnnualLimitUsd: number;
}

export interface MarketSnapshot {
  country: CountryCode;
  updatedAt: string;
  nextRefreshAt: string;
  refreshIntervalMinutes: number;
  sourceStatus: 'live' | 'partial' | 'fallback';
  quotes: {
    oficial: QuotePoint;
    mep: QuotePoint;
    ccl: QuotePoint;
    blue: QuotePoint;
    cripto: QuotePoint;
    tarjeta: QuotePoint;
  };
  wallets: Record<string, WalletQuote>;
  fxCrossRates: {
    USD_BRL: number;
    USD_CLP: number;
    USD_EUR: number;
    USD_UYU: number;
  };
  history30d: HistoricalDay[];
  rules: CountryTaxRules;
}

export interface SubscriptionPlanOption {
  label: string;
  usd: number;
}

export interface SubscriptionService {
  slug: string;
  name: string;
  category: 'IA y Productividad' | 'Streaming' | 'Gaming' | 'Cloud y Dev';
  defaultUsd: number;
  popular?: boolean;
  plans?: SubscriptionPlanOption[];
  billingCycle: 'mensual' | 'compra única' | 'uso estimado';
  isDigitalServiceIva: boolean;
  shortDesc: string;
  tip: string;
  faqs: Array<{ q: string; a: string }>;
}

export interface ProviderProfile {
  slug: string;
  id: string;
  name: string;
  category: 'Billetera cripto' | 'Cuenta USD' | 'Plataforma freelance' | 'Banco local' | 'Tarjeta bancaria';
  settlementTime: string;
  supportsSubscriptions: boolean;
  supportsFreelance: boolean;
  supportsTravel: boolean;
  affiliateUrl: string;
  affiliateCta: string;
  sponsored?: boolean;
  sponsoredNote?: string;
  shortDesc: string;
  pros: string[];
  cons: string[];
  faqs: Array<{ q: string; a: string }>;
}

export interface SubscriptionComparisonRow {
  id: string;
  slug: string;
  providerName: string;
  methodType: string;
  settlementNote: string;
  effectiveRate: number;
  baseArs: number;
  taxesArs: number;
  feesArs: number;
  totalArs: number;
  diffVsBestPct: number;
  savingsVsTarjetaArs: number;
  breakdown: Array<{ label: string; amountArs: number; note?: string }>;
  affiliateUrl: string;
  affiliateCta: string;
  sponsored?: boolean;
  sponsoredNote?: string;
}

export interface FreelanceComparisonRow {
  id: string;
  slug: string;
  providerName: string;
  category: string;
  settlementTime: string;
  grossUsd: number;
  fixedFeeUsd: number;
  percentFeeUsd: number;
  netUsdBeforeFx: number;
  effectiveFxRate: number;
  netArsInHand: number;
  lossVsMidMarketPct: number;
  diffVsBestArs: number;
  routeSteps: string[];
  affiliateUrl: string;
  affiliateCta: string;
  sponsored?: boolean;
  sponsoredNote?: string;
}

export type TravelDestinationCode = 'BR' | 'CL' | 'US' | 'EU' | 'UY';

export interface TravelDestination {
  code: TravelDestinationCode;
  slug: string;
  name: string;
  currencyCode: string;
  currencySymbol: string;
  defaultLocalAmount: number;
  popularMethodTip: string;
  esimPartner: { name: string; offer: string; url: string };
  insurancePartner: { name: string; offer: string; url: string };
}

export type TravelMethodGroup = 'pix' | 'card_usd' | 'card_mep' | 'cash' | 'card_ars';

export interface TravelComparisonRow {
  id: string;
  slug: string;
  providerName: string;
  methodLabel: string;
  methodGroup: TravelMethodGroup;
  availabilityNote: string;
  quoteSource?: 'live' | 'estimated';
  usdEquivalent: number;
  effectiveArsPerUsd: number;
  arsPerLocalUnit: number;
  totalArs: number;
  diffVsBestArs: number;
  savingsVsTarjetaArs: number;
  breakdown: string[];
  affiliateUrl: string;
  affiliateCta: string;
  sponsored?: boolean;
}

export interface YieldProduct {
  id: string;
  slug: string;
  providerName: string;
  instrumentName: string;
  instrumentType: 'Billetera remunerada' | 'FCI en USD' | 'Broker ALyC' | 'Cuenta en EE. UU.';
  asset: 'USD' | 'USDC' | 'USDT';
  tnaPct: number;
  liquidity: 'Inmediata 24/7' | '24 hs hábiles (T+1)' | '48 hs hábiles';
  riskLevel: 'Bajo' | 'Bajo-Moderado' | 'Moderado';
  minUsd: number;
  custodyNote: string;
  affiliateUrl: string;
  affiliateCta: string;
  sponsored?: boolean;
}

export interface YieldComparisonRow extends YieldProduct {
  teaPct: number;
  projectedGainUsd: number;
  projectedFinalUsd: number;
  monthlyAvgUsd: number;
}

export interface PersistedRateHistoryEntry {
  date: string;
  oficial: number;
  mep: number;
  cripto: number;
  tarjeta: number;
  sourceNote: string;
  isPublic: boolean;
}

export interface PersistedProviderConfig {
  providerId: string;
  displayName: string;
  fixedFeeUsd: number;
  percentFeePct: number;
  settlementTime: string;
  affiliateUrl: string;
  affiliateCta: string;
  sponsored: boolean;
  sponsoredNote: string;
  isActive: boolean;
  isPublic: boolean;
}

export interface PersistedYieldConfig {
  yieldId: string;
  providerName: string;
  instrumentName: string;
  instrumentType: YieldProduct['instrumentType'];
  asset: YieldProduct['asset'];
  tnaPct: number;
  liquidity: YieldProduct['liquidity'];
  riskLevel: YieldProduct['riskLevel'];
  minUsd: number;
  custodyNote: string;
  affiliateUrl: string;
  affiliateCta: string;
  sponsored: boolean;
  isActive: boolean;
  isPublic: boolean;
}

export interface PersistedTaxConfig {
  country: CountryCode;
  ivaDigitalPct: number;
  percepcionGananciasPct: number;
  comexAnnualLimitUsd: number;
  iibbCabaPct: number;
  iibbPbaPct: number;
  iibbCordobaPct: number;
  isPublic: boolean;
}

export type AdMode = 'off' | 'adsense' | 'direct_sponsor';

export interface PersistedMonetizationConfig {
  configId: 'global';
  adMode: AdMode;
  adsenseClientId: string;
  adsenseSlotId: string;
  ga4MeasurementId: string;
  sponsorName: string;
  sponsorHeadline: string;
  sponsorDescription: string;
  sponsorCta: string;
  sponsorUrl: string;
  isPublic: boolean;
}

export interface ClickStatsSnapshot {
  totalClicks: number;
  byProvider: Record<string, number>;
  byVertical: Record<string, number>;
  recent: Array<{ providerId: string; vertical: string; at: string }>;
}

export interface AdminFirestoreOverrides {
  rateHistory: PersistedRateHistoryEntry[];
  providers: Record<string, PersistedProviderConfig>;
  yields: Record<string, PersistedYieldConfig>;
  taxAR: PersistedTaxConfig | null;
  monetization: PersistedMonetizationConfig | null;
}

