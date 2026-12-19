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
