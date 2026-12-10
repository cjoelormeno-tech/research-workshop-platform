import { test } from 'node:test'
import assert from 'node:assert/strict'

import { commitEtiquetado } from './commit-etiquetado.ts'

const comando = (command: string) => ({ kind: 'command' as const, command })

test('deja pasar comandos que no son commits', () => {
  assert.equal(commitEtiquetado(comando('npm test')).kind, 'pass')
})

test('deja pasar escrituras de archivos', () => {
  const escritura = { kind: 'write' as const, path: '/repo/src/a.ts', content: '' }
  assert.equal(commitEtiquetado(escritura).kind, 'pass')
})

test('deja pasar un commit etiquetado como conductual', () => {
  const resultado = commitEtiquetado(
    comando('git commit -m "[conductual] Rechazar inscripción sin recibo"'),
  )
  assert.equal(resultado.kind, 'pass')
})

test('deja pasar un commit etiquetado como estructural escrito con heredoc', () => {
  const resultado = commitEtiquetado(
    comando(`git commit -m "$(cat <<'FIN'\n[estructural] Extraer validación de DNI\nFIN\n)"`),
  )
  assert.equal(resultado.kind, 'pass')
})

test('bloquea un commit sin etiqueta y explica cómo corregirlo', () => {
  const resultado = commitEtiquetado(comando('git commit -m "Agregar formulario"'))
  assert.equal(resultado.kind, 'violation')
  assert.match(resultado.kind === 'violation' ? resultado.reason : '', /\[estructural\]/)
})

test('bloquea un commit que mezcla cambios estructurales y conductuales', () => {
  const resultado = commitEtiquetado(
    comando('git commit -m "[estructural][conductual] Renombrar y agregar regla"'),
  )
  assert.equal(resultado.kind, 'violation')
  assert.match(resultado.kind === 'violation' ? resultado.reason : '', /mezcl/)
})
