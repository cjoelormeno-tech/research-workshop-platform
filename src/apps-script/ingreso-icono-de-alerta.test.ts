// H22 en la página: los avisos de que algo falta o falló llevan un icono de alerta al costado
// (Joel, 31/12), para que se distingan del resto del texto y el egresado no abandone.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  llegarALosDocumentos,
  servidorHastaLosDocumentos,
} from '../test/pagina-de-ingreso.ts'

function tieneIcono(dom: JSDOM, id: string): boolean | undefined {
  return dom.window.document.querySelector(`#${id}`)?.classList.contains('alerta')
}

// La regla de la hoja de estilos cuyo selector es exactamente ese.
function reglaDeEstilo(dom: JSDOM, selector: string): CSSStyleRule | undefined {
  const reglas = [...dom.window.document.styleSheets].flatMap((hoja) => [...hoja.cssRules])
  return reglas.find((regla): regla is CSSStyleRule => 'selectorText' in regla && regla.selectorText === selector)
}

test('el aviso de "Continuar" sin documentos lleva el icono de alerta', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())
  llegarALosDocumentos(dom)

  dom.window.document.querySelector<HTMLButtonElement>('#continuar-al-recibo')!.click()

  assert.equal(tieneIcono(dom, 'mensaje-de-documentos'), true)
  // Un triángulo con signo de exclamación en el rojo de la marca, al costado del texto. Solo
  // con texto: un aviso vacío no se ve.
  const icono = reglaDeEstilo(dom, '[aria-live].alerta:not(:empty)::before')
  assert.match(icono?.style.backgroundImage ?? '', /^url\("data:image\/svg\+xml,.*%23bc1714/)
  assert.equal(icono?.style.width, '1.5rem')
  assert.equal(icono?.style.height, '1.5rem')
  dom.window.close()
})
