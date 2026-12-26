import assert from 'node:assert/strict'
import { test } from 'node:test'

import { tocaElPrimerRecordatorio } from './primer-recordatorio.ts'

const enLima = (dia: string, hora = '08:30') => new Date(`${dia}T${hora}:00-05:00`)
// BD_Calendario entrega el cierre como la medianoche con que empieza ese día.
const cierreDeInscripciones = enLima('2027-02-03', '00:00')

test('toca desde el tercer día, a cualquier hora en que se haya preinscrito', () => {
  for (const hora of ['00:00', '15:00', '23:59']) {
    const egresado = {
      preinscritoEl: enLima('2026-12-28', hora),
      reciboEl: enLima('2026-12-29'),
      cierreDeInscripciones,
    }

    assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2026-12-31')), true, hora)
    // Si esa mañana no se pudo enviar, sigue tocando.
    assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-01-04')), true, hora)
  }
})

test('no toca antes del tercer día, en días del calendario de Lima', () => {
  for (const hora of ['00:00', '15:00', '23:59']) {
    const egresado = {
      preinscritoEl: enLima('2026-12-28', hora),
      reciboEl: enLima('2026-12-28', '23:59'),
      cierreDeInscripciones,
    }

    assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2026-12-30', '23:59')), false, hora)
  }
})

test('si el recibo llegó al tercer día o después, toca a los 3 días del recibo', () => {
  // Joel (19/12, P33): recordar un pago sin recibo confunde.
  const egresado = {
    preinscritoEl: enLima('2026-12-28', '15:00'),
    reciboEl: enLima('2027-01-04', '10:00'),
    cierreDeInscripciones,
  }
  const conElReciboAlTercerDia = { ...egresado, reciboEl: enLima('2026-12-31', '07:00') }

  assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-01-06')), false)
  assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-01-07')), true)
  assert.equal(tocaElPrimerRecordatorio(conElReciboAlTercerDia, enLima('2026-12-31')), false)
  assert.equal(tocaElPrimerRecordatorio(conElReciboAlTercerDia, enLima('2027-01-03')), true)
})

test('el 25/12 y el 01/01 no toca: toca al día siguiente', () => {
  // Joel (19/12, P34): un recordatorio de pago en Navidad o Año Nuevo puede caer mal.
  const haceTresDias = (dia: string) => ({
    preinscritoEl: enLima(dia),
    reciboEl: enLima(dia),
    cierreDeInscripciones,
  })

  assert.equal(tocaElPrimerRecordatorio(haceTresDias('2026-12-22'), enLima('2026-12-25')), false)
  assert.equal(tocaElPrimerRecordatorio(haceTresDias('2026-12-22'), enLima('2026-12-26')), true)
  assert.equal(tocaElPrimerRecordatorio(haceTresDias('2026-12-29'), enLima('2027-01-01')), false)
  assert.equal(tocaElPrimerRecordatorio(haceTresDias('2026-12-29'), enLima('2027-01-02')), true)
})

test('no toca desde el día antes del cierre (02/02/2027)', () => {
  // Ese día y el del cierre salen T2.2 y T2.3 (H14); después ya no se puede pagar.
  const egresado = {
    preinscritoEl: enLima('2027-01-29'),
    reciboEl: enLima('2027-01-29'),
    cierreDeInscripciones,
  }

  assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-02-01', '23:59')), true)
  assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-02-02', '00:00')), false)
  assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-02-03')), false)
  assert.equal(tocaElPrimerRecordatorio(egresado, enLima('2027-04-05')), false)
})
