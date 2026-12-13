import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CONTACTO_DE_PRUEBA, MSC } from '../test/dobles-de-google.ts'
import { reconocerEgresado } from './reconocer-egresado.ts'

const EGRESADA_DE_PRUEBA = {
  documento: '00000000',
  fechaNacimiento: '15/03/1990',
  nombres: 'Egresada de Prueba',
  programa: MSC,
  ...CONTACTO_DE_PRUEBA,
}

test('no reconoce a nadie cuando la lista de egresados está vacía', () => {
  const resultado = reconocerEgresado([], { documento: '00000000', fechaNacimiento: '15/03/1990' })

  assert.equal(resultado.reconocido, false)
})

test('reconoce a un egresado de la MSC por su documento y su fecha de nacimiento', () => {
  const resultado = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '00000000',
    fechaNacimiento: '15/03/1990',
  })

  assert.deepEqual(resultado, { reconocido: true, mensaje: 'Bienvenido(a), Egresada de Prueba' })
})

test('no reconoce al egresado si la fecha de nacimiento no coincide', () => {
  const resultado = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '00000000',
    fechaNacimiento: '16/03/1990',
  })

  assert.equal(resultado.reconocido, false)
})

test('muestra el mismo mensaje cuando el documento no existe y cuando la fecha no coincide', () => {
  const mensajeEsperado =
    'No encontramos tus datos. Revisa tu documento y tu fecha de nacimiento, o escríbenos por WhatsApp'

  const documentoInexistente = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '99999999',
    fechaNacimiento: '15/03/1990',
  })
  const fechaQueNoCoincide = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '00000000',
    fechaNacimiento: '16/03/1990',
  })

  assert.deepEqual(documentoInexistente, { reconocido: false, mensaje: mensajeEsperado })
  assert.deepEqual(fechaQueNoCoincide, { reconocido: false, mensaje: mensajeEsperado })
})

test('reconoce el documento aunque se escriba con espacios, puntos o guiones', () => {
  const resultado = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: ' 00.000-000 ',
    fechaNacimiento: '15/03/1990',
  })

  assert.equal(resultado.reconocido, true)
})

test('reconoce carnés de extranjería y pasaportes sin importar mayúsculas o minúsculas', () => {
  const egresadoConPasaporte = { ...EGRESADA_DE_PRUEBA, documento: 'XX000000' }

  const resultado = reconocerEgresado([egresadoConPasaporte], {
    documento: 'xx000000',
    fechaNacimiento: '15/03/1990',
  })

  assert.equal(resultado.reconocido, true)
})

test('pide escribir el documento cuando llega vacío', () => {
  const resultado = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '',
    fechaNacimiento: '15/03/1990',
  })

  assert.deepEqual(resultado, {
    reconocido: false,
    mensaje: 'Escribe tu número de documento (DNI, carné de extranjería o pasaporte).',
  })
})

test('pide la fecha en formato dd/mm/aaaa cuando llega con otro formato', () => {
  const resultado = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '00000000',
    fechaNacimiento: '1990-03-15',
  })

  assert.deepEqual(resultado, {
    reconocido: false,
    mensaje: 'Escribe tu fecha de nacimiento con el formato dd/mm/aaaa, por ejemplo 05/03/1990.',
  })
})

test('rechaza fechas que no existen, como 31/02/1990', () => {
  const resultado = reconocerEgresado([EGRESADA_DE_PRUEBA], {
    documento: '00000000',
    fechaNacimiento: '31/02/1990',
  })

  assert.deepEqual(resultado, {
    reconocido: false,
    mensaje: 'Esa fecha no existe. Revisa el día y el mes de tu fecha de nacimiento.',
  })
})

test('el saludo muestra el nombre con tildes, ñ y apóstrofos intactos', () => {
  const egresadaConTildes = { ...EGRESADA_DE_PRUEBA, nombres: "Ángela Ñusta D'Prueba" }

  const resultado = reconocerEgresado([egresadaConTildes], {
    documento: '00000000',
    fechaNacimiento: '15/03/1990',
  })

  assert.equal(resultado.mensaje, "Bienvenido(a), Ángela Ñusta D'Prueba")
})
