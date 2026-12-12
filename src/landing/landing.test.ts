import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

const LANDING = readFileSync(new URL('./index.html', import.meta.url), 'utf8')

function abrirLanding(): Document {
  return new JSDOM(LANDING).window.document
}

function textoVisible(elemento: Element | null | undefined): string | undefined {
  return elemento?.textContent?.replace(/\s+/g, ' ').trim()
}

// Los datos clave van en pares "título: valor" (por ejemplo, "Inicio: lunes 8 de...").
function datoClave(documento: Document, titulo: string): string | undefined {
  const termino = [...documento.querySelectorAll('dt')].find((dt) => textoVisible(dt) === titulo)
  return textoVisible(termino?.nextElementSibling)
}

test('muestra el nombre del taller y el inicio el 08/02/2027', () => {
  const documento = abrirLanding()

  assert.equal(textoVisible(documento.querySelector('h1')), 'Taller Trabajo de Investigación')
  assert.equal(datoClave(documento, 'Inicio'), 'Lunes 8 de febrero de 2027')
})

test('muestra el precio S/ 4,600 y las fechas de inscripción', () => {
  const documento = abrirLanding()

  assert.equal(datoClave(documento, 'Precio'), 'S/ 4,600')
  assert.equal(
    datoClave(documento, 'Inscripciones'),
    'Del lunes 21 de diciembre de 2026 al miércoles 3 de febrero de 2027',
  )
})
