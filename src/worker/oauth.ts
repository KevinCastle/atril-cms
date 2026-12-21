/**
 * Conexión de asistentes (Claude, ChatGPT…) por OAuth: la pantalla donde la persona entra
 * con su cuenta del panel y da permiso, y la configuración del proveedor OAuth que protege /mcp.
 */
import {
  AuthorizationError,
  CimdFetchError,
  OAuthProvider,
  type AuthRequest,
  type OAuthHelpers,
} from '@cloudflare/workers-oauth-provider'
import { Hono, type Context } from 'hono'
import { csrf } from 'hono/csrf'
import config from 'atril-site-config'
import { verifyPassword } from '../shared/password.ts'
import { recordFailure, sessionUser, startSession, tooManyFailures } from './auth.ts'
import type { AppEnv, Env } from './types.ts'

/** Editar borradores (siempre) y publicar (solo si la persona lo permite). */
export const SCOPE_EDIT = 'editar'
export const SCOPE_PUBLISH = 'publicar'

/** Lo que el endpoint MCP recibe de cada token. */
export interface AgentProps {
  userId: string
  userName: string
  clientName: string
}

const helpers = (c: Context<AppEnv>) => c.env.OAUTH_PROVIDER as OAuthHelpers

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

const NO_FRAMES = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store',
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · ${esc(config.site.name)}</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>
  /* Los mismos colores del panel (src/admin/styles.css). */
  :root { color-scheme: light; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 24px 0; box-sizing: border-box; background: #0f3b2e; color: #14261f; display: grid; place-items: center; min-height: 100vh; }
  main { background: #fff; border-radius: 6px; padding: 28px; width: min(420px, calc(100vw - 32px)); box-sizing: border-box; }
  .mark { display: block; width: 52px; height: 52px; margin-bottom: 16px; }
  h1 { font-size: 1.4rem; line-height: 1.2; margin: 0 0 4px; }
  .site { color: #53655c; margin: 0 0 20px; font-size: 0.9rem; }
  p { line-height: 1.5; }
  :focus-visible { outline: 3px solid #1b5e46; outline-offset: 2px; }
  label { display: block; font-size: 0.9rem; margin: 14px 0 4px; }
  input[type=email], input[type=password] { width: 100%; box-sizing: border-box; padding: 10px; font: inherit; border: 1px solid #82958b; border-radius: 9px; }
  input[type=checkbox] { accent-color: #1b5e46; }
  .check { display: flex; gap: 10px; align-items: flex-start; margin: 16px 0; font-size: 0.95rem; }
  .check input { margin-top: 4px; }
  .check small { display: block; color: #53655c; }
  ul { padding-left: 20px; line-height: 1.6; }
  .buttons { display: flex; gap: 10px; margin-top: 20px; }
  button { flex: 1; padding: 11px; font: inherit; font-weight: 600; border-radius: 9px; border: 1px solid #1b5e46; background: #1b5e46; color: #fff; cursor: pointer; }
  button.secondary { background: #fff; color: #14261f; border-color: #82958b; }
  .error { background: #fbe6e3; color: #8a1f11; padding: 10px 12px; border-radius: 9px; font-size: 0.9rem; }
  .warn { background: #fff0c2; color: #6b4a00; padding: 10px 12px; border-radius: 9px; font-size: 0.9rem; }
  .muted { color: #53655c; font-size: 0.85rem; }
</style></head>
<body><main><img class="mark" src="/favicon.svg" alt="">${body}</main></body></html>`
}

function errorPage(c: Context<AppEnv>, message: string, status: 400 | 502 = 400) {
  return c.html(
    page(
      'No se pudo conectar',
      `<h1>No se pudo conectar</h1><p class="site">${esc(config.site.name)}</p>
       <p>${esc(message)}</p><p class="muted">Vuelve al asistente e inténtalo de nuevo.</p>`,
    ),
    status,
    NO_FRAMES,
  )
}

function loginPage(c: Context<AppEnv>, error = '', email = '') {
  const action = esc(new URL(c.req.url).pathname + new URL(c.req.url).search)
  return c.html(
    page(
      'Entrar',
      `<h1>Entra para conectar tu asistente</h1>
       <p class="site">${esc(config.site.name)}</p>
       ${error ? `<p class="error">${esc(error)}</p>` : ''}
       <form method="post" action="${action}">
         <input type="hidden" name="step" value="login">
         <label for="email">Correo</label>
         <input id="email" name="email" type="email" autocomplete="username" required value="${esc(email)}">
         <label for="password">Contraseña</label>
         <input id="password" name="password" type="password" autocomplete="current-password" required>
         <div class="buttons"><button type="submit">Entrar</button></div>
       </form>`,
    ),
    error ? 401 : 200,
    NO_FRAMES,
  )
}

// ---------------------------------------------------------------------------
// /authorize
// ---------------------------------------------------------------------------

/** Lee y valida la petición OAuth; si no es válida, devuelve la respuesta a mostrar. */
async function parse(c: Context<AppEnv>): Promise<AuthRequest | Response> {
  try {
    return await helpers(c).parseAuthRequest(c.req.raw)
  } catch (err) {
    if (err instanceof AuthorizationError) {
      if (err.redirectTo) return c.redirect(err.redirectTo, 302)
      return errorPage(c, 'La solicitud del asistente no es válida.')
    }
    if (err instanceof CimdFetchError)
      return errorPage(c, 'No pudimos verificar al asistente que pide acceso.', 502)
    throw err
  }
}

export const authorize = new Hono<AppEnv>()

// Los formularios de esta página solo pueden venir de este mismo sitio.
authorize.use('*', csrf())

authorize.get('/', async (c) => {
  const request = await parse(c)
  if (request instanceof Response) return request

  const user = await sessionUser(c)
  if (!user) return loginPage(c)

  const oauth = helpers(c)
  const info = await oauth.describeConsent(request)
  const { handle, headers } = await oauth.beginConsent(request)

  const who = info.clientDomain
    ? `<strong>${esc(info.clientName)}</strong> <span class="muted">(${esc(info.clientDomain)})</span>`
    : `<strong>${esc(info.clientName)}</strong>`

  const html = page(
    'Conectar asistente',
    `<h1>¿Conectar ${esc(info.clientName)}?</h1>
     <p class="site">${esc(config.site.name)} · entraste como ${esc(user.name)}</p>
     <p>${who} quiere trabajar en el contenido del sitio a tu nombre. Podrá:</p>
     <ul>
       <li>Ver el contenido y las fotos.</li>
       <li>Crear y editar borradores.</li>
     </ul>
     <form method="post" action="/authorize">
       <input type="hidden" name="step" value="consent">
       <input type="hidden" name="handle" value="${esc(handle)}">
       <label class="check">
         <input type="checkbox" name="publish" value="1">
         <span>Permitir también publicar
           <small>Si no lo marcas, los cambios quedan como borrador y tú los publicas desde el panel.</small>
         </span>
       </label>
       ${
         info.redirectIsLoopback
           ? `<p class="warn">Este asistente corre en tu computador (${esc(info.redirectHost)}). Conéctalo solo si tú lo iniciaste.</p>`
           : `<p class="muted">El acceso se entrega a ${esc(info.redirectHost)}.</p>`
       }
       <p class="muted">Puedes desconectarlo cuando quieras desde "Mi cuenta" en el panel.</p>
       <div class="buttons">
         <button type="submit" name="decision" value="deny" class="secondary">Cancelar</button>
         <button type="submit" name="decision" value="allow">Conectar</button>
       </div>
     </form>`,
  )
  const response = c.html(html, 200, NO_FRAMES)
  headers.forEach((value, key) =>
    key === 'set-cookie' ? response.headers.append(key, value) : response.headers.set(key, value),
  )
  return response
})

authorize.post('/', async (c) => {
  const form = await c.req.parseBody()
  const step = String(form.step ?? '')

  if (step === 'login') {
    const email = String(form.email ?? '').trim().toLowerCase()
    const password = String(form.password ?? '')
    if (!email || !password) return loginPage(c, 'Escribe tu correo y tu contraseña.', email)
    if (await tooManyFailures(c.env.DB, email))
      return loginPage(c, 'Demasiados intentos. Espera 15 minutos y vuelve a probar.', email)
    const user = await c.env.DB.prepare('SELECT id, password_hash FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string; password_hash: string }>()
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      await recordFailure(c.env.DB, email)
      return loginPage(c, 'El correo o la contraseña no coinciden.', email)
    }
    await startSession(c, user.id)
    // De vuelta a la misma solicitud (los parámetros siguen en la URL), ahora con sesión.
    const back = new URL(c.req.url)
    return c.redirect(back.pathname + back.search, 303)
  }

  if (step !== 'consent') return errorPage(c, 'La solicitud no es válida.')

  const oauth = helpers(c)
  const handle = String(form.handle ?? '')
  try {
    if (form.decision !== 'allow') {
      const denied = await oauth.denyConsent(c.req.raw, handle)
      return new Response(null, { status: 302, headers: denied.headers })
    }

    const user = await sessionUser(c)
    if (!user) return errorPage(c, 'Tu sesión terminó antes de dar el permiso.')

    const scope = form.publish ? [SCOPE_EDIT, SCOPE_PUBLISH] : [SCOPE_EDIT]
    const approved = await oauth.approveConsent(c.req.raw, handle, { scope })
    const info = await oauth.describeConsent(approved.request)
    const props: AgentProps = { userId: user.id, userName: user.name, clientName: info.clientName }
    const { redirectTo } = await oauth.completeAuthorization({
      request: approved.request,
      userId: user.id,
      scope,
      props,
      metadata: { clientName: info.clientName, clientDomain: info.clientDomain ?? null },
    })
    const headers = new Headers(approved.headers)
    headers.set('Location', redirectTo)
    return new Response(null, { status: 302, headers })
  } catch (err) {
    if (err instanceof AuthorizationError)
      return errorPage(c, 'Este enlace de permiso ya se usó o venció.')
    if (err instanceof CimdFetchError)
      return errorPage(c, 'No pudimos verificar al asistente que pide acceso.', 502)
    throw err
  }
})

// ---------------------------------------------------------------------------
// Proveedor
// ---------------------------------------------------------------------------

type Handler = ConstructorParameters<typeof OAuthProvider<Env>>[0]['apiHandler']

const providers = new Map<string, OAuthProvider<Env>>()

/**
 * El proveedor necesita la URL canónica del recurso, y el mismo Worker puede responder en más
 * de un dominio (localhost, *.workers.dev, el dominio propio): se arma uno por origen.
 */
export function oauthProvider(
  origin: string,
  defaultHandler: ExportedHandler<Env>,
  apiHandler: NonNullable<Handler>,
): OAuthProvider<Env> {
  let provider = providers.get(origin)
  if (!provider) {
    provider = new OAuthProvider<Env>({
      apiRoute: '/mcp',
      apiHandler,
      defaultHandler,
      authorizeEndpoint: '/authorize',
      tokenEndpoint: '/oauth/token',
      clientRegistrationEndpoint: '/oauth/register',
      scopesSupported: [SCOPE_EDIT, SCOPE_PUBLISH],
      requiredScopes: [SCOPE_EDIT],
      resourceMetadata: {
        resource: `${origin}/mcp`,
        authorization_servers: [origin],
        resource_name: config.site.name,
      },
      clientIdMetadataDocumentEnabled: true,
      // Mientras el asistente se use, la conexión sigue viva; a los 60 días sin uso, se cierra.
      refreshTokenTTL: 60 * 86400,
      refreshTokenIdleTTL: 60 * 86400,
    })
    providers.set(origin, provider)
  }
  return provider
}
