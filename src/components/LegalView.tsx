interface LegalViewProps {
  mode: 'privacidad' | 'terminos';
  onNavigate: (path: string) => void;
}

export function LegalView({ mode, onNavigate }: LegalViewProps) {
  const isPrivacy = mode === 'privacidad';

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Información legal · ComparaClaro</span>
          <span aria-hidden="true">·</span>
          <span>Última actualización: 2026</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          {isPrivacy ? 'Política de Privacidad y Cookies' : 'Términos de Uso y Aviso Financiero'}
        </h1>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 text-xs dark:border-slate-800">
        <button
          type="button"
          onClick={() => onNavigate('/privacidad')}
          className={`rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            isPrivacy
              ? 'bg-slate-900 text-white dark:bg-emerald-600'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Política de Privacidad
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/terminos')}
          className={`rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            !isPrivacy
              ? 'bg-slate-900 text-white dark:bg-emerald-600'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Términos y Aviso Financiero
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/metodologia')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
        >
          Metodología
        </button>
      </div>

      {isPrivacy ? (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              1. Datos que recopilamos
            </h2>
            <p>
              ComparaClaro es una herramienta informativa de acceso libre. No solicitamos contraseñas bancarias, datos de tarjetas de crédito, documentos de identidad ni claves privadas de billeteras digitales.
            </p>
            <p>
              Solo guardamos localmente en tu navegador preferencias de interfaz (como el modo claro u oscuro y el caché offline de la PWA) mediante <code className="font-mono text-xs">localStorage</code> y Service Worker para mejorar la velocidad de carga.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              2. Publicidad de terceros (Google AdSense) y cookies
            </h2>
            <p>
              Cuando la publicidad display está activa, proveedores externos —incluido Google— pueden utilizar cookies para publicar anuncios basados en visitas anteriores de los usuarios a este u otros sitios web.
            </p>
            <p>
              El uso de cookies publicitarias por parte de Google permite mostrar anuncios más relevantes. Podés inhabilitar la publicidad personalizada en cualquier momento desde{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Configuración de anuncios de Google
              </a>{' '}
              o gestionar preferencias de terceros en{' '}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                aboutads.info
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              3. Analítica y enlaces de afiliados
            </h2>
            <p>
              Podemos utilizar Google Analytics 4 con anonimización de IP y contadores agregados de clics salientes (sin almacenar nombres, correos ni datos personales) para entender qué comparadores son más útiles y medir el rendimiento de los enlaces a billeteras o plataformas asociadas.
            </p>
            <p>
              Al hacer clic en un enlace externo, pasarás al sitio del proveedor correspondiente, que opera bajo su propia política de privacidad y términos de servicio.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              4. Derechos del usuario y actualizaciones
            </h2>
            <p>
              Podés borrar las cookies y el almacenamiento local en cualquier momento desde la configuración de tu navegador. Podemos actualizar esta política cuando incorporemos nuevos países o socios tecnológicos; la fecha de revisión vigente figura al inicio de esta página.
            </p>
          </section>
        </div>
      ) : (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              1. Naturaleza informativa (no constituye asesoramiento financiero ni impositivo)
            </h2>
            <p>
              Toda la información, simulaciones, tasas TNA/TEA y comparativas publicadas en ComparaClaro tienen fines estrictamente informativos y educativos. No constituyen recomendación de inversión, oferta pública de valores, asesoramiento financiero personalizado ni consejo contable o tributario.
            </p>
            <p>
              Antes de operar o transferir fondos, verificá siempre la cotización final, las comisiones vigentes y tu situación fiscal particular directamente con tu banco, billetera, broker ALyC o contador matriculado.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              2. Exactitud y volatilidad de las cotizaciones
            </h2>
            <p>
              Las cotizaciones de dólar, criptomonedas y spreads provienen de fuentes públicas de terceros y se actualizan periódicamente en caché. Dada la volatilidad de los mercados cambiarios y cripto, pueden existir diferencias entre el valor estimado en pantalla y el precio ejecutado al momento exacto de tu operación.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              3. Divulgación de afiliados y espacios patrocinados
            </h2>
            <p>
              ComparaClaro puede recibir una comisión por referido cuando abrís una cuenta o contratás un servicio a través de los enlaces salientes publicados en el sitio. Asimismo, podemos mostrar anuncios display o espacios patrocinados claramente identificados. Estas relaciones comerciales no alteran el orden matemático de las tablas comparativas.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              4. Limitación de responsabilidad y marcas registradas
            </h2>
            <p>
              ComparaClaro no custodia fondos, no procesa pagos ni intermedia operaciones financieras. Todas las marcas, nombres comerciales y servicios mencionados (como Netflix, Spotify, ChatGPT, Wise, Payoneer, Deel, DolarApp, Belo, Lemon, entre otros) pertenecen a sus respectivos titulares y se mencionan únicamente con fines descriptivos y comparativos.
            </p>
          </section>
        </div>
      )}
    </article>
  );
}
