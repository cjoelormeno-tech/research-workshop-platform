import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PDFDict, PDFDocument, PDFName } from 'pdf-lib'
import type { PDFPage } from 'pdf-lib'

import { unirDeclaracionYDocumento } from './declaracion-con-documento.ts'

type Medida = readonly [ancho: number, alto: number]

// En puntos (1/72 de pulgada), como mide las hojas un PDF. La DJ podría venir de Apps
// Script en tamaño carta; una cara del DNI mide 85,6 × 54 mm.
const HOJA_CARTA: Medida = [612, 792]
const CARA_DEL_DNI: Medida = [243, 153]

// Una foto ficticia de 40 × 30 píxeles, gris, en JPG. Se copia a un Uint8Array propio:
// pdf-lib lee las fotos desde el inicio de su memoria, y un Buffer chico de Node
// comparte la suya con otros.
const FOTO_JPG = bytesDe(

  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAeACgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD0iiiigAooooAKKKKACiiigAooooAKKKKAP//Z',
)

// La misma foto en PNG.
const FOTO_PNG = bytesDe(
  'iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQEAAAgDILV/sMWygp8PFKCT1Id5WcVisVgsFovFYrFYfLLwsAKUvwAPwQAAAABJRU5ErkJggg==',
)

function bytesDe(base64: string): Uint8Array {
  return new Uint8Array(Buffer.from(base64, 'base64'))
}

// Un PDF ficticio con una página de cada medida, cada una con un rectángulo dibujado.
async function pdfFicticio(...paginas: Medida[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  for (const [ancho, alto] of paginas) {
    pdf.addPage([ancho, alto]).drawRectangle({ x: 10, y: 10, width: ancho / 2, height: alto / 2 })
  }
  return pdf.save()
}

// Lo que se ve de cada hoja del PDF unido: su medida y cuántos dibujos traídos de otro
// archivo (páginas de un PDF o imágenes) lleva.
async function hojasDe(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes)
  return pdf.getPages().map((hoja) => ({
    medida: [Math.round(hoja.getWidth()), Math.round(hoja.getHeight())],
    dibujosTraidos: dibujosTraidos(hoja),
  }))
}

function dibujosTraidos(hoja: PDFPage): number {
  return hoja.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict)?.keys().length ?? 0
}

test('une la DJ y el documento de identidad en PDF: primero las hojas de la DJ y después el documento, en una hoja del mismo tamaño', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA, HOJA_CARTA)
  const documento = { formato: 'pdf', bytes: await pdfFicticio(CARA_DEL_DNI) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  assert.deepEqual(await hojasDe(unido), [
    { medida: [612, 792], dibujosTraidos: 0 },
    { medida: [612, 792], dibujosTraidos: 0 },
    { medida: [612, 792], dibujosTraidos: 1 },
  ])
})

test('el documento en PDF de dos páginas (una por cara) queda en una sola hoja', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const documento = { formato: 'pdf', bytes: await pdfFicticio(CARA_DEL_DNI, CARA_DEL_DNI) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  assert.deepEqual(await hojasDe(unido), [
    { medida: [612, 792], dibujosTraidos: 0 },
    { medida: [612, 792], dibujosTraidos: 2 },
  ])
})

test('un documento en PDF de más de dos páginas sigue en las hojas siguientes, de dos en dos', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const paginas = [CARA_DEL_DNI, CARA_DEL_DNI, CARA_DEL_DNI, CARA_DEL_DNI, CARA_DEL_DNI]
  const documento = { formato: 'pdf', bytes: await pdfFicticio(...paginas) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  assert.deepEqual(await hojasDe(unido), [
    { medida: [612, 792], dibujosTraidos: 0 },
    { medida: [612, 792], dibujosTraidos: 2 },
    { medida: [612, 792], dibujosTraidos: 2 },
    { medida: [612, 792], dibujosTraidos: 1 },
  ])
})

test('pone la foto del documento en JPG en la hoja que sigue a la DJ, del mismo tamaño', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)

  const unido = await unirDeclaracionYDocumento(declaracion, { formato: 'jpg', bytes: FOTO_JPG })

  assert.deepEqual(await hojasDe(unido), [
    { medida: [612, 792], dibujosTraidos: 0 },
    { medida: [612, 792], dibujosTraidos: 1 },
  ])
})

test('pone también la foto del documento en PNG', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)

  const unido = await unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: FOTO_PNG })

  assert.deepEqual(await hojasDe(unido), [
    { medida: [612, 792], dibujosTraidos: 0 },
    { medida: [612, 792], dibujosTraidos: 1 },
  ])
})
