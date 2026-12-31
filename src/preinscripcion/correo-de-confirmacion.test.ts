import assert from 'node:assert/strict'
import { test } from 'node:test'

import { correoDeConfirmacion } from './correo-de-confirmacion.ts'

const CIERRE = 'miércoles 3 de febrero de 2027'

test('el nombre del egresado va escapado en el HTML del correo T1 y tal cual en el texto', () => {
  const nombres = `Egresada <b>de</b> "Prueba" & O'Ficticia`

  const correo = correoDeConfirmacion({ nombres, correoPersonal: 'egresada@example.com' }, CIERRE)

  assert.ok(
    correo.htmlBody.includes(
      'Hola, Egresada &lt;b&gt;de&lt;/b&gt; &quot;Prueba&quot; &amp; O&#39;Ficticia:',
    ),
    correo.htmlBody,
  )
  assert.ok(!correo.htmlBody.includes('<b>'), 'El nombre agregó HTML al correo.')
  assert.ok(correo.body.includes(`Hola, ${nombres}:`), correo.body)
})

// H22 (Joel, 31/12): T1 lleva la DJ en PDF y una sola oración que lo dice.
test('con la DJ adjunta, el correo T1 termina con una oración que lo dice, antes de la línea de WhatsApp; sin ella, no', () => {
  const egresado = { nombres: 'Egresada de Prueba', correoPersonal: 'egresada@example.com' }
  const ORACION = 'Te adjuntamos en PDF la declaración jurada que aceptaste en la app.'
  const WHATSAPP = 'Si tienes dudas, escríbenos por WhatsApp.'

  const conLaDj = correoDeConfirmacion(egresado, CIERRE, { conLaDeclaracionAdjunta: true })
  const sinLaDj = correoDeConfirmacion(egresado, CIERRE)

  for (const cuerpo of [conLaDj.htmlBody, conLaDj.body]) {
    const oracion = cuerpo.indexOf(ORACION)
    const plazo = cuerpo.indexOf('Tienes hasta el')
    assert.ok(plazo < oracion && oracion < cuerpo.indexOf(WHATSAPP), cuerpo)
  }
  assert.ok(!sinLaDj.htmlBody.includes(ORACION), sinLaDj.htmlBody)
  assert.ok(!sinLaDj.body.includes(ORACION), sinLaDj.body)
})
