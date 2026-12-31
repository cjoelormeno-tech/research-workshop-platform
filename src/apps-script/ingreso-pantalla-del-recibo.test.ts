// H22 en la página: el egresado sube sus documentos y, con los dos subidos, sigue a pedir su
// recibo en otra pantalla (Joel, 31/12: menos botones en cada pantalla).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  abrirPaginaConServidor,
  llegarALosDocumentos,
  servidorHastaLosDocumentos,
} from '../test/pagina-de-ingreso.ts'

test('al llegar a los documentos, la página muestra "Continuar" como botón principal y no muestra el recibo ni la descarga de la DJ', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())

  llegarALosDocumentos(dom)

  const { document } = dom.window
  const documentos = document.querySelector<HTMLElement>('#subir-documentos')
  const continuar = document.querySelector<HTMLButtonElement>('#continuar-al-recibo')
  assert.equal(documentos?.hidden, false)
  assert.equal(continuar?.closest('section'), documentos)
  assert.equal(continuar?.textContent?.trim(), 'Continuar')
  // Lo único relleno de rojo en la pantalla (Von Restorff).
  assert.deepEqual([...(documentos?.querySelectorAll('button.principal') ?? [])], [continuar])
  for (const id of ['formulario-de-recibo', 'formulario-de-descarga']) {
    const seccion = document.querySelector(`#${id}`)?.closest<HTMLElement>('section')
    assert.equal(seccion?.hidden, true, `${id} no debe verse`)
  }
  dom.window.close()
})
