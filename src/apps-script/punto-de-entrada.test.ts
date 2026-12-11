import assert from 'node:assert/strict'
import { test } from 'node:test'

import { htmlServiceEnMemoria } from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

test('doGet muestra la página de ingreso', async () => {
  const { pagina, HtmlService } = htmlServiceEnMemoria()
  const contexto = await cargarPaquete({ HtmlService })

  contexto.doGet()

  assert.deepEqual(pagina, {
    archivo: 'ingreso',
    titulo: 'Inscripción | Taller Trabajo de Investigación',
    metaEtiquetas: { viewport: 'width=device-width, initial-scale=1' },
  })
})
