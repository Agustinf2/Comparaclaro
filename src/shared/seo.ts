import { PROVIDER_PROFILES, SUBSCRIPTION_SERVICES, TRAVEL_DESTINATIONS } from './catalog.ts';
import type { MarketSnapshot } from './types.ts';

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  h1: string;
  subtitle: string;
  faqs: Array<{ q: string; a: string }>;
  jsonLd: Record<string, unknown>;
}

export function resolveSeoMetadata(pathname: string, snapshot?: MarketSnapshot): SeoMetadata {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const mep = snapshot ? `$${Math.round(snapshot.quotes.mep.sell).toLocaleString('es-AR')}` : '';
  const cripto = snapshot ? `$${Math.round(snapshot.quotes.cripto.sell).toLocaleString('es-AR')}` : '';

  // Programmatic route: /suscripciones/:slug
  if (cleanPath.startsWith('/suscripciones/')) {
    const slug = cleanPath.replace('/suscripciones/', '');
    const service = SUBSCRIPTION_SERVICES.find((s) => s.slug === slug);
    if (service) {
      const title = `Cuánto sale ${service.name} en pesos hoy (Argentina) — ComparaClaro`;
      const description = `Calculá el precio real de ${service.name} (US$ ${service.defaultUsd}) en Argentina hoy comparando Dólar Tarjeta, MEP, AstroPay, DolarApp y Belo.`;
      return {
        title,
        description,
        canonicalPath: `/suscripciones/${service.slug}`,
        h1: `Cuánto sale ${service.name} en pesos argentinos hoy`,
        subtitle: `Compará en tiempo real la forma más barata de pagar US$ ${service.defaultUsd} en ${service.name}, incluyendo IVA, percepciones y billeteras en USD.`,
        faqs: service.faqs,
        jsonLd: buildFaqAndAppJsonLd(title, description, service.faqs),
      };
    }
  }

  // Programmatic route: /cobrar-exterior/:slug
  if (cleanPath.startsWith('/cobrar-exterior/')) {
    const slug = cleanPath.replace('/cobrar-exterior/', '');
    const provider = PROVIDER_PROFILES.find((p) => p.slug === slug);
    if (provider) {
      const title = `Cómo cobrar del exterior con ${provider.name} hoy en Argentina — ComparaClaro`;
      const description = `Simulá cuánto queda limpio en mano cobrando del exterior con ${provider.name} hoy vs. Wise, Wallbit, DolarApp, Takenos, Belo y Banco Local.`;
      return {
        title,
        description,
        canonicalPath: `/cobrar-exterior/${provider.slug}`,
        h1: `Cobrar del exterior con ${provider.name}: cuánto te queda en mano hoy`,
        subtitle: `${provider.shortDesc} Compará comisiones, tipo de cambio efectivo y pesos limpios contra todas las alternativas del mercado.`,
        faqs: provider.faqs,
        jsonLd: buildFaqAndAppJsonLd(title, description, provider.faqs),
      };
    }
  }

  // Programmatic route: /cotizacion-:slug (e.g. /cotizacion-belo)
  if (cleanPath.startsWith('/cotizacion-')) {
    const slug = cleanPath.replace('/cotizacion-', '');
    const provider = PROVIDER_PROFILES.find((p) => p.slug === slug);
    if (provider) {
      const wallet = snapshot?.wallets[provider.id];
      const rateStr = wallet ? ` Compra $${Math.round(wallet.buyUsdt)} / Venta $${Math.round(wallet.sellUsdt)}.` : '';
      const title = `Cotización ${provider.name} hoy en Argentina (USD/USDT a ARS) — ComparaClaro`;
      const description = `Consultá la cotización en vivo de ${provider.name} hoy.${rateStr} Comisiones, spread real y comparativa directa con otras billeteras.`;
      return {
        title,
        description,
        canonicalPath: `/cotizacion-${provider.slug}`,
        h1: `Cotización ${provider.name} hoy en Argentina`,
        subtitle: `Tipo de cambio actualizado cada 12 minutos para comprar dólares/stablecoins o retirar pesos desde ${provider.name}.`,
        faqs: provider.faqs,
        jsonLd: buildFaqAndAppJsonLd(title, description, provider.faqs),
      };
    }
  }

  // Programmatic route: /pagar-exterior/:slug
  if (cleanPath.startsWith('/pagar-exterior/')) {
    const slug = cleanPath.replace('/pagar-exterior/', '');
    const dest = TRAVEL_DESTINATIONS.find((d) => d.slug === slug);
    if (dest) {
      const title = `Cómo pagar en ${dest.name} desde Argentina hoy (Mejor cambio) — ComparaClaro`;
      const description = `Compará hoy si conviene pagar en ${dest.name} (${dest.currencyCode}) con tarjeta + Dólar MEP, billeteras PIX/cripto, DolarApp o efectivo.`;
      const faqs = [
        {
          q: `¿Cuál es la forma más barata de pagar en ${dest.name} desde Argentina?`,
          a: dest.popularMethodTip,
        },
        {
          q: '¿Conviene pagar el resumen de la tarjeta con dólares propios?',
          a: 'Sí. Si activás Stop Debit y pagás el saldo en dólares del resumen con dólares propios (MEP) antes del vencimiento, evitás el 30% de percepción de Ganancias.',
        },
      ];
      return {
        title,
        description,
        canonicalPath: `/pagar-exterior/${dest.slug}`,
        h1: `Cómo pagar más barato en ${dest.name} hoy`,
        subtitle: dest.popularMethodTip,
        faqs,
        jsonLd: buildFaqAndAppJsonLd(title, description, faqs),
      };
    }
  }

  // Section routes
  if (cleanPath === '/cobrar-exterior') {
    const title = 'Cómo cobrar del exterior en Argentina hoy (Freelancers) — ComparaClaro';
    const description = `Compará en vivo Wise, Payoneer, Deel, Wallbit, Takenos, DolarApp, Belo, Lemon y Banco Local. Descubrí cuánto te queda limpio en mano hoy${cripto ? ` (Cripto ${cripto})` : ''}.`;
    return {
      title,
      description,
      canonicalPath: '/cobrar-exterior',
      h1: 'Cómo cobrar del exterior hoy en Argentina',
      subtitle: 'Comparador en vivo para freelancers y exportadores de servicios: comisiones reales, brecha y pesos limpios en mano.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/pagar-exterior') {
    const title = 'Cómo pagar en el exterior hoy: Brasil, Chile, EE. UU. y Europa — ComparaClaro';
    const description = 'Calculá hoy la forma más barata de pagar tus compras y viajes fuera de Argentina: PIX, Dólar MEP + Stop Debit, tarjetas USD y efectivo.';
    return {
      title,
      description,
      canonicalPath: '/pagar-exterior',
      h1: 'Cómo pagar en el exterior al mejor cambio hoy',
      subtitle: 'Compará tarjeta con dólar MEP, PIX en Brasil, billeteras cripto y efectivo para cada destino.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/rendimientos-usd') {
    const title = 'Mejores rendimientos en dólares y stablecoins hoy (TNA/TEA) — ComparaClaro';
    const description = 'Compará tasas en dólares y USDC/USDT en billeteras remuneradas, FCI en USD, brokers locales y cuentas en EE. UU. con liquidez y riesgo.';
    return {
      title,
      description,
      canonicalPath: '/rendimientos-usd',
      h1: 'Rendimientos en dólares y stablecoins hoy',
      subtitle: 'Compará TNA, TEA, ganancia proyectada y liquidez entre billeteras remuneradas, FCI en USD y cuentas en el exterior.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/arquitectura') {
    const title = 'Arquitectura técnica y plan MVP — ComparaClaro';
    const description = 'Stack tecnológico, esquema de base de datos, flujo Worker -> Caché -> API -> Frontend y roadmap de 4 semanas de ComparaClaro.';
    return {
      title,
      description,
      canonicalPath: '/arquitectura',
      h1: 'Arquitectura del Hub Financiero y Plan MVP',
      subtitle: 'Stack recomendado, estructura de datos multi-país, motor de reglas desacoplado y plan de ejecución en 4 semanas.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/metodologia') {
    const title = 'Metodología de cálculo y transparencia — ComparaClaro';
    const description = 'Cómo obtenemos cotizaciones en vivo, cómo calculamos impuestos y comisiones en Argentina y por qué los patrocinados no alteran el ranking.';
    return {
      title,
      description,
      canonicalPath: '/metodologia',
      h1: 'Cómo calculamos cada comparación',
      subtitle: 'Fuentes de datos públicas, fórmulas impositivas abiertas y separación estricta entre ranking objetivo y enlaces patrocinados.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/privacidad') {
    const title = 'Política de Privacidad y Cookies — ComparaClaro';
    const description = 'Información sobre privacidad, cookies, Google Analytics, Google AdSense y enlaces de afiliados en ComparaClaro.';
    return {
      title,
      description,
      canonicalPath: '/privacidad',
      h1: 'Política de privacidad y cookies',
      subtitle: 'Transparencia sobre los datos de navegación, cookies publicitarias y enlaces externos en ComparaClaro.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/terminos') {
    const title = 'Términos de Uso y Aviso Financiero — ComparaClaro';
    const description = 'Condiciones de uso y descargo de responsabilidad financiera sobre cotizaciones, impuestos y tasas de referencia en ComparaClaro.';
    return {
      title,
      description,
      canonicalPath: '/terminos',
      h1: 'Términos de uso y aviso financiero',
      subtitle: 'Alcance informativo de las calculadoras y responsabilidad sobre decisiones financieras personales.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  if (cleanPath === '/admin') {
    const title = 'Panel de Administración — ComparaClaro';
    const description = 'Gestión en tiempo real de historial diario de cotizaciones, comisiones, tasas TNA, enlaces de afiliados, patrocinados y reglas fiscales.';
    return {
      title,
      description,
      canonicalPath: '/admin',
      h1: 'Panel de administración y base de datos',
      subtitle: 'Editá comisiones, tasas en USD, reglas fiscales, enlaces de afiliados y registrá el historial diario en Firestore sin tocar código.',
      faqs: [],
      jsonLd: buildFaqAndAppJsonLd(title, description, []),
    };
  }

  // Default Home / Suscripciones
  const title = 'ComparaClaro — Comparador Financiero en Tiempo Real (Argentina)';
  const description = `Compará en vivo el precio real de suscripciones en USD (ChatGPT, Netflix, Steam), cómo cobrar del exterior${mep ? ` (MEP ${mep})` : ''}, viajes y tasas en dólares.`;
  return {
    title,
    description,
    canonicalPath: '/',
    h1: 'Resolvé tus números en dólares en segundos',
    subtitle: 'Tablas ordenadas de mejor a peor precio real hoy: suscripciones en USD, cobros del exterior, viajes y rendimientos.',
    faqs: [],
    jsonLd: buildFaqAndAppJsonLd(title, description, []),
  };
}

function buildFaqAndAppJsonLd(
  name: string,
  description: string,
  faqs: Array<{ q: string; a: string }>
): Record<string, unknown> {
  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'WebApplication',
      name: 'ComparaClaro',
      headline: name,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'All',
      inLanguage: 'es-AR',
      description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'ARS',
      },
    },
  ];

  if (faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
