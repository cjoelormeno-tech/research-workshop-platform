import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { datosDeLaDeclaracion } from './declaracion-jurada.ts'

const EGRESADA: Egresado = {
  documento: '00000000',
  fechaNacimiento: '15/03/1990',
  nombres: 'Egresada de Prueba',
  programa: 'MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  celular: '900000123',
  correoPersonal: 'egresada@example.com',
}

test('la DJ lleva el nombre completo del egresado y la Maestría en Solución de Conflictos', () => {
  const datos = datosDeLaDeclaracion(EGRESADA)

  assert.equal(datos.nombreCompleto, 'Egresada de Prueba Ficticia Inventada')
  assert.equal(datos.maestria, 'Maestría en Solución de Conflictos')
})
