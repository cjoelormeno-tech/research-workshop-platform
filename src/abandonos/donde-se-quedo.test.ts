// H13: en qué paso se quedó cada egresado, y desde cuándo.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { dondeSeQuedo } from './donde-se-quedo.ts'

const LUNES = new Date('2026-12-28T15:00:00Z')
const MARTES = new Date('2026-12-29T15:00:00Z')
const MIERCOLES = new Date('2026-12-30T15:00:00Z')

test('quien entró y no aceptó la DJ se quedó en ese paso desde que entró', () => {
  assert.deepEqual(dondeSeQuedo({ ingreso: LUNES }), {
    paso: 'Confirmar sus datos y aceptar la declaración jurada',
    desde: LUNES,
  })
})

test('quien aceptó la DJ y no subió los dos archivos se quedó ahí desde que la aceptó', () => {
  const pendiente = { paso: 'Subir su documento de identidad y su firma', desde: MARTES }

  assert.deepEqual(dondeSeQuedo({ ingreso: LUNES, aceptacion: MARTES }), pendiente)
  assert.deepEqual(
    dondeSeQuedo({ ingreso: LUNES, aceptacion: MARTES, documentoDeIdentidad: MIERCOLES }),
    pendiente,
  )
  assert.deepEqual(dondeSeQuedo({ ingreso: LUNES, aceptacion: MARTES, firma: MIERCOLES }), pendiente)
})

test('quien subió los dos archivos se quedó en confirmar su preinscripción desde el segundo', () => {
  const pendiente = { paso: 'Confirmar su preinscripción', desde: MIERCOLES }

  assert.deepEqual(
    dondeSeQuedo({ aceptacion: LUNES, documentoDeIdentidad: MARTES, firma: MIERCOLES }),
    pendiente,
  )
  assert.deepEqual(
    dondeSeQuedo({ aceptacion: LUNES, documentoDeIdentidad: MIERCOLES, firma: MARTES }),
    pendiente,
  )
})

// Quien ya confirmó su preinscripción.
const PREINSCRITO = {
  ingreso: LUNES,
  aceptacion: LUNES,
  documentoDeIdentidad: LUNES,
  firma: LUNES,
  estaPreinscrito: true,
}

test('quien tiene recibo y no subió su comprobante se quedó ahí desde el recibo vigente', () => {
  assert.deepEqual(dondeSeQuedo({ ...PREINSCRITO, recibo: MARTES }), {
    paso: 'Pagar y subir su comprobante',
    desde: MARTES,
  })
})

test('quien tiene una captura no válida y no subió otra se quedó ahí desde que se revisó', () => {
  assert.deepEqual(dondeSeQuedo({ ...PREINSCRITO, recibo: MARTES, rechazo: MIERCOLES }), {
    paso: 'Subir otra captura de su pago',
    desde: MIERCOLES,
  })
})

test('si tras una captura no válida Pagos emitió otro recibo, se quedó en pagarlo desde el recibo nuevo', () => {
  assert.deepEqual(dondeSeQuedo({ ...PREINSCRITO, rechazo: MARTES, recibo: MIERCOLES }), {
    paso: 'Pagar y subir su comprobante',
    desde: MIERCOLES,
  })
})

test('quien tiene deuda se quedó ahí desde que Pagos la marcó, con o sin preinscripción', () => {
  // La app no deja entrar a quien tiene deuda: ese es su paso aunque ya tuviera recibo.
  const pendiente = { paso: 'Regularizar su deuda con la USMP', desde: MIERCOLES }

  assert.deepEqual(dondeSeQuedo({ ...PREINSCRITO, deuda: MIERCOLES }), pendiente)
  assert.deepEqual(dondeSeQuedo({ ...PREINSCRITO, recibo: MARTES, deuda: MIERCOLES }), pendiente)
  assert.deepEqual(dondeSeQuedo({ ingreso: LUNES, deuda: MIERCOLES }), pendiente)
})

test('no se quedó en ningún paso quien espera su recibo, quien tiene su captura en revisión ni el inscrito', () => {
  const conRechazo = { ...PREINSCRITO, recibo: MARTES, rechazo: MIERCOLES }

  assert.equal(dondeSeQuedo(PREINSCRITO), undefined)
  assert.equal(dondeSeQuedo({ ...conRechazo, estaEnRevision: true }), undefined)
  assert.equal(dondeSeQuedo({ ...conRechazo, estaInscrito: true }), undefined)
  assert.equal(dondeSeQuedo({}), undefined)
})
