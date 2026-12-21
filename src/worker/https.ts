const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/

/**
 * La dirección https a la que hay que mandar una petición que llegó por http, o null si está bien
 * así. OAuth exige https salvo en este mismo computador; si la zona de Cloudflare no redirige sola,
 * sin esto el Worker respondería con un error 500.
 */
export function httpsRedirect(url: string): string | null {
  const target = new URL(url)
  if (target.protocol !== 'http:' || LOOPBACK.test(target.hostname)) return null
  target.protocol = 'https:'
  return target.href
}
