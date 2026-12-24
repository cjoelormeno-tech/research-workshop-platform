// H17 en la página: un aviso animado de "procesando" mientras se espera al servidor (Joel,
// 24/12, punto 3; Nielsen 1, visibilidad del estado).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  BIENVENIDA,
  CONFIRMACION_CON_DJ,
  confirmar,
  ingresar,
  servidorQueTarda,
} from '../test/pagina-de-ingreso.ts'

function avisoDeProcesando(dom: JSDOM): string | undefined {
  const aviso = dom.window.document.querySelector<HTMLElement>('#procesando')
  return aviso?.hidden === false ? aviso.textContent?.trim() : undefined
}

test('al ingresar, aparece el aviso "procesando" hasta que responde el servidor', () => {
  const servidor = servidorQueTarda('ingresarALaApp')
  const dom = abrirPaginaConServidor(servidor.run)
  const antes = avisoDeProcesando(dom)

  ingresar(dom, '00000000', '15/03/1990')
  const mientrasEspera = avisoDeProcesando(dom)
  servidor.llamadas[0]?.responder(BIENVENIDA)

  assert.deepEqual(
    { antes, mientrasEspera, alResponder: avisoDeProcesando(dom) },
    { antes: undefined, mientrasEspera: 'Revisando tus datos…', alResponder: undefined },
  )
  dom.window.close()
})

test('al ingresar, el aviso de "procesando" se va también si falla la conexión', () => {
  const servidor = servidorQueTarda('ingresarALaApp')
  const dom = abrirPaginaConServidor(servidor.run)

  ingresar(dom, '00000000', '15/03/1990')
  servidor.llamadas[0]?.fallar(new Error('sin conexión'))

  // Si quedara puesto, taparía la página y el enlace de WhatsApp que el mensaje recomienda.
  assert.equal(avisoDeProcesando(dom), undefined)
  dom.window.close()
})

test('cada paso muestra el aviso "procesando" hasta que responde el servidor, también si falla la conexión', () => {
  const servidor = servidorQueTarda('confirmarDatos', { ingresarALaApp: () => BIENVENIDA })
  const dom = abrirPaginaConServidor(servidor.run)
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom)
  const alPrimerEnvio = avisoDeProcesando(dom)
  servidor.llamadas[0]?.fallar(new Error('sin conexión'))
  const alFallar = avisoDeProcesando(dom)
  confirmar(dom)
  const alSegundoEnvio = avisoDeProcesando(dom)
  servidor.llamadas[1]?.responder(CONFIRMACION_CON_DJ)

  assert.deepEqual(
    { alPrimerEnvio, alFallar, alSegundoEnvio, alResponder: avisoDeProcesando(dom) },
    { alPrimerEnvio: 'Procesando…', alFallar: undefined, alSegundoEnvio: 'Procesando…', alResponder: undefined },
  )
  dom.window.close()
})

test('el aviso de "procesando" se lee sobre una tarjeta blanca, no encima del texto de la pantalla', () => {
  const servidor = servidorQueTarda('ingresarALaApp')
  const dom = abrirPaginaConServidor(servidor.run)
  const { document, getComputedStyle } = dom.window

  ingresar(dom, '00000000', '15/03/1990')

  // A 360 px el texto del aviso caía encima del mensaje de la pantalla y no se leía.
  const aviso = document.querySelector<HTMLElement>('#procesando')!
  const tarjeta = document.querySelector<HTMLElement>('#texto-procesando')!.parentElement!
  assert.notEqual(tarjeta, aviso)
  assert.equal(getComputedStyle(tarjeta).backgroundColor, 'rgb(255, 255, 255)')
  dom.window.close()
})
