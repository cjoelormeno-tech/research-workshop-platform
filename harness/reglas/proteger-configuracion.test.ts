import { test } from 'node:test'
import assert from 'node:assert/strict'

import { protegerConfiguracion } from './proteger-configuracion.ts'

const existente = new Set(['/repo/eslint.config.js', '/repo/.prettierrc'])
const regla = protegerConfiguracion({ existe: (ruta) => existente.has(ruta) })

const escribir = (path: string) => ({ kind: 'write' as const, path, content: 'x' })

test('deja pasar comandos', () => {
  assert.equal(regla({ kind: 'command', command: 'npm test' }).kind, 'pass')
})

test('deja pasar archivos que no son de configuración', () => {
  assert.equal(regla(escribir('/repo/src/inscripcion.ts')).kind, 'pass')
})

test('deja crear un archivo de configuración nuevo', () => {
  assert.equal(regla(escribir('/repo/biome.json')).kind, 'pass')
})

test('bloquea modificar la configuración existente del linter', () => {
  const resultado = regla(escribir('/repo/eslint.config.js'))
  assert.equal(resultado.kind, 'violation')
  assert.match(resultado.kind === 'violation' ? resultado.reason : '', /corrige el código/)
})

test('bloquea modificar la configuración existente del formateador', () => {
  assert.equal(regla(escribir('/repo/.prettierrc')).kind, 'violation')
})
