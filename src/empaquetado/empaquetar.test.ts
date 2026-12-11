import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'

import { empaquetar } from './empaquetar.ts'

// Ejecuta el paquete como lo haría Apps Script: un solo archivo en el ámbito global.
async function cargarPaquete(globales: Record<string, unknown> = {}): Promise<vm.Context> {
  const archivos = await empaquetar()
  const contexto = vm.createContext(globales)
  vm.runInContext(archivos['Codigo.js'] ?? '', contexto)
  return contexto
}

test('el paquete para Apps Script solo deja al navegador llamar a doGet y a ingresarALaApp', async () => {
  const contexto = await cargarPaquete()

  const funcionesVisibles = Object.keys(contexto).filter(
    (nombre) => typeof contexto[nombre] === 'function',
  )

  assert.deepEqual(funcionesVisibles.sort(), ['doGet', 'ingresarALaApp'])
})
