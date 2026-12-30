// H13: la app anota quién entró, para saber quién se quedó en el primer paso.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { googleEnMemoria } from '../test/dobles-de-google.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }

test('al entrar, anota en "Ingresos" el documento y la fecha de quien puede inscribirse', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(google.filasDeIngresos, [
    ['ID', 'Fecha'],
    ['00000000', AHORA_DE_PRUEBA],
  ])
})

test('si el egresado vuelve a entrar el mismo día, no se anota otra vez', async () => {
  const google = googleEnMemoria()
  const alEmpezarElDia = new Date('2026-12-28T00:30:00-05:00')
  const alTerminarElDia = new Date('2026-12-28T23:30:00-05:00')
  const alDiaSiguiente = new Date('2026-12-29T00:30:00-05:00')
  // Otro egresado que entró ese día no cuenta.
  google.filasDeIngresos.push(['00000001', alEmpezarElDia])

  for (const ahora of [alEmpezarElDia, alTerminarElDia, alDiaSiguiente]) {
    ;(await cargarPaquete(google.globales, ahora)).ingresarALaApp(DATOS_CORRECTOS)
  }

  assert.deepEqual(google.filasDeIngresos.slice(2), [
    ['00000000', alEmpezarElDia],
    ['00000000', alDiaSiguiente],
  ])
})

test('si no se puede anotar el ingreso, el egresado entra igual y queda en el registro', async () => {
  const google = googleEnMemoria()
  // La pestaña se crea a mano: aquí quedó sin sus títulos.
  google.filasDeIngresos.length = 0
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.equal(respuesta.puedeInscribirse, true)
  assert.equal(respuesta.sesion, 'sesion-ficticia-1')
  assert.deepEqual(google.errores, [
    'No se pudo anotar un ingreso. Error: A la pestaña Ingresos le falta la columna "ID". Revisa la fila de títulos.',
  ])
})

test('si Sheets rechaza la fila del ingreso al aplicarla, el egresado entra igual', async () => {
  const google = googleEnMemoria()
  // Sin un flush, la fila rechazada haría fallar toda la respuesta al terminar.
  google.globales.SpreadsheetApp.flush = () => {
    if (google.filasDeIngresos.length > 1) throw new Error('La pestaña está protegida.')
  }
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.equal(respuesta.puedeInscribirse, true)
  assert.deepEqual(google.errores, [
    'No se pudo anotar un ingreso. Error: La pestaña está protegida.',
  ])
})

test('no anota en "Ingresos" a quien no puede inscribirse ni a quien ya se preinscribió', async () => {
  const conDeuda = googleEnMemoria(undefined, [['ID', 'Deuda'], ['00000000', 'con deuda']])
  const preinscrita = googleEnMemoria()
  preinscrita.filasDePreinscripciones.push(['00000000', AHORA_DE_PRUEBA, 'Boleta', '', '', ''])
  const conFechaEquivocada = googleEnMemoria()

  ;(await cargarPaquete(conDeuda.globales)).ingresarALaApp(DATOS_CORRECTOS)
  ;(await cargarPaquete(preinscrita.globales)).ingresarALaApp(DATOS_CORRECTOS)
  ;(await cargarPaquete(conFechaEquivocada.globales)).ingresarALaApp({
    ...DATOS_CORRECTOS,
    fechaNacimiento: '16/03/1990',
  })

  for (const google of [conDeuda, preinscrita, conFechaEquivocada]) {
    assert.deepEqual(google.filasDeIngresos, [['ID', 'Fecha']])
  }
})
