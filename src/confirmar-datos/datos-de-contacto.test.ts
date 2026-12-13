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

test('pide escribir el correo a quien no tiene uno registrado', () => {
  // Joel (13/12): la DJ siempre lleva el correo y el celular.
  const sinCorreo = { ...EGRESADA, correoPersonal: '' }

  assert.deepEqual(revisarCambios(sinCorreo, SIN_CAMBIOS), {
    valido: false,
    mensaje: 'Escribe tu correo personal: lo necesitamos para tu declaración jurada.',
  })
})

test('pide escribir el celular a quien no tiene uno registrado', () => {
  const sinCelular = { ...EGRESADA, celular: '' }

  assert.deepEqual(revisarCambios(sinCelular, SIN_CAMBIOS), {
    valido: false,
    mensaje: 'Escribe tu celular: lo necesitamos para tu declaración jurada.',
  })
})

test('rechaza nombres o apellidos vacíos', () => {
  const vacios = [
    { ...SIN_CAMBIOS, nombres: '' },
    { ...SIN_CAMBIOS, apellidoPaterno: '   ' },
    { ...SIN_CAMBIOS, apellidoMaterno: '' },
  ]

  for (const propuestos of vacios) {
    assert.deepEqual(revisarCambios(EGRESADA, propuestos), {
      valido: false,
      mensaje: 'Escribe tus nombres y tus apellidos: no pueden quedar vacíos.',
    })
  }
})

test('rechaza nombres o apellidos con números o símbolos (por ejemplo, "=")', () => {
  const conSimbolos = [
    { ...SIN_CAMBIOS, nombres: 'Egresada 2' },
    // Sheets tomaría como fórmula un dato que empieza con "=".
    { ...SIN_CAMBIOS, apellidoPaterno: '=HYPERLINK("https://example.com")' },
    { ...SIN_CAMBIOS, apellidoMaterno: 'Inventada@' },
  ]

  for (const propuestos of conSimbolos) {
    assert.deepEqual(revisarCambios(EGRESADA, propuestos), {
      valido: false,
      mensaje:
        'Revisa tus nombres y tus apellidos: usa solo letras, espacios, apóstrofos, guiones o puntos.',
    })
  }
})

test('acepta nombres con tildes, ñ y apóstrofos', () => {
  const propuestos = {
    ...SIN_CAMBIOS,
    nombres: 'Ángela Ñusta',
    apellidoPaterno: "D'Prueba",
    apellidoMaterno: 'Pérez-Ficticia O’Inventada Jr.',
  }

  assert.deepEqual(revisarCambios(EGRESADA, propuestos), {
    valido: true,
    cambios: {
      nombres: 'Ángela Ñusta',
      apellidoPaterno: "D'Prueba",
      apellidoMaterno: 'Pérez-Ficticia O’Inventada Jr.',
    },
  })
})

test('quien no tiene apellido materno en BD_Egresados puede confirmar sin él', () => {
  const sinApellidoMaterno = { ...EGRESADA, apellidoMaterno: '' }

  assert.deepEqual(revisarCambios(sinApellidoMaterno, { ...SIN_CAMBIOS, apellidoMaterno: '' }), {
    valido: true,
    cambios: {},
  })
})

test('un nombre con espacios de más en BD_Egresados no cuenta como cambio si el egresado no lo toca', () => {
  // Pasa en datos importados: la página muestra "Ficticia " y la manda tal cual.
  const conEspacios = { ...EGRESADA, apellidoPaterno: 'Ficticia ' }

  assert.deepEqual(revisarCambios(conEspacios, { ...SIN_CAMBIOS, apellidoPaterno: 'Ficticia ' }), {
    valido: true,
    cambios: {},
  })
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

test('acepta el correo con espacios alrededor y lo guarda sin ellos', () => {
  // El teclado del celular suele dejar un espacio al final al elegir una sugerencia.
  const escritos = [
    ['nuevo@example.com ', { correoPersonal: 'nuevo@example.com' }],
    ['   ', {}],
  ] as const

  for (const [correoPersonal, cambios] of escritos) {
    assert.deepEqual(
      revisarCambios(EGRESADA, { ...SIN_CAMBIOS, correoPersonal }),
      { valido: true, cambios },
      JSON.stringify(correoPersonal),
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
