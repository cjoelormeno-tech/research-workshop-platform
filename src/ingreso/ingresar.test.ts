import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ingresar } from './ingresar.ts'
import type { IntentosFallidos, RegistroDeIntentos } from './ingresar.ts'

const EGRESADOS = [
  { documento: '00000000', fechaNacimiento: '15/03/1990', nombres: 'Egresada de Prueba' },
]
const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }
const FECHA_EQUIVOCADA = { documento: '00000000', fechaNacimiento: '16/03/1990' }
const MENSAJE_BLOQUEO =
  'Por tu seguridad, bloqueamos el ingreso con este documento durante 15 minutos. ' +
  'Vuelve a intentarlo más tarde o escríbenos por WhatsApp.'

function registroEnMemoria(): RegistroDeIntentos {
  const porDocumento = new Map<string, IntentosFallidos>()
  return {
    leer: (documento) => porDocumento.get(documento),
    guardar: (documento, intentos) => {
      porDocumento.set(documento, intentos)
    },
  }
}

function minutosDespues(fecha: Date, minutos: number): Date {
  return new Date(fecha.getTime() + minutos * 60_000)
}

test('bloquea el documento 15 minutos después de 5 intentos fallidos seguidos', () => {
  const intentos = registroEnMemoria()
  const momentoDeLosFallos = new Date('2026-12-21T15:00:00Z')
  for (let fallo = 1; fallo <= 5; fallo++) {
    ingresar(FECHA_EQUIVOCADA, { egresados: EGRESADOS, intentos, ahora: momentoDeLosFallos })
  }

  const alMinuto14 = ingresar(DATOS_CORRECTOS, {
    egresados: EGRESADOS,
    intentos,
    ahora: minutosDespues(momentoDeLosFallos, 14),
  })
  const alMinuto15 = ingresar(DATOS_CORRECTOS, {
    egresados: EGRESADOS,
    intentos,
    ahora: minutosDespues(momentoDeLosFallos, 15),
  })

  assert.deepEqual(alMinuto14, { reconocido: false, mensaje: MENSAJE_BLOQUEO })
  assert.equal(alMinuto15.reconocido, true)
})

test('un ingreso correcto reinicia la cuenta de intentos fallidos', () => {
  const dependencias = {
    egresados: EGRESADOS,
    intentos: registroEnMemoria(),
    ahora: new Date('2026-12-21T15:00:00Z'),
  }
  for (let fallo = 1; fallo <= 4; fallo++) ingresar(FECHA_EQUIVOCADA, dependencias)
  ingresar(DATOS_CORRECTOS, dependencias)
  for (let fallo = 1; fallo <= 4; fallo++) ingresar(FECHA_EQUIVOCADA, dependencias)

  const resultado = ingresar(DATOS_CORRECTOS, dependencias)

  assert.equal(resultado.reconocido, true)
})

test('pasado el bloqueo, el documento vuelve a tener 5 intentos', () => {
  const intentos = registroEnMemoria()
  const durante = { egresados: EGRESADOS, intentos, ahora: new Date('2026-12-21T15:00:00Z') }
  const despues = { ...durante, ahora: minutosDespues(durante.ahora, 15) }
  for (let fallo = 1; fallo <= 5; fallo++) ingresar(FECHA_EQUIVOCADA, durante)
  for (let fallo = 1; fallo <= 4; fallo++) ingresar(FECHA_EQUIVOCADA, despues)

  const resultado = ingresar(DATOS_CORRECTOS, despues)

  assert.equal(resultado.reconocido, true)
})
