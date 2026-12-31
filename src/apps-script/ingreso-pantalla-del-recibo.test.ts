// H22 en la página: el egresado sube sus documentos y, con los dos subidos, sigue a pedir su
// recibo en otra pantalla (Joel, 31/12: menos botones en cada pantalla).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { elegirArchivo, esperarHasta } from '../test/archivos-en-la-pagina.ts'
import {
  abrirPaginaConServidor,
  aceptar,
  BIENVENIDA,
  confirmar,
  CONFIRMACION_CON_DJ,
  DECLARACION_ACEPTADA,
  ingresar,
  llegarALosDocumentos,
  pedirElRecibo,
  PREINSCRIPCION_CONFIRMADA,
  servidorEnMemoria,
  servidorHastaLosDocumentos,
  textoDe,
} from '../test/pagina-de-ingreso.ts'
import type { Responder } from '../test/pagina-de-ingreso.ts'

// Archivos ficticios, con los primeros bytes de cada formato.
const PDF_FICTICIO = [...Buffer.from('%PDF-1.7\ndocumento de identidad ficticio')]
const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]

function continuar(dom: JSDOM): void {
  dom.window.document.querySelector<HTMLButtonElement>('#continuar-al-recibo')!.click()
}

function seVe(dom: JSDOM, id: string): boolean {
  return dom.window.document.querySelector<HTMLElement>(`#${id}`)?.hidden === false
}

// Elige el archivo, pulsa su botón "Subir" y espera la respuesta del servidor.
async function subir(dom: JSDOM, cual: 'identidad' | 'firma', llamadas: () => number): Promise<void> {
  const antes = llamadas()
  if (cual === 'identidad') {
    elegirArchivo(dom, 'archivo-de-identidad', PDF_FICTICIO, 'dni.pdf', 'application/pdf')
  } else {
    elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')
  }
  dom.window.document.querySelector<HTMLFormElement>(`#formulario-de-${cual}`)!.requestSubmit()
  await esperarHasta(() => llamadas() === antes + 1)
}

// Un servidor que acepta cada archivo y cuenta cuántos recibió.
function servidorQueAceptaLosArchivos(respuesta: Responder = () => ({ subido: true, mensaje: 'Recibido.' })) {
  let llamadas = 0
  const run = servidorHastaLosDocumentos((datos) => {
    llamadas += 1
    return respuesta(datos)
  })
  return { run, llamadas: () => llamadas }
}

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

test('"Continuar" sin los dos documentos subidos dice cuáles faltan y no avanza, aunque estén elegidos', async () => {
  const conElDocumento = servidorQueAceptaLosArchivos()
  const conLaFirma = servidorQueAceptaLosArchivos()
  const paginas = [conElDocumento, conLaFirma, servidorQueAceptaLosArchivos()].map((servidor) => {
    const dom = abrirPaginaConServidor(servidor.run)
    llegarALosDocumentos(dom)
    return dom
  })
  const [soloElDocumento, soloLaFirma, ninguno] = paginas as [JSDOM, JSDOM, JSDOM]
  await subir(soloElDocumento, 'identidad', conElDocumento.llamadas)
  await subir(soloLaFirma, 'firma', conLaFirma.llamadas)
  // Como Joel el 31/12: eligió los dos archivos y no pulsó sus botones "Subir".
  elegirArchivo(ninguno, 'archivo-de-identidad', PDF_FICTICIO, 'dni.pdf', 'application/pdf')
  elegirArchivo(ninguno, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')

  for (const dom of paginas) continuar(dom)

  assert.deepEqual(
    paginas.map((dom) => textoDe(dom, 'mensaje-de-documentos')),
    [
      'Antes de pedir tu recibo, sube tu firma.',
      'Antes de pedir tu recibo, sube tu documento de identidad.',
      'Antes de pedir tu recibo, sube tu documento de identidad y tu firma.',
    ],
  )
  for (const dom of paginas) {
    assert.equal(seVe(dom, 'subir-documentos'), true)
    assert.equal(seVe(dom, 'pedir-recibo'), false)
    dom.window.close()
  }
})

test('un archivo que el servidor no aceptó no cuenta como subido', async () => {
  // Por ejemplo, un PDF que dice ser una imagen: el servidor lo rechaza y la página lo dice.
  const servidor = servidorQueAceptaLosArchivos(() => ({
    subido: false,
    mensaje: 'Sube tu firma como imagen PNG o JPG.',
  }))
  const dom = abrirPaginaConServidor(servidor.run)
  llegarALosDocumentos(dom)
  await subir(dom, 'firma', servidor.llamadas)

  continuar(dom)

  assert.equal(
    textoDe(dom, 'mensaje-de-documentos'),
    'Antes de pedir tu recibo, sube tu documento de identidad y tu firma.',
  )
  dom.window.close()
})

// Como en la página: llega a los documentos, sube los dos y pulsa "Continuar".
async function llegarAlRecibo(dom: JSDOM, servidor: { llamadas: () => number }) {
  llegarALosDocumentos(dom)
  await subir(dom, 'identidad', servidor.llamadas)
  await subir(dom, 'firma', servidor.llamadas)
  continuar(dom)
}

test('con los dos subidos, "Continuar" muestra "Pide tu recibo de pago" con la descarga de la DJ y el recibo, y oculta los documentos', async () => {
  const servidor = servidorQueAceptaLosArchivos()
  const dom = abrirPaginaConServidor(servidor.run)

  await llegarAlRecibo(dom, servidor)

  const { document } = dom.window
  const recibo = document.querySelector<HTMLElement>('#pedir-recibo')
  assert.equal(seVe(dom, 'subir-documentos'), false)
  assert.equal(recibo?.hidden, false)
  assert.equal(recibo?.querySelector('h2')?.textContent, 'Pide tu recibo de pago')
  assert.equal(
    recibo?.querySelector('#formulario-de-descarga button')?.textContent,
    'Descargar mi declaración jurada',
  )
  // La única acción que resalta en esta pantalla.
  assert.deepEqual(
    [...(recibo?.querySelectorAll('button.principal') ?? [])].map((boton) => boton.textContent),
    ['Documentación lista, emitir recibo'],
  )
  assert.equal(textoDe(dom, 'mensaje-de-documentos'), '')
  dom.window.close()
})

test('el enlace "Cambiar mi documento o mi firma" vuelve a los documentos', async () => {
  // Nielsen 3: antes de pedir el recibo, todavía puede reemplazar un archivo.
  const servidor = servidorQueAceptaLosArchivos()
  const dom = abrirPaginaConServidor(servidor.run)
  llegarALosDocumentos(dom)
  continuar(dom)
  await subir(dom, 'identidad', servidor.llamadas)
  await subir(dom, 'firma', servidor.llamadas)
  continuar(dom)
  const enlace = dom.window.document.querySelector<HTMLButtonElement>('#cambiar-documentos')

  enlace?.click()

  assert.equal(enlace?.closest('section')?.id, 'pedir-recibo')
  assert.equal(enlace?.textContent?.trim(), 'Cambiar mi documento o mi firma')
  assert.ok(enlace?.classList.contains('enlace'), 'es secundario: un enlace pequeño')
  assert.equal(seVe(dom, 'subir-documentos'), true)
  assert.equal(seVe(dom, 'pedir-recibo'), false)
  // Ya los subió: el aviso de antes no queda a la vista.
  assert.equal(textoDe(dom, 'mensaje-de-documentos'), '')
  continuar(dom)
  assert.equal(seVe(dom, 'pedir-recibo'), true, 'lo subido sigue contando')
  dom.window.close()
})

test('al confirmar la preinscripción, o si la sesión vence, la pantalla del recibo se oculta', async () => {
  const respuestas = [
    PREINSCRIPCION_CONFIRMADA,
    {
      confirmado: false,
      sesionVencida: true,
      mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
    },
  ]
  const paginas = await Promise.all(
    respuestas.map(async (respuesta) => {
      let llamadas = 0
      const dom = abrirPaginaConServidor(
        servidorEnMemoria({
          ingresarALaApp: () => BIENVENIDA,
          confirmarDatos: () => CONFIRMACION_CON_DJ,
          aceptarDeclaracion: () => DECLARACION_ACEPTADA,
          subirDocumento: () => {
            llamadas += 1
            return { subido: true, mensaje: 'Recibido.' }
          },
          confirmarPreinscripcion: () => respuesta,
        }),
      )
      await llegarAlRecibo(dom, { llamadas: () => llamadas })
      pedirElRecibo(dom)
      return dom
    }),
  )
  const [confirmada, vencida] = paginas as [JSDOM, JSDOM]

  assert.equal(seVe(confirmada, 'pedir-recibo'), false)
  assert.equal(seVe(confirmada, 'preinscripcion-confirmada'), true)
  assert.equal(seVe(vencida, 'pedir-recibo'), false)
  assert.equal(seVe(vencida, 'formulario-de-ingreso'), true)
  for (const dom of paginas) dom.window.close()
})

test('la siguiente persona en la misma computadora empieza sin documentos subidos', async () => {
  // Lo que subió quien usó la página antes no le abre a otro la pantalla del recibo.
  const servidor = servidorQueAceptaLosArchivos()
  const dom = abrirPaginaConServidor(servidor.run)
  llegarALosDocumentos(dom)
  continuar(dom)
  await subir(dom, 'identidad', servidor.llamadas)
  await subir(dom, 'firma', servidor.llamadas)

  ingresar(dom, '00000001', '16/03/1990')
  confirmar(dom)
  aceptar(dom, true)
  assert.equal(textoDe(dom, 'mensaje-de-documentos'), '', 'sin el aviso de la persona anterior')
  continuar(dom)

  assert.equal(seVe(dom, 'pedir-recibo'), false)
  assert.equal(
    textoDe(dom, 'mensaje-de-documentos'),
    'Antes de pedir tu recibo, sube tu documento de identidad y tu firma.',
  )
  dom.window.close()
})

test('al subir los dos documentos, el aviso "Antes de pedir tu recibo, ..." se quita sin volver a pulsar "Continuar"', async () => {
  // El caso de Joel (31/12): eligió los archivos, pulsó "Continuar" y después los subió.
  const servidor = servidorQueAceptaLosArchivos()
  const dom = abrirPaginaConServidor(servidor.run)
  llegarALosDocumentos(dom)
  continuar(dom)

  await subir(dom, 'identidad', servidor.llamadas)
  await subir(dom, 'firma', servidor.llamadas)

  assert.equal(textoDe(dom, 'mensaje-de-documentos'), '')
  dom.window.close()
})
