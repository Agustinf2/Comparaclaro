import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './src/server/routes.ts';
import { marketWorker } from './src/server/worker.ts';
import { PROVIDER_PROFILES, SUBSCRIPTION_SERVICES, TRAVEL_DESTINATIONS } from './src/shared/catalog.ts';
import { resolveSeoMetadata } from './src/shared/seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const CANONICAL_DOMAIN = 'https://comparaclaro.com.ar';

function resolvePublicBaseUrl(reqHost?: string): string {
  const explicit = (process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  const hostOnly = (reqHost || '').split(':')[0].toLowerCase();
  if (hostOnly === 'comparaclaro.com.ar' || hostOnly === 'www.comparaclaro.com.ar') {
    return CANONICAL_DOMAIN;
  }
  if (isProduction) return CANONICAL_DOMAIN;
  return (process.env.APP_URL || CANONICAL_DOMAIN).replace(/\/+$/, '');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectProgrammaticSeo(html: string, pathname: string, reqHost?: string): string {
  const snapshot = marketWorker.getSnapshot();
  const seo = resolveSeoMetadata(pathname, snapshot);
  const baseUrl = resolvePublicBaseUrl(reqHost);
  const canonicalUrl = baseUrl ? `${baseUrl}${seo.canonicalPath}` : '';

  const safeTitle = escapeHtmlAttr(seo.title);
  const safeDesc = escapeHtmlAttr(seo.description);
  const safeJsonLd = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');

  const isPrivateAdmin = pathname.startsWith('/admin');
  const seoBlock = [
    '<!--SSR_SEO_START-->',
    `    <title>${safeTitle}</title>`,
    `    <meta name="description" content="${safeDesc}" />`,
    isPrivateAdmin ? '    <meta name="robots" content="noindex, nofollow" />' : '',
    canonicalUrl && !isPrivateAdmin ? `    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />` : '',
    '    <meta property="og:type" content="website" />',
    '    <meta property="og:site_name" content="ComparaClaro" />',
    `    <meta property="og:title" content="${safeTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    canonicalUrl && !isPrivateAdmin ? `    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />` : '',
    '    <meta name="twitter:card" content="summary_large_image" />',
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <script id="ssr-jsonld" type="application/ld+json">${safeJsonLd}</script>`,
    '    <!--SSR_SEO_END-->',
  ]
    .filter(Boolean)
    .join('\n');

  return html.replace(/<!--SSR_SEO_START-->[\s\S]*?<!--SSR_SEO_END-->/, seoBlock);
}

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Start background polling worker (fetches live rates every 12 minutes into cache)
  marketWorker.start();

  // Internal API routes (always read from server cache, never block on slow upstream APIs)
  app.use('/api', createApiRouter());

  // Robots.txt blocking /admin and /api while exposing sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req.get('host'));
    const body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(body);
  });

  // Dynamic ads.txt for Google AdSense publisher verification
  app.get('/ads.txt', (_req, res) => {
    const rawPub = (process.env.ADSENSE_PUBLISHER_ID || 'pub-2365219398513324').trim().replace(/^ca-/, '');
    const validPub = /^pub-[0-9]{16}$/.test(rawPub) ? rawPub : '';
    const body = validPub
      ? `google.com, ${validPub}, DIRECT, f08c47fec0942fa0\n`
      : '# Configura ADSENSE_PUBLISHER_ID (ej: pub-1234567890123456) en Secrets para activar ads.txt\n';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(body);
  });

  // Clean XML sitemap for all programmatic SEO routes
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req.get('host'));
    const urls = [
      '/',
      '/cobrar-exterior',
      '/pagar-exterior',
      '/rendimientos-usd',
      '/metodologia',
      '/privacidad',
      '/terminos',
      ...SUBSCRIPTION_SERVICES.map((s) => `/suscripciones/${s.slug}`),
      ...PROVIDER_PROFILES.filter((p) => p.supportsFreelance).map((p) => `/cobrar-exterior/${p.slug}`),
      '/cotizacion-belo',
      '/cotizacion-lemon',
      '/cotizacion-dolarapp',
      '/cotizacion-astropay',
      '/cotizacion-cocos',
      '/cotizacion-fiwind',
      '/cotizacion-prex',
      '/cotizacion-mercadopago',
      '/cotizacion-brubank',
      '/cotizacion-ripio',
      '/cotizacion-satoshitango',
      ...TRAVEL_DESTINATIONS.map((d) => `/pagar-exterior/${d.slug}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${escapeHtmlAttr(baseUrl + u)}</loc><changefreq>hourly</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const withSeo = injectProgrammaticSeo(transformed, req.path, req.get('host'));
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withSeo);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));

    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api')) {
        next();
        return;
      }
      const indexPath = path.resolve(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) {
        res.status(404).send('Build not found');
        return;
      }
      const rawHtml = fs.readFileSync(indexPath, 'utf-8');
      const withSeo = injectProgrammaticSeo(rawHtml, req.path, req.get('host'));
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withSeo);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ComparaClaro server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
