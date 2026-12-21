import assert from 'node:assert/strict'
import { test } from 'node:test'
import { httpsRedirect } from '../src/worker/https.ts'

test('una petición por http a un dominio va a https, con la misma ruta y parámetros', () => {
  assert.equal(httpsRedirect('http://cms.ejemplo.cl/authorize?a=1&b=2'), 'https://cms.ejemplo.cl/authorize?a=1&b=2')
  assert.equal(httpsRedirect('http://localhost.ejemplo.cl/'), 'https://localhost.ejemplo.cl/')
})

test('https y el computador local quedan como están', () => {
  for (const url of ['https://cms.ejemplo.cl/', 'http://localhost:8787/api', 'http://127.0.0.1:8787/', 'http://[::1]:8787/'])
    assert.equal(httpsRedirect(url), null)
})
