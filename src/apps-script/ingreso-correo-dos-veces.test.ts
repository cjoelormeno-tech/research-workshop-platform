// H22, pregunta 56 (Joel, 31/12): cuando el egresado cambia su correo, lo escribe dos veces.
// Si lo escribe mal, la DJ con su firma, el recibo y sus accesos le llegarían a otra persona.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  BIENVENIDA,
  CONFIRMACION_CON_DJ,
  ingresar,
  servidorEnMemoria,
} from '../test/pagina-de-ingreso.ts'

function escribir(dom: JSDOM, id: string, valor: string): void {
  const campo = dom.window.document.querySelector<HTMLInputElement>(`#${id}`)!
  campo.value = valor
  campo.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
}

function campoRepetido(dom: JSDOM): HTMLInputElement | null {
  return dom.window.document.querySelector<HTMLInputElement>('#correo-personal-repetido')
}

// Visible: sin el atributo hidden en él ni en lo que lo contiene.
function seVe(elemento: Element | null): boolean {
  if (elemento === null) return false
  for (let actual: Element | null = elemento; actual; actual = actual.parentElement) {
    if ((actual as HTMLElement).hidden) return false
  }
  return true
}

test('al escribir un correo nuevo aparece "Vuelve a escribir tu correo nuevo"; con el campo vacío no se ve', () => {
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => BIENVENIDA, confirmarDatos: () => CONFIRMACION_CON_DJ }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  const antes = seVe(campoRepetido(dom))

  escribir(dom, 'correo-personal', 'nuevo@example.com')
  const conCorreoNuevo = seVe(campoRepetido(dom))
  escribir(dom, 'correo-personal', '')
  const sinCambio = seVe(campoRepetido(dom))

  const etiqueta = dom.window.document.querySelector('label[for="correo-personal-repetido"]')
  assert.equal(etiqueta?.textContent?.trim(), 'Vuelve a escribir tu correo nuevo')
  assert.deepEqual({ antes, conCorreoNuevo, sinCambio }, { antes: false, conCorreoNuevo: true, sinCambio: false })
  dom.window.close()
})
