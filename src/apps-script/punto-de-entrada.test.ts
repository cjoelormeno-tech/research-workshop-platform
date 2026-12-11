import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  comoLoRecibeElNavegador,
  googleEnMemoria,
  htmlServiceEnMemoria,
} from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }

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

test('ingresarALaApp reconoce a un egresado de BD_Egresados', async () => {
  const contexto = await cargarPaquete(googleEnMemoria().globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    reconocido: true,
    mensaje: 'Bienvenido(a), Egresada de Prueba',
  })
})
