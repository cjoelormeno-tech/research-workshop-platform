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

// Doble en memoria de HtmlService: anota cómo se arma la página.
function htmlServiceEnMemoria() {
  const pagina = { archivo: '', titulo: '', metaEtiquetas: {} as Record<string, string> }
  const salida = {
    setTitle(titulo: string) {
      pagina.titulo = titulo
      return salida
    },
    addMetaTag(nombre: string, contenido: string) {
      pagina.metaEtiquetas[nombre] = contenido
      return salida
    },
  }
  const HtmlService = {
    createHtmlOutputFromFile(archivo: string) {
      pagina.archivo = archivo
      return salida
    },
  }
  return { pagina, HtmlService }
}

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
