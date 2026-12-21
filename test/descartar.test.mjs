import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import { isUntouched, markCreated } from '../src/admin/untouched.ts'
import { f } from '../src/shared/config.ts'
import { emptyData } from '../src/shared/validate.ts'

const ruta = (p) => fileURLToPath(new URL(p, import.meta.url))
const jiti = createJiti(import.meta.url, { alias: { 'atril-site-config': ruta('../atril.config.ts') } })
const { cleanup, createEntry, deleteEntry, listEntries, saveDraft } = await jiti.import('../src/worker/content.ts')
const { default: config } = await jiti.import('../atril.config.ts')

// --- Panel: qué se descarta al salir del editor --------------------------------

const servicios = {
  type: 'list',
  label: 'Servicios',
  singular: 'servicio',
  titleField: 'nombre',
  fields: { nombre: f.text({ label: 'Nombre' }), fotos: f.list({ label: 'Fotos', fields: {} }) },
}
const nueva = (id, cambios = {}, locales = null) => ({
  id,
  version: 1,
  publishedAt: null,
  data: emptyData(servicios.fields, locales),
  ...cambios,
})

test('el panel descarta una entrada creada con "Nuevo" que sigue vacía', () => {
  const locales = { list: ['es', 'en'], default: 'es' }
  markCreated('a')
  assert.equal(isUntouched(servicios, nueva('a'), null), true)
  assert.equal(isUntouched(servicios, nueva('a', {}, locales), locales), true)
})

test('el panel no descarta lo que no creó, lo que trae contenido ni lo ya guardado', () => {
  markCreated('b')
  const data = { nombre: 'Asesoría', fotos: [] }
  assert.equal(isUntouched(servicios, nueva('de-un-asistente', { data }), null), false)
  assert.equal(isUntouched(servicios, nueva('de-otra-visita'), null), false)
  assert.equal(isUntouched(servicios, nueva('b', { data }), null), false)
  assert.equal(isUntouched(servicios, nueva('b', { version: 2 }), null), false)
  assert.equal(isUntouched(servicios, nueva('b', { publishedAt: '2026-12-01T00:00:00Z' }), null), false)
  assert.equal(isUntouched({ ...servicios, type: 'single' }, nueva('b'), null), false)
})

// --- Worker: qué se borra de verdad y qué va a la papelera ------------------------

/** Una base D1 en memoria, con las migraciones de Atril: lo justo que usan estas operaciones. */
function base() {
  const sqlite = new DatabaseSync(':memory:')
  for (const n of readdirSync(ruta('../migrations')).sort()) sqlite.exec(readFileSync(ruta(`../migrations/${n}`), 'utf8'))
  const prepare = (sql, args = []) => ({
    bind: (...a) => prepare(sql, a),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
  })
  const DB = { prepare, batch: async (list) => { for (const s of list) await s.run() } }
  const listar = async () => {
    const { items, trash } = await listEntries(DB, 'servicios', config.collections.servicios)
    return { items: items.map((i) => i.title), trash: trash.map((i) => i.title) }
  }
  const envejecer = () => sqlite.exec(`UPDATE entries SET created_at = '2020-01-01T00:00:00.000Z'`)
  return { ctx: { env: { DB }, waitUntil() {} }, DB, listar, envejecer }
}
const persona = { userId: null }
const asistente = { userId: null, via: 'Claude' }

test('eliminar una entrada con contenido la deja en la papelera, aunque nunca se haya guardado en el panel', async () => {
  const { ctx, listar } = base()
  const e = await createEntry(ctx, asistente, 'servicios', { nombre: 'Asesoría' })
  assert.equal(e.version, 1)
  await deleteEntry(ctx, e.id)
  assert.deepEqual(await listar(), { items: [], trash: ['Asesoría'] })
})

test('eliminar una entrada vacía de "Nuevo" la borra sin pasar por la papelera', async () => {
  const { ctx, listar } = base()
  await deleteEntry(ctx, (await createEntry(ctx, persona, 'servicios')).id)
  assert.deepEqual(await listar(), { items: [], trash: [] })
})

test('la limpieza solo borra las entradas viejas que siguen vacías', async () => {
  const { ctx, DB, listar, envejecer } = base()
  await createEntry(ctx, persona, 'servicios')
  await createEntry(ctx, asistente, 'servicios', { nombre: 'De un asistente' })
  const eliminada = await createEntry(ctx, asistente, 'servicios', { nombre: 'Eliminada' })
  const guardada = await createEntry(ctx, persona, 'servicios')
  await saveDraft(ctx, persona, guardada.id, { data: { nombre: 'Guardada' }, version: 1 })
  await deleteEntry(ctx, eliminada.id)
  await cleanup(DB)
  assert.equal((await listar()).items.length, 3) // un día de margen para la vacía
  envejecer()
  assert.deepEqual(await listar(), { items: ['De un asistente', 'Guardada'], trash: ['Eliminada'] })
})
