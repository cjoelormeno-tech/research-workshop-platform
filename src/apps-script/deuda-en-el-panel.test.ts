// H9b: desde el panel de pagos, el asistente marca "con deuda" a un preinscrito, con la
// captura de SAP, y el egresado recibe el aviso.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador } from '../test/dobles-de-google.ts'
import { googleConTresPreinscritos, PDF_DEL_RECIBO } from '../test/panel-de-pagos.ts'
import { cargarPaquete } from '../test/paquete.ts'

// La captura de la deuda en SAP, ficticia, como la sube el panel: en base64.
const CAPTURA_DE_LA_DEUDA = PDF_DEL_RECIBO

test('marcarDeuda no deja a una cuenta no autorizada', async () => {
  const google = googleConTresPreinscritos()
  google.cuentaQueEntra.correo = 'egresada@example.com'
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { marcado: false, mensaje: 'Sin acceso' })
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
})

test('no deja marcar "con deuda" sin subir la captura', async () => {
  // Joel (11/12): sin captura no se puede marcar.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  const respuestas = [
    contexto.marcarDeuda({ documento: '00000000' }),
    contexto.marcarDeuda({ documento: '00000000', contenido: '' }),
  ]

  const pideLaCaptura = { marcado: false, mensaje: 'Sube la captura de la deuda en SAP.' }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [pideLaCaptura, pideLaCaptura])
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
  assert.equal(google.correosEnviados.length, 0)
})
