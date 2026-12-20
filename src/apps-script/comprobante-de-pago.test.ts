// H10: el egresado con recibo sube la captura de su pago desde la app, y Pagos la valida.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador } from '../test/dobles-de-google.ts'
import { googleConTresPreinscritos } from '../test/panel-de-pagos.ts'
import { cargarPaquete } from '../test/paquete.ts'

// La egresada de prueba (00000000) ya tiene su recibo; 00000001 y 00000002, no.
function googleConUnRecibo() {
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push([
    '00000000',
    'B001-0000001',
    'id-de-un-recibo-ficticio',
    new Date('2026-12-21T17:00:00Z'),
    'pagos@example.com',
  ])
  return google
}

// Los tres egresados ficticios nacieron el mismo día.
const FECHA_DE_NACIMIENTO = '15/03/1990'

test('al entrar, quien ya tiene recibo recibe la opción de subir su comprobante, y quien no tiene recibo no', async () => {
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)

  const conRecibo = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO }),
  ) as Record<string, unknown>
  const sinRecibo = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000001', fechaNacimiento: FECHA_DE_NACIMIENTO }),
  ) as Record<string, unknown>

  assert.equal(conRecibo.puedeSubirComprobanteDePago, true)
  assert.equal(
    conRecibo.mensaje,
    'Bienvenido(a), Egresada de Prueba. Ya tienes tu recibo de pago: cuando pagues, sube aquí ' +
      'la captura de tu pago.',
  )
  assert.equal(sinRecibo.puedeSubirComprobanteDePago, undefined)
  assert.equal(
    sinRecibo.mensaje,
    'Bienvenido(a), Egresado Uno. Tu preinscripción está confirmada: pronto recibirás tu recibo ' +
      'de pago.',
  )
})
