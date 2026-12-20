// H11: el asistente de pagos revisa la captura del pago y la marca válida o no válida.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador } from '../test/dobles-de-google.ts'
import { googleConTresPreinscritos } from '../test/panel-de-pagos.ts'
import { cargarPaquete } from '../test/paquete.ts'

// 00000000 y 00000002 ya tienen su recibo; 00000001, no.
function googleConDosRecibos() {
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push(
    ['00000000', 'B001-0000001', 'id-de-un-recibo-ficticio', new Date('2026-12-21T17:00:00Z'), 'pagos@example.com'],
    ['00000002', 'B001-0000002', 'id-de-otro-recibo-ficticio', new Date('2026-12-21T18:00:00Z'), 'pagos@example.com'],
  )
  return google
}

test('el panel lista los comprobantes en revisión del más antiguo al más reciente, con la fecha de subida', async () => {
  // 00000000 se preinscribió antes, pero 00000002 subió primero su captura.
  const google = googleConDosRecibos()
  google.filasDeComprobantesDePago.push(
    ['00000002', 'B001-0000002', 'id-de-una-captura-ficticia', new Date('2026-12-21T19:00:00Z')],
    ['00000000', 'B001-0000001', 'id-de-otra-captura-ficticia', new Date('2026-12-22T15:00:00Z')],
  )
  const contexto = await cargarPaquete(google.globales)

  const { enRevision } = contexto.abrirPanelDePagos()

  const lista = comoLoRecibeElNavegador(enRevision) as { documento: string; subidoEl: string }[]
  assert.deepEqual(
    lista.map(({ documento, subidoEl }) => ({ documento, subidoEl })),
    [
      { documento: '00000002', subidoEl: '21 de diciembre de 2026' },
      { documento: '00000000', subidoEl: '22 de diciembre de 2026' },
    ],
  )
})
