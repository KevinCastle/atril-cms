import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changes } from '../src/admin/diff.ts'
import { f } from '../src/shared/config.ts'
import { resolveLocale } from '../src/shared/i18n.ts'
import { emptyData, normalize, validate } from '../src/shared/validate.ts'
import { checkUpload } from '../src/worker/media.ts'

const fields = { cv: f.file({ label: 'CV', required: true }), foto: f.image({ label: 'Foto' }) }
const cv = { key: '2026/12/abc-cv.pdf', url: '/media/2026/12/abc-cv.pdf', name: 'Mi CV.pdf', size: 1234 }
const norm = (data, fs = fields, locales = null) => normalize(fs, data, (h) => h, locales)
const file = (content, type) => new File([content], 'x', { type })

test('un campo de archivo empieza vacío y conserva solo sus claves', () => {
  assert.deepEqual(emptyData(fields), { cv: null, foto: null })
  assert.deepEqual(norm({ cv: { ...cv, otra: 1 } }).cv, cv)
  assert.deepEqual(norm({ cv: { key: cv.key, url: cv.url } }).cv, { ...cv, name: 'abc-cv.pdf', size: null })
})

test('descarta valores que no son un archivo y enlaces peligrosos', () => {
  for (const v of [undefined, 'cv.pdf', [], { url: cv.url }, { key: cv.key }]) assert.equal(norm({ cv: v }).cv, null)
  for (const url of ['javascript:alert(1)', 'data:text/html,x', '//otro.cl/x.pdf', '/\\otro.cl/x.pdf'])
    assert.equal(norm({ cv: { ...cv, url } }).cv, null, url)
  assert.equal(norm({ cv: { ...cv, url: 'https://ejemplo.cl/cv.pdf' } }).cv.url, 'https://ejemplo.cl/cv.pdf')
})

test('si es obligatorio, se exige para publicar', () => {
  assert.deepEqual(validate(fields, norm({})), [{ path: 'cv', message: '«CV» es obligatorio.' }])
  assert.deepEqual(validate(fields, norm({ cv })), [])
})

test('con varios idiomas es compartido, salvo localized: true', () => {
  const locales = { list: ['es', 'en'], default: 'es' }
  assert.deepEqual(norm({ cv }, fields, locales).cv, cv)
  const porIdioma = { cv: f.file({ label: 'CV', localized: true }) }
  const data = norm({ cv }, porIdioma, locales)
  assert.deepEqual(data.cv, { es: cv, en: null })
  assert.deepEqual(resolveLocale(porIdioma, data, 'en', locales).cv, cv)
})

test('el historial muestra el nombre del archivo', () => {
  const diff = (a, b) => changes({ cv: fields.cv }, { cv: a }, { cv: b })
  assert.deepEqual(diff(null, cv), [{ label: 'CV', before: '(vacío)', after: 'Mi CV.pdf' }])
  assert.equal(diff(cv, { ...cv, key: 'b', url: '/media/b' })[0].after, 'Mi CV.pdf (otra versión)')
})

test('un campo de archivo solo admite PDF de verdad', async () => {
  assert.deepEqual(await checkUpload(file('%PDF-1.7\n', 'application/pdf'), 'file'), { ext: 'pdf' })
  assert.ok('error' in (await checkUpload(file('<html>', 'application/pdf'), 'file')))
  assert.ok('error' in (await checkUpload(file('', 'application/pdf'), 'file')))
  assert.ok('error' in (await checkUpload(file('%PDF-1.7\n', 'text/html'), 'file')))
  assert.ok('error' in (await checkUpload(file('x', 'image/png'), 'file')))
  const pesado = file(new Uint8Array(15 * 1024 * 1024 + 1), 'application/pdf')
  assert.match((await checkUpload(pesado, 'file')).error, /15 MB/)
})

test('un campo de imagen sigue sin admitir PDF ni SVG', async () => {
  assert.deepEqual(await checkUpload(file('x', 'image/png'), 'image'), { ext: 'png' })
  for (const type of ['application/pdf', 'image/svg+xml', 'constructor'])
    assert.ok('error' in (await checkUpload(file('%PDF-1.7\n', type), 'image')), type)
})
