// H22, pregunta 56 (Joel, 31/12): cuando el egresado cambia su correo, lo escribe dos veces.
// Si lo escribe mal, la DJ con su firma, el recibo y sus accesos le llegarían a otra persona.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  BIENVENIDA,
  confirmar,
  CONFIRMACION_CON_DJ,
  ingresar,
  servidorEnMemoria,
  textoDe,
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

test('si los dos correos no coinciden, la página no envía los datos y avisa, con el icono de alerta, que no coinciden', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: (datos) => {
        recibidos.push(datos)
        return CONFIRMACION_CON_DJ
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  escribir(dom, 'correo-personal', 'nuevo@example.com')

  confirmar(dom, { 'correo-personal-repetido': 'nuevo@exmaple.com' })

  assert.deepEqual(recibidos, [])
  assert.equal(
    textoDe(dom, 'mensaje-de-datos'),
    'Los dos correos que escribiste no coinciden. Revísalos y vuelve a intentarlo.',
  )
  assert.equal(dom.window.document.querySelector('#mensaje-de-datos')?.classList.contains('alerta'), true)
  // Sigue en sus datos, con el botón listo para intentarlo otra vez.
  assert.equal(dom.window.document.querySelector<HTMLElement>('#confirmar-datos')?.hidden, false)
  assert.equal(dom.window.document.querySelector<HTMLButtonElement>('#formulario-de-datos button')?.disabled, false)
  dom.window.close()
})

test('los dos correos coinciden aunque difieran en mayúsculas o espacios al inicio o al final', () => {
  const recibidos: Array<{ correoPersonal: string }> = []
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: (datos) => {
        recibidos.push(datos as { correoPersonal: string })
        return CONFIRMACION_CON_DJ
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  escribir(dom, 'correo-personal', 'Nuevo@Example.com')

  confirmar(dom, { 'correo-personal-repetido': '  nuevo@example.com ' })

  assert.deepEqual(
    recibidos.map((datos) => datos.correoPersonal),
    ['Nuevo@Example.com'],
  )
  dom.window.close()
})

test('la siguiente persona que entra no ve el campo repetido ni lo que escribió la anterior', () => {
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => ({ confirmado: false, sesionVencida: true, mensaje: 'Tu sesión venció.' }),
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  escribir(dom, 'correo-personal', 'nuevo@example.com')
  confirmar(dom, { 'correo-personal-repetido': 'nuevo@example.com' })

  ingresar(dom, '00000001', '16/03/1990')

  assert.equal(seVe(campoRepetido(dom)), false)
  assert.equal(campoRepetido(dom)?.value, '')
  dom.window.close()
})
