import assert from 'node:assert/strict'
import { test } from 'node:test'

import { cargarPaquete } from '../test/paquete.ts'

test('el paquete para Apps Script solo deja al navegador llamar a doGet y a ingresarALaApp', async () => {
  const contexto = await cargarPaquete()

  const funcionesVisibles = Object.keys(contexto).filter(
    (nombre) => typeof contexto[nombre] === 'function',
  )

  assert.deepEqual(funcionesVisibles.sort(), ['doGet', 'ingresarALaApp'])
})
