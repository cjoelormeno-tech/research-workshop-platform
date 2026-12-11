import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { cargarPaquete } from '../test/paquete.ts'
import { empaquetar } from './empaquetar.ts'

test('el paquete para Apps Script solo deja al navegador llamar a doGet y a ingresarALaApp', async () => {
  const contexto = await cargarPaquete()

  const funcionesVisibles = Object.keys(contexto).filter(
    (nombre) => typeof contexto[nombre] === 'function',
  )

  assert.deepEqual(funcionesVisibles.sort(), ['doGet', 'ingresarALaApp'])
})

test('el paquete incluye la página de ingreso y un manifiesto de app web en hora de Lima', async () => {
  const archivos = await empaquetar()

  const pagina = readFileSync(new URL('../apps-script/ingreso.html', import.meta.url), 'utf8')
  assert.equal(archivos['ingreso.html'], pagina)
  assert.deepEqual(JSON.parse(archivos['appsscript.json'] ?? 'null'), {
    timeZone: 'America/Lima',
    runtimeVersion: 'V8',
    exceptionLogging: 'STACKDRIVER',
    webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' },
  })
})
