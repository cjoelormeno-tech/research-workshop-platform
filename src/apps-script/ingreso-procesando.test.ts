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
