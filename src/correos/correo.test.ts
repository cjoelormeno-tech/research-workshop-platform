// Lo que comparten los correos de la app.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { botonDelCorreo } from './correo.ts'

test('el botón del correo escapa las comillas y el & de la dirección y del texto', () => {
  // Revisión de seguridad (H18): una comilla en la dirección no puede salirse del href.
  const boton = botonDelCorreo('https://example.com/exec?vista=pagos&x="><b>', 'Abrir <el> panel')

  assert.match(boton, /href="https:\/\/example\.com\/exec\?vista=pagos&amp;x=&quot;&gt;&lt;b&gt;"/)
  assert.match(boton, />Abrir &lt;el&gt; panel<\/a>/)
  assert.doesNotMatch(boton, /<b>|<el>/)
})
