// H17 en la página: un aviso animado de "procesando" mientras se espera al servidor (Joel,
// 24/12, punto 3; Nielsen 1, visibilidad del estado).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { abrirPaginaConServidor, BIENVENIDA, ingresar, servidorQueTarda } from '../test/pagina-de-ingreso.ts'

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
