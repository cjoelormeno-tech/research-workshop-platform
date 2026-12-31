import assert from 'node:assert/strict'
import { test } from 'node:test'

import { recordatorioQueToca } from './recordatorio-que-toca.ts'

const enLima = (dia: string, hora = '08:30') => new Date(`${dia}T${hora}:00-05:00`)
const pagoPendiente = {
  preinscritoEl: enLima('2027-01-29'),
  reciboEl: enLima('2027-01-29'),
  // BD_Calendario entrega el cierre como la medianoche con que empieza ese día.
  cierreDeInscripciones: enLima('2027-02-03', '00:00'),
  tieneCapturaNoValida: false,
}

test('T2.2 toca solo la víspera del cierre, y T2.3 solo ese día, en días del calendario de Lima', () => {
  for (const [ahora, esperado] of [
    [enLima('2027-01-31'), undefined],
    [enLima('2027-02-01', '23:59'), 'T2.1'],
    [enLima('2027-02-02', '00:00'), 'T2.2'],
    [enLima('2027-02-02', '23:59'), 'T2.2'],
    [enLima('2027-02-03', '00:00'), 'T2.3'],
    [enLima('2027-02-03', '23:59'), 'T2.3'],
    [enLima('2027-02-04', '00:00'), undefined],
    [enLima('2028-02-03'), undefined],
  ] as const) {
    assert.equal(recordatorioQueToca(pagoPendiente, ahora), esperado, ahora.toISOString())
  }
})

test('con una captura no válida tocan T2.2 y T2.3, y no T2.1', () => {
  const conCapturaNoValida = { ...pagoPendiente, tieneCapturaNoValida: true }

  assert.equal(recordatorioQueToca(conCapturaNoValida, enLima('2027-02-01')), undefined)
  assert.equal(recordatorioQueToca(conCapturaNoValida, enLima('2027-02-02')), 'T2.2')
  assert.equal(recordatorioQueToca(conCapturaNoValida, enLima('2027-02-03')), 'T2.3')
})
