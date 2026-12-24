/**
 * Lo que el navegador necesita para instalar el panel como app. Cada sitio tiene su propio dominio,
 * así que cada panel se instala por separado, con el nombre de su sitio.
 */
export const manifestOf = (site: { name: string }) => ({
  id: '/',
  name: site.name,
  short_name: site.name,
  description: `Panel para editar ${site.name}`,
  lang: 'es',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  theme_color: '#0f3b2e',
  background_color: '#0f3b2e',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
})
