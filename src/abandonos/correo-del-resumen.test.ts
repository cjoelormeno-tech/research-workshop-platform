// H13: el correo del resumen de abandonos para los asesores de Ventas.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { correoDelResumen } from './correo-del-resumen.ts'

const EGRESADA: Egresado = {
  documento: '00000000',
  fechaNacimiento: '15/03/1990',
  nombres: 'Egresada de Prueba',
  programa: 'Maestría en Solución de Conflictos',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  celular: ' ',
  correoPersonal: 'egresada@example.com',
}

test('sin celular, el resumen lo dice en lugar de dejar el dato vacío', () => {
  const abandono = {
    egresado: EGRESADA,
    paso: 'Pagar y subir su comprobante',
    desde: new Date('2026-12-28T08:00:00-05:00'),
  }

  const correo = correoDelResumen([abandono], ['asesora@example.com'])

  assert.match(correo.body, /^Celular: Sin celular registrado$/m)
  assert.match(correo.htmlBody, />Sin celular registrado<\/td>/)
})
