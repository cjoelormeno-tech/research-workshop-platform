import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CONTACTO_DE_PRUEBA, MSC } from '../test/dobles-de-google.ts'
import { datosParaConfirmar, revisarCambios } from './datos-de-contacto.ts'

const EGRESADA = {
  documento: '00000000',
  fechaNacimiento: '15/03/1990',
  nombres: 'Egresada de Prueba',
  programa: MSC,
  ...CONTACTO_DE_PRUEBA,
}

test('oculta en parte el correo y el celular al mostrarlos', () => {
  const egresada = { ...EGRESADA, correoPersonal: 'egresada@example.com', celular: '900000123' }

  assert.deepEqual(datosParaConfirmar(egresada), {
    nombres: 'Egresada de Prueba',
    apellidoPaterno: 'Ficticia',
    apellidoMaterno: 'Inventada',
    correoPersonal: 'e*****@example.com',
    celular: '******123',
  })
})

test('si BD_Egresados no tiene su correo o su celular, los muestra vacíos, sin asteriscos', () => {
  const egresada = { ...EGRESADA, correoPersonal: '', celular: '' }

  const { correoPersonal, celular } = datosParaConfirmar(egresada)

  assert.deepEqual({ correoPersonal, celular }, { correoPersonal: '', celular: '' })
})

// Lo que manda la página cuando el egresado confirma sin tocar nada: los nombres y
// apellidos como se los mostró, y el correo y el celular vacíos ("no cambian").
const SIN_CAMBIOS = {
  nombres: 'Egresada de Prueba',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  correoPersonal: '',
  celular: '',
}

test('confirmar sin cambios no da ningún dato para guardar', () => {
  assert.deepEqual(revisarCambios(EGRESADA, SIN_CAMBIOS), { valido: true, cambios: {} })
})

test('da solo los datos que cambiaron', () => {
  const propuestos = {
    ...SIN_CAMBIOS,
    apellidoMaterno: 'Corregida',
    correoPersonal: 'nuevo@example.com',
    // Escribir el mismo celular que ya tenía no es un cambio.
    celular: '900000000',
  }

  assert.deepEqual(revisarCambios(EGRESADA, propuestos), {
    valido: true,
    cambios: { apellidoMaterno: 'Corregida', correoPersonal: 'nuevo@example.com' },
  })
})

test('rechaza un correo con formato inválido con un mensaje amable', () => {
  const invalidos = [
    'egresada.example.com',
    'egresada@example',
    'egresada @example.com',
    // Sheets tomaría como fórmula un dato que empieza con "=".
    '=1+1@example.com',
  ]

  for (const correoPersonal of invalidos) {
    assert.deepEqual(
      revisarCambios(EGRESADA, { ...SIN_CAMBIOS, correoPersonal }),
      {
        valido: false,
        mensaje: 'Revisa tu correo personal: debe tener la forma nombre@dominio.com.',
      },
      correoPersonal,
    )
  }
})

test('acepta el celular con espacios, guiones o paréntesis y lo guarda sin ellos', () => {
  const escritos = [
    ['900 000 123', '900000123'],
    ['900-000-123', '900000123'],
    ['+34 (600) 000-000', '+34600000000'],
  ]

  for (const [celular = '', guardado] of escritos) {
    assert.deepEqual(
      revisarCambios(EGRESADA, { ...SIN_CAMBIOS, celular }),
      { valido: true, cambios: { celular: guardado } },
      celular,
    )
  }
})

test('rechaza un celular que no tiene 9 dígitos ni código de país', () => {
  const invalidos = ['90000000', '9000000000', 'novecientos', '+51', '51900000000']

  for (const celular of invalidos) {
    assert.deepEqual(
      revisarCambios(EGRESADA, { ...SIN_CAMBIOS, celular }),
      {
        valido: false,
        mensaje:
          'Revisa tu celular: escribe sus 9 dígitos o, si es de otro país, el número con "+" ' +
          'y el código del país.',
      },
      celular,
    )
  }
})
