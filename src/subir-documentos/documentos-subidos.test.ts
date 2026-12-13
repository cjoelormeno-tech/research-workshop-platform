import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hojaEnMemoria } from '../test/dobles-de-google.ts'
import {
  archivoVigente,
  filaDelDocumentoSubido,
  nombreDelArchivo,
  subidasDesde,
} from './documentos-subidos.ts'

const TITULOS = ['ID', 'Documento', 'ID del archivo', 'Fecha de subida']
const FECHA = new Date('2026-12-21T15:00:00Z')

test('nombra cada archivo sin datos personales, con lo que es y su formato', () => {
  const nombres = [
    nombreDelArchivo('documentoDeIdentidad', 'pdf', 'codigo-ficticio-1'),
    nombreDelArchivo('firma', 'jpg', 'codigo-ficticio-2'),
  ]

  assert.deepEqual(nombres, [
    'documento-de-identidad-codigo-ficticio-1.pdf',
    'firma-codigo-ficticio-2.jpg',
  ])
})

test('arma la fila de "Documentos subidos" con el documento, cuál es, el archivo y la fecha, cada uno bajo su título', () => {
  const titulos = ['Fecha de subida', 'ID del archivo', 'Documento', 'ID']
  const fecha = new Date('2026-12-21T15:00:00Z')

  const filas = [
    filaDelDocumentoSubido(titulos, '00000000', 'documentoDeIdentidad', 'archivo-ficticio-1', fecha),
    filaDelDocumentoSubido(titulos, '00000000', 'firma', 'archivo-ficticio-2', fecha),
  ]

  assert.deepEqual(filas, [
    [fecha, 'archivo-ficticio-1', 'Documento de identidad', '00000000'],
    [fecha, 'archivo-ficticio-2', 'Firma', '00000000'],
  ])
})

test('nombra el PDF de la DJ sin datos personales y lo anota en "Documentos subidos" como "Declaración jurada"', () => {
  const nombre = nombreDelArchivo('declaracionJurada', 'pdf', 'codigo-ficticio-3')
  const fila = filaDelDocumentoSubido(TITULOS, '00000000', 'declaracionJurada', 'archivo-ficticio-3', FECHA)

  assert.equal(nombre, 'declaracion-jurada-codigo-ficticio-3.pdf')
  assert.deepEqual(fila, ['00000000', 'Declaración jurada', 'archivo-ficticio-3', FECHA])
})

test('encuentra el archivo vigente de un egresado: la última fila de ese documento y ese tipo', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', 'Documento de identidad', 'identidad-1', FECHA],
    ['00000000', 'Firma', 'firma-1', FECHA],
    ['00000001', 'Firma', 'firma-de-otra-persona', FECHA],
    ['00000000', 'Firma', 'firma-2', FECHA],
  ])

  const vigentes = [
    archivoVigente(hoja, '00000000', 'firma'),
    archivoVigente(hoja, '00000000', 'documentoDeIdentidad'),
    archivoVigente(hoja, '00000002', 'firma'),
  ]

  assert.deepEqual(vigentes, ['firma-2', 'identidad-1', undefined])
})

test('reconoce el documento del egresado aunque la hoja lo guarde como número, sin los ceros a la izquierda', () => {
  // Si la columna ID no tiene formato de texto, Sheets guarda 00000007 como el número 7.
  const hoja = hojaEnMemoria([TITULOS, [7, 'Firma', 'firma-1', FECHA]])

  const vigente = archivoVigente(hoja, '00000007', 'firma')

  assert.equal(vigente, 'firma-1')
})

test('cuenta las subidas de un egresado desde un momento dado, de los dos documentos', () => {
  const desde = new Date('2026-12-20T15:00:00Z')
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', 'Firma', 'firma-de-antes', new Date('2026-12-20T14:59:59Z')],
    ['00000000', 'Documento de identidad', 'identidad-1', desde],
    ['00000001', 'Firma', 'firma-de-otra-persona', FECHA],
    [7, 'Firma', 'firma-de-otra-persona-mas', FECHA],
    ['00000000', 'Firma', 'firma-1', FECHA],
  ])

  const subidas = subidasDesde(hoja, '00000000', desde)

  assert.equal(subidas, 2)
})
