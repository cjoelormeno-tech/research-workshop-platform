import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hojaEnMemoria, MSC } from '../test/dobles-de-google.ts'
import { leerEgresados } from './bd-egresados.ts'
import { reconocerEgresado } from './reconocer-egresado.ts'

// Google Sheets entrega las celdas de fecha como Date, a la medianoche de la
// zona horaria de la hoja. En marzo de 1990 Lima tenía horario de verano (UTC-4).
const QUINCE_DE_MARZO_DE_1990_EN_LIMA = new Date('1990-03-15T04:00:00Z')

// Títulos reales de BD_Egresados (11/12/2026) que usa la app: el número de
// documento está en "ID". Los datos de contacto van al final de cada fila.
const TITULOS = [
  'ID',
  'Fecha de nacimiento',
  'Nombres',
  'Programa',
  'Apellido Paterno',
  'Apellido Materno',
  'Teléfono',
  'Correo personal',
]
const CONTACTO = ['Ficticia', 'Inventada', '900000000', 'egresada@example.com']
const EGRESADA_LEIDA = {
  documento: '00000000',
  fechaNacimiento: '15/03/1990',
  nombres: 'Egresada de Prueba',
  programa: MSC,
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  celular: '900000000',
  correoPersonal: 'egresada@example.com',
}

test('lee los egresados y su fecha de nacimiento desde BD_Egresados (hoja en memoria)', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO],
  ])

  assert.deepEqual(leerEgresados(hoja), [EGRESADA_LEIDA])
})

test('lee de BD_Egresados los apellidos, el teléfono y el correo personal de cada egresado', () => {
  // El teléfono puede llegar como número desde BD_Admisión.
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', '15/03/1990', 'Egresada de Prueba', MSC, 'Ficticia', 'Inventada', 900000000, 'egresada@example.com'],
  ])

  const [egresada] = leerEgresados(hoja)

  assert.deepEqual(
    {
      apellidoPaterno: egresada?.apellidoPaterno,
      apellidoMaterno: egresada?.apellidoMaterno,
      celular: egresada?.celular,
      correoPersonal: egresada?.correoPersonal,
    },
    {
      apellidoPaterno: 'Ficticia',
      apellidoMaterno: 'Inventada',
      celular: '900000000',
      correoPersonal: 'egresada@example.com',
    },
  )
})

test('lee el programa de cada egresado desde la columna Programa de BD_Egresados', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO],
    ['00000001', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresado de Prueba', 'Maestría de Prueba', ...CONTACTO],
  ])

  const programas = leerEgresados(hoja).map((egresado) => egresado.programa)

  assert.deepEqual(programas, [MSC, 'Maestría de Prueba'])
})

test('encuentra las columnas de BD_Egresados por su título aunque cambien de lugar', () => {
  const hoja = hojaEnMemoria([
    [
      'Correo personal',
      'Programa',
      'Teléfono',
      'Nombres',
      'Apellido Materno',
      'Apellido Paterno',
      'Fecha de nacimiento',
      'ID',
    ],
    [
      'egresada@example.com',
      MSC,
      '900000000',
      'Egresada de Prueba',
      'Inventada',
      'Ficticia',
      QUINCE_DE_MARZO_DE_1990_EN_LIMA,
      '00000000',
    ],
  ])

  assert.deepEqual(leerEgresados(hoja), [EGRESADA_LEIDA])
})

test('reconoce un DNI que empieza con cero aunque BD_Egresados lo guarde como número', () => {
  // Si la columna tiene formato de número, Google Sheets guarda 00000007 como 7.
  const hoja = hojaEnMemoria([
    TITULOS,
    [7, QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO],
  ])

  const resultado = reconocerEgresado(leerEgresados(hoja), {
    documento: '00000007',
    fechaNacimiento: '15/03/1990',
  })

  assert.equal(resultado.reconocido, true)
})

test('reconoce un documento guardado en BD_Egresados con espacios o en minúsculas', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['xx000000 ', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO],
  ])

  const resultado = reconocerEgresado(leerEgresados(hoja), {
    documento: 'XX000000',
    fechaNacimiento: '15/03/1990',
  })

  assert.equal(resultado.reconocido, true)
})

test('lee la fecha de nacimiento en la zona horaria de la hoja', () => {
  const medianocheDelQuinceDeMarzoEnUtc = new Date('1990-03-15T00:00:00Z')
  const hoja = hojaEnMemoria(
    [TITULOS, ['00000000', medianocheDelQuinceDeMarzoEnUtc, 'Egresada de Prueba', MSC, ...CONTACTO]],
    'Etc/UTC',
  )

  assert.deepEqual(leerEgresados(hoja), [EGRESADA_LEIDA])
})

test('lee la fecha de nacimiento escrita como texto dd/mm/aaaa', () => {
  // Así llega en la hoja real: BD_Admisión la convierte en texto con TEXT(...;"dd/mm/yyyy").
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', '15/03/1990', 'Egresada de Prueba', MSC, ...CONTACTO],
  ])

  assert.deepEqual(leerEgresados(hoja), [EGRESADA_LEIDA])
})

test('una fecha escrita como texto con otro formato cuenta como fila sin fecha válida', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000001', '1990-03-15', 'Egresado Con Otro Formato', MSC, ...CONTACTO],
    ['00000000', '15/03/1990', 'Egresada de Prueba', MSC, ...CONTACTO],
  ])
  const avisos: string[] = []

  const egresados = leerEgresados(hoja, (aviso) => avisos.push(aviso))

  assert.deepEqual(egresados, [EGRESADA_LEIDA])
  assert.deepEqual(avisos, [
    'BD_Egresados tiene 1 fila sin una fecha de nacimiento válida: esa persona no puede ingresar.',
  ])
})

test('una fecha 30/12/1899, que es como TEXT escribe una celda vacía, cuenta como fila sin fecha válida', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000001', '30/12/1899', 'Egresado Sin Fecha En Admisión', MSC, ...CONTACTO],
    ['00000000', '15/03/1990', 'Egresada de Prueba', MSC, ...CONTACTO],
  ])
  const avisos: string[] = []

  const egresados = leerEgresados(hoja, (aviso) => avisos.push(aviso))

  assert.deepEqual(egresados, [EGRESADA_LEIDA])
  assert.deepEqual(avisos, [
    'BD_Egresados tiene 1 fila sin una fecha de nacimiento válida: esa persona no puede ingresar.',
  ])
})

test('no falla si una fila de BD_Egresados no tiene fecha de nacimiento', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000001', '', 'Egresado Sin Fecha', MSC, ...CONTACTO],
    ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO],
  ])

  assert.deepEqual(leerEgresados(hoja), [EGRESADA_LEIDA])
})

test('el aviso de filas sin fecha usa el singular cuando es una sola fila', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO],
    ['00000001', '', 'Egresado Sin Fecha', MSC, ...CONTACTO],
  ])
  const avisos: string[] = []

  leerEgresados(hoja, (aviso) => avisos.push(aviso))

  assert.deepEqual(avisos, [
    'BD_Egresados tiene 1 fila sin una fecha de nacimiento válida: esa persona no puede ingresar.',
  ])
})

test('avisa con un error claro si a BD_Egresados le falta una columna', () => {
  const hoja = hojaEnMemoria([
    ['ID', 'Nombres'],
    ['00000000', 'Egresada de Prueba'],
  ])

  assert.throws(() => leerEgresados(hoja), {
    message: 'A BD_Egresados le falta la columna "Fecha de nacimiento". Revisa la fila de títulos.',
  })
})
