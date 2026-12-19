// La página del panel de pagos (H9): lo que ve y hace el asistente de pagos.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { servidorEnMemoria, textoDe } from '../test/pagina-de-ingreso.ts'
import { abrirPanelConServidor } from '../test/pagina-del-panel.ts'

test('la página del panel muestra "Sin acceso" a una cuenta no autorizada', () => {
  const dom = abrirPanelConServidor(
    servidorEnMemoria({ abrirPanelDePagos: () => ({ autorizado: false, mensaje: 'Sin acceso' }) }),
  )

  assert.equal(textoDe(dom, 'mensaje-del-panel'), 'Sin acceso')
  assert.equal(dom.window.document.querySelector<HTMLElement>('#pendientes')?.hidden, true)
  dom.window.close()
})
