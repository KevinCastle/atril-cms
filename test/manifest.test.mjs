import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { manifestOf } from '../src/worker/manifest.ts'

test('cada panel se instala con el nombre de su sitio', () => {
  const m = manifestOf({ name: 'Ana Pérez' })
  assert.equal(m.name, 'Ana Pérez')
  assert.equal(m.short_name, 'Ana Pérez')
  assert.equal(m.display, 'standalone')
})

test('los íconos existen y miden lo que dice el manifest', () => {
  for (const { src, sizes } of manifestOf({ name: 'x' }).icons) {
    const png = readFileSync(new URL(`../src/admin/public${src}`, import.meta.url))
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes)
  }
})
