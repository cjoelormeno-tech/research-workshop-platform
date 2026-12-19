import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DECLARACIONES_DEL_ANEXO_3 } from './anexo-3.ts'

test('la DJ nombra el Taller Trabajo de Investigación y su precio, S/ 4,600', () => {
  // Joel (13/12, pregunta 29): en lugar del "taller de tesis" y "S/. 4600" del Anexo 3.
  const texto = DECLARACIONES_DEL_ANEXO_3.replace(/\s+/g, ' ')

  assert.doesNotMatch(texto, /taller de tesis/i)
  assert.match(texto, /durante la duración del Taller Trabajo de Investigación\./)
  assert.match(texto, /en el desarrollo del Taller Trabajo de Investigación, estaré sujeto/)
  assert.match(texto, /Acepto que el costo del Taller Trabajo de Investigación es de S\/ 4,600\./)
})

test('el punto 5 de la DJ habla de las evaluaciones del avance del trabajo de investigación, no de la tesis', () => {
  // Joel (19/12, P28 = pregunta 33). El punto 10, sobre la sustentación de una tesis, no cambia.
  const texto = DECLARACIONES_DEL_ANEXO_3.replace(/\s+/g, ' ')

  assert.match(texto, /estaré sujeto a las evaluaciones del avance del trabajo de investigación, en caso/)
  assert.doesNotMatch(texto, /avance de la tesis/)
})
