// H17 en la página: "Terminar" solo cuando al egresado no le queda nada por hacer en la
// visita (Joel, 24/12, punto 2).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  aceptar,
  confirmar,
  ingresar,
  servidorHastaLosDocumentos,
} from '../test/pagina-de-ingreso.ts'

function seVeTerminar(dom: JSDOM): boolean {
  return dom.window.document.querySelector<HTMLButtonElement>('#terminar')?.hidden === false
}

test('mientras le quedan pasos (datos, DJ y documentos), el egresado no ve "Terminar"', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())

  ingresar(dom, '00000000', '15/03/1990')
  const enSusDatos = seVeTerminar(dom)
  confirmar(dom)
  const enLaDeclaracion = seVeTerminar(dom)
  aceptar(dom, true)

  assert.deepEqual(
    { enSusDatos, enLaDeclaracion, enLosDocumentos: seVeTerminar(dom) },
    { enSusDatos: false, enLaDeclaracion: false, enLosDocumentos: false },
  )
  dom.window.close()
})
