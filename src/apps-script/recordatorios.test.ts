// H12: el activador diario de Apps Script llama a enviarRecordatorios cada mañana.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { googleConTresPreinscritos } from '../test/panel-de-pagos.ts'
import { cargarPaquete } from '../test/paquete.ts'

// Entre las 8 y las 9 de la mañana, cuando corre el activador.
const enLaManana = (dia: string) => new Date(`${dia}T08:30:00-05:00`)

function reciboDe(documento: string, fecha = '2026-12-21T17:00:00Z') {
  return [documento, `B001-${documento}`, `id-del-recibo-${documento}`, new Date(fecha), 'pagos@example.com']
}

// 00000000 y 00000002 se preinscribieron el 21/12, y 00000001, el 22/12. Los tres tienen
// su recibo.
function googleConTresRecibos() {
  const google = googleConTresPreinscritos()
  // El activador no es una persona que abre la app.
  google.cuentaQueEntra.correo = ''
  google.filasDeRecibos.push(
    reciboDe('00000000'),
    reciboDe('00000002'),
    reciboDe('00000001', '2026-12-22T17:00:00Z'),
  )
  return google
}

test('el activador diario llama a enviarRecordatorios, que envía T2.1 a quien cumple 3 días de preinscrito, con recibo y sin comprobante', async () => {
  // Borrador B6 (Joel, 19/12, P35).
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push(reciboDe('00000000'))
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-24'))

  contexto.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Tu pago del Taller Trabajo de Investigación está pendiente')
  assert.equal(
    correo?.body,
    [
      'Hola, Egresada de Prueba: tu recibo de S/ 4,600 sigue pendiente de pago.',
      'Puedes pagar hasta el miércoles 3 de febrero de 2027 y subir tu comprobante con este botón:',
      'Subir mi comprobante: https://example.com/inscripcion',
      'Si tienes dudas, escríbenos por WhatsApp.',
      'WhatsApp: https://wa.me/51963896895',
      'Atentamente,\nTaller Trabajo de Investigación – USMP Virtual',
    ].join('\n\n'),
  )
  assert.ok(correo?.htmlBody.includes('href="https://example.com/inscripcion"'), correo?.htmlBody)
})

test('no envía nada si nadie cumple 3 días', async () => {
  const google = googleConTresRecibos()
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-23'))

  contexto.enviarRecordatorios()

  assert.deepEqual(google.correosEnviados, [])
})
