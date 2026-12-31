// H23 en el panel (Joel, 31/12): "Marcar válido" pide confirmar, porque inscribe al egresado
// y le envía sus accesos a Canvas, y no se puede deshacer.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { servidorEnMemoria, textoDe } from '../test/pagina-de-ingreso.ts'
import { abrirPanelConServidor } from '../test/pagina-del-panel.ts'
import { PANEL_CON_UNA_CAPTURA_EN_REVISION, VALIDADO } from '../test/panel-de-pagos.ts'

function pulsar(dom: { window: { document: Document } }, selector: string): void {
  dom.window.document.querySelector<HTMLButtonElement>(selector)!.click()
}

test('al pulsar "Marcar válido" se abre "¿Validar el pago de <nombre>?" con el aviso de los accesos, y el servidor no recibe nada', () => {
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      marcarComprobanteValido: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )

  pulsar(dom, '#marcar-valido-00000005')

  const ventana = dom.window.document.querySelector<HTMLElement>('#ventana-de-confirmacion')
  assert.equal(ventana?.hidden, false)
  assert.equal(ventana?.getAttribute('role'), 'alertdialog')
  assert.equal(textoDe(dom, 'titulo-de-la-confirmacion'), '¿Validar el pago de Egresada Cinco Ficticia?')
  assert.equal(
    textoDe(dom, 'aviso-de-la-confirmacion'),
    'Quedará inscrito y recibirá por correo sus accesos a Canvas. Esto no se puede deshacer.',
  )
  const botones = [...(ventana?.querySelectorAll('button') ?? [])].map((boton) => boton.textContent?.trim())
  assert.deepEqual(botones, ['Sí, validar el pago', 'Cancelar'])
  assert.deepEqual(recibidos, [])
  dom.window.close()
})

test('"Sí, validar el pago" marca la captura que vio el asistente y cierra la ventana', () => {
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      marcarComprobanteValido: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )
  pulsar(dom, '#marcar-valido-00000005')

  pulsar(dom, '#confirmar-validacion')
  // Un segundo clic en la ventana ya cerrada no envía otro T3.
  pulsar(dom, '#confirmar-validacion')

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { documento: '00000005', idDelArchivo: 'id-de-la-captura-ficticia' },
  ])
  assert.equal(dom.window.document.querySelector<HTMLElement>('#ventana-de-confirmacion')?.hidden, true)
  assert.equal(textoDe(dom, 'mensaje-del-panel'), `Egresada Cinco Ficticia: ${VALIDADO}`)
  dom.window.close()
})

test('"Cancelar" cierra la ventana sin marcar y deja "Marcar válido" disponible', () => {
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      marcarComprobanteValido: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )
  pulsar(dom, '#marcar-valido-00000005')

  pulsar(dom, '#cancelar-validacion')
  // Cancelado, "Sí, validar el pago" ya no marca.
  pulsar(dom, '#confirmar-validacion')

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#ventana-de-confirmacion')?.hidden, true)
  assert.equal(document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')?.disabled, false)
  assert.deepEqual(recibidos, [])
  dom.window.close()
})

test('Escape también cancela la validación', () => {
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      marcarComprobanteValido: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )
  pulsar(dom, '#marcar-valido-00000005')
  const { document, KeyboardEvent } = dom.window

  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  pulsar(dom, '#confirmar-validacion')

  assert.equal(document.querySelector<HTMLElement>('#ventana-de-confirmacion')?.hidden, true)
  assert.deepEqual(recibidos, [])
  dom.window.close()
})

test('al abrirse, el foco va a "Cancelar"; al cerrarse, vuelve a "Marcar válido"', () => {
  // Nielsen 5: un Enter apurado no valida. Al cerrar, el asistente sigue donde estaba.
  const dom = abrirPanelConServidor(
    servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION }),
  )
  const { document } = dom.window
  const marcarValido = document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!
  marcarValido.focus()

  marcarValido.click()
  const alAbrir = document.activeElement?.id
  pulsar(dom, '#cancelar-validacion')
  const alCerrar = document.activeElement?.id

  assert.deepEqual({ alAbrir, alCerrar }, { alAbrir: 'cancelar-validacion', alCerrar: 'marcar-valido-00000005' })
  dom.window.close()
})

test('al recargar las listas, la ventana de confirmación se cierra y "Sí, validar el pago" ya no marca', () => {
  // Revisiones de H23 (31/12): con el teclado, "Actualizar" se alcanza con la ventana abierta.
  // Si no se cerrara, el aviso del servidor iría a una fila que ya no está en la página.
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      marcarComprobanteValido: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )
  pulsar(dom, '#marcar-valido-00000005')

  pulsar(dom, '#actualizar')
  pulsar(dom, '#confirmar-validacion')

  assert.equal(dom.window.document.querySelector<HTMLElement>('#ventana-de-confirmacion')?.hidden, true)
  assert.deepEqual(recibidos, [])
  dom.window.close()
})
