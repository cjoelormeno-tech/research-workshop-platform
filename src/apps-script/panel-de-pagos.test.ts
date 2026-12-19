// H9: el panel de pagos, donde el asistente ve a los preinscritos sin recibo y sube el
// recibo que emitió en SAP.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador, googleEnMemoria } from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

const SIN_ACCESO = { autorizado: false, mensaje: 'Sin acceso' }

test('abrirPanelDePagos no deja entrar a una cuenta no autorizada', async () => {
  // Las cuentas autorizadas están en la propiedad CUENTAS_DE_PAGOS. Un egresado entra sin
  // cuenta del dominio, y Apps Script la entrega vacía.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  const sinCuenta = contexto.abrirPanelDePagos()
  google.cuentaQueEntra.correo = 'egresada@example.com'
  const otraCuenta = contexto.abrirPanelDePagos()

  assert.deepEqual(comoLoRecibeElNavegador([sinCuenta, otraCuenta]), [SIN_ACCESO, SIN_ACCESO])
})
