import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

const PAGINA_DE_INGRESO = readFileSync(new URL('./ingreso.html', import.meta.url), 'utf8')

type Responder = (datos: unknown) => unknown

// Como google.script.run: se encadena con withSuccessHandler y withFailureHandler
// y luego se llama a la función del servidor.
function servidorEnMemoria(responder: Responder) {
  const crearLlamada = (alTenerExito: (r: unknown) => void, alFallar: (e: unknown) => void) => ({
    withSuccessHandler: (manejador: (r: unknown) => void) => crearLlamada(manejador, alFallar),
    withFailureHandler: (manejador: (e: unknown) => void) => crearLlamada(alTenerExito, manejador),
    ingresarALaApp: (datos: unknown) => alTenerExito(responder(datos)),
  })
  return crearLlamada(
    () => {},
    () => {},
  )
}

function abrirPaginaDeIngreso(responder: Responder) {
  return new JSDOM(PAGINA_DE_INGRESO, {
    runScripts: 'dangerously',
    beforeParse(window) {
      Object.assign(window, { google: { script: { run: servidorEnMemoria(responder) } } })
    },
  })
}

function ingresar(dom: JSDOM, documento: string, fechaNacimiento: string): void {
  const { document } = dom.window
  document.querySelector<HTMLInputElement>('#documento')!.value = documento
  document.querySelector<HTMLInputElement>('#fecha-de-nacimiento')!.value = fechaNacimiento
  document.querySelector('form')!.requestSubmit()
}

test('la página envía al servidor el documento y la fecha que escribió el egresado', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaDeIngreso((datos) => {
    recibidos.push(datos)
    return { reconocido: true, mensaje: 'Bienvenido(a), Egresada de Prueba' }
  })

  ingresar(dom, '00000000', '15/03/1990')

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { documento: '00000000', fechaNacimiento: '15/03/1990' },
  ])
  dom.window.close()
})

test('la página muestra el mensaje del servidor como texto, sin interpretar HTML', () => {
  const mensajeConHtml = '<img src="x" onerror="window.atacado = true">Hola'
  const dom = abrirPaginaDeIngreso(() => ({ reconocido: false, mensaje: mensajeConHtml }))

  ingresar(dom, '00000000', '15/03/1990')

  const { document } = dom.window
  assert.equal(document.querySelector('#mensaje')?.textContent, mensajeConHtml)
  assert.equal(document.querySelector('img'), null)
  dom.window.close()
})
