// La página del panel de pagos (pagos.html, H9) abierta en jsdom, tal como va en el
// paquete, con un servidor en memoria en lugar de google.script.run.
import { JSDOM } from 'jsdom'

import { empaquetar } from '../empaquetado/empaquetar.ts'

const PAGINA_DEL_PANEL = (await empaquetar())['pagos.html']

export function abrirPanelConServidor(run: unknown) {
  return new JSDOM(PAGINA_DEL_PANEL, {
    runScripts: 'dangerously',
    beforeParse(window) {
      Object.assign(window, { google: { script: { run } } })
    },
  })
}

// H11: como el asistente, pulsa "Marcar válido" en la fila del documento.
export function marcarValido(dom: JSDOM, documento: string): void {
  dom.window.document.querySelector<HTMLButtonElement>(`#marcar-valido-${documento}`)!.click()
}
