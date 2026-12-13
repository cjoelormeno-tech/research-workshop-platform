import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { datosDeLaDeclaracion, revisarAceptacion } from './declaracion-jurada.ts'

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

test('la DJ muestra el documento y el celular en parte ocultos', () => {
  const datos = datosDeLaDeclaracion({ ...EGRESADA, documento: '00000789' })

  // Como en "Confirma tus datos": la pantalla nunca muestra el documento ni el celular completos.
  assert.equal(datos.documento, '*****789')
  assert.equal(datos.celular, '******123')
})

test('la DJ muestra el correo electrónico en parte oculto', () => {
  // Joel (13/12): la "Dirección" del Anexo 3 es la dirección de correo electrónico.
  const datos = datosDeLaDeclaracion(EGRESADA)

  assert.equal(datos.correo, 'e*****@example.com')
})

test('el nombre completo de quien no tiene apellido materno no lleva espacios de más', () => {
  // BD_Egresados puede traer espacios alrededor de un nombre (ver H4).
  const datos = datosDeLaDeclaracion({
    ...EGRESADA,
    nombres: ' Egresada de Prueba ',
    apellidoMaterno: '',
  })

  assert.equal(datos.nombreCompleto, 'Egresada de Prueba Ficticia')
})

const DIRECCION = 'Av. Ficticia 123, San Isidro, Lima'

test('no deja continuar sin marcar "Acepto"', () => {
  const revision = revisarAceptacion({ acepto: false, direccion: DIRECCION })

  assert.deepEqual(revision, {
    valido: false,
    mensaje: 'Para continuar, lee la declaración jurada y marca "Acepto".',
  })
})

test('pide escribir la dirección cuando llega vacía', () => {
  for (const direccion of ['', '   ']) {
    const revision = revisarAceptacion({ acepto: true, direccion })

    assert.deepEqual(
      revision,
      { valido: false, mensaje: 'Escribe tu dirección: la declaración jurada la pide.' },
      JSON.stringify(direccion),
    )
  }
})

test('rechaza una dirección que empieza con un signo (por ejemplo, "=")', () => {
  // Sheets tomaría como fórmula un texto que empieza con =, +, - o @.
  for (const direccion of ['=HYPERLINK("https://example.com")', ' +1+1', '-Av. Ficticia', '@Ficticia']) {
    const revision = revisarAceptacion({ acepto: true, direccion })

    assert.deepEqual(
      revision,
      { valido: false, mensaje: 'Revisa tu dirección: debe empezar con una letra o un número.' },
      direccion,
    )
  }
})

test('acepta una dirección con tildes, ñ, números y signos como N.º, #, / y comas, y la guarda sin espacios alrededor', () => {
  const revision = revisarAceptacion({
    acepto: true,
    direccion: '  Jr. Ñandú Ficticio 456, Dpto. 3/B, Mz. A N.º 7 #2, Urb. Inventada, Pueblo Libre  ',
  })

  assert.deepEqual(revision, {
    valido: true,
    direccion: 'Jr. Ñandú Ficticio 456, Dpto. 3/B, Mz. A N.º 7 #2, Urb. Inventada, Pueblo Libre',
  })
})
