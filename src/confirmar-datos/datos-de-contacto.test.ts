import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CONTACTO_DE_PRUEBA, MSC } from '../test/dobles-de-google.ts'
import { datosParaConfirmar } from './datos-de-contacto.ts'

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
