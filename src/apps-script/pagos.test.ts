// La página del panel de pagos (H9): lo que ve y hace el asistente de pagos.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { elegirArchivo, enBase64, esperarHasta } from '../test/archivos-en-la-pagina.ts'
import { servidorEnMemoria, servidorQueTarda, textoDe } from '../test/pagina-de-ingreso.ts'
import { abrirPanelConServidor } from '../test/pagina-del-panel.ts'

// Lo que responde abrirPanelDePagos a una cuenta de Pagos: las listas dadas, y vacías las
// demás.
function panelCon<Listas extends Record<string, unknown[]>>(listas: Listas) {
  const vacia: unknown[] = []
  return {
    autorizado: true,
    pendientes: vacia,
    conRecibo: vacia,
    enRevision: vacia,
    conDeuda: vacia,
    inscritos: vacia,
    ...listas,
  }
}

// Dos preinscritos ficticios que esperan su recibo.
const PANEL_CON_DOS_PENDIENTES = panelCon({
  pendientes: [
    {
      documento: '00000001',
      nombre: 'Egresado Uno Ficticio',
      preinscritoEl: '21 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
    },
    {
      documento: '00000002',
      nombre: 'Egresada Dos Ficticia',
      preinscritoEl: '22 de diciembre de 2026',
      comprobante: {
        tipo: 'factura',
        ruc: '20000000001',
        razonSocial: 'Empresa Ficticia S.A.C.',
        direccionFiscal: 'Av. Inventada 123, Lima',
      },
    },
  ],
})

// H11: un egresado ficticio con la captura de su pago en revisión.
const PANEL_CON_UNA_CAPTURA_EN_REVISION = panelCon({
  enRevision: [
    {
      documento: '00000005',
      nombre: 'Egresada Cinco Ficticia',
      preinscritoEl: '21 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
      numeroDeRecibo: 'B001-0000005',
      subidoEl: '22 de diciembre de 2026',
      idDelArchivo: 'id-de-la-captura-ficticia',
    },
  ],
})

const VALIDADO = 'El pago quedó validado: el egresado ya está inscrito.'
const AVISADO_PARA_OTRA_CAPTURA = 'Le avisamos al egresado para que suba otra captura.'

const PDF_DEL_RECIBO = [...Buffer.from('%PDF-1.7\nrecibo ficticio')]
const CAPTURA_DE_LA_DEUDA = [...Buffer.from('%PDF-1.7\ncaptura ficticia de SAP')]
const CAPTURA_DEL_PAGO = [...Buffer.from('\x89PNG\r\n\x1a\npago ficticio', 'latin1')]

// Las celdas de datos de cada fila de la tabla de esa sección, sin las de los formularios.
function filasDe(dom: JSDOM, seccion: string): string[][] {
  const filas = dom.window.document.querySelectorAll(`#${seccion} tbody tr`)
  return [...filas].map((fila) =>
    [...fila.querySelectorAll('td:not(.accion)')].map((celda) => celda.textContent ?? ''),
  )
}

// Las listas del panel que se ven: sin el atributo hidden.
function listasALaVista(dom: JSDOM): string[] {
  const secciones = dom.window.document.querySelectorAll<HTMLElement>('main section')
  return [...secciones].filter((seccion) => !seccion.hidden).map((seccion) => seccion.id)
}

function filtro(dom: JSDOM, texto: string): HTMLButtonElement {
  const botones = [...dom.window.document.querySelectorAll<HTMLButtonElement>('#filtros button')]
  const boton = botones.find((candidato) => candidato.textContent?.startsWith(texto))
  assert.ok(boton, `falta el filtro "${texto}"`)
  return boton
}

test('la página del panel muestra "Sin acceso" a una cuenta no autorizada', () => {
  const dom = abrirPanelConServidor(
    servidorEnMemoria({ abrirPanelDePagos: () => ({ autorizado: false, mensaje: 'Sin acceso' }) }),
  )

  assert.equal(textoDe(dom, 'mensaje-del-panel'), 'Sin acceso')
  assert.equal(dom.window.document.querySelector<HTMLElement>('#pendientes')?.hidden, true)
  dom.window.close()
})

test('"Sin acceso" dice qué cuenta usar y sugiere la ventana de incógnito; con acceso, esa ayuda no se ve', () => {
  // Con varias cuentas de Google abiertas, Google puede entregar otra en lugar de la de Pagos.
  const abrirCon = (respuesta: unknown) =>
    abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => respuesta }))
  const sinAcceso = abrirCon({ autorizado: false, mensaje: 'Sin acceso' })
  const conAcceso = abrirCon(PANEL_CON_DOS_PENDIENTES)
  const ayudaDe = (dom: JSDOM) =>
    dom.window.document.querySelector<HTMLElement>('#ayuda-sin-acceso')

  assert.equal(ayudaDe(sinAcceso)?.hidden, false)
  assert.match(textoDe(sinAcceso, 'ayuda-sin-acceso') ?? '', /cuenta de Pagos.*ventana de incógnito/s)
  assert.equal(ayudaDe(conAcceso)?.hidden, true)
  sinAcceso.window.close()
  conAcceso.window.close()
})

test('la página del panel lista a los pendientes y sube el recibo con su número', async () => {
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
      subirRecibo: (datos) => {
        recibidos.push(datos)
        return { subido: true, mensaje: 'El recibo quedó emitido.' }
      },
    }),
  )
  const { document } = dom.window

  assert.equal(document.querySelector<HTMLElement>('#pendientes')?.hidden, false)
  assert.deepEqual(filasDe(dom, 'pendientes'), [
    ['00000001', 'Egresado Uno Ficticio', '21 de diciembre de 2026', 'Boleta'],
    [
      '00000002',
      'Egresada Dos Ficticia',
      '22 de diciembre de 2026',
      'Factura\nRUC: 20000000001\nRazón social: Empresa Ficticia S.A.C.\n' +
        'Dirección fiscal: Av. Inventada 123, Lima',
    ],
  ])

  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000002')!.value = ' B001-0000001 '
  elegirArchivo(dom, 'archivo-del-recibo-00000002', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')
  document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000002')!.requestSubmit()
  await esperarHasta(() => recibidos.length === 1)

  // El número va tal cual: el servidor le quita los espacios. Estaba pendiente: sin recibo
  // vigente.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    {
      documento: '00000002',
      numeroDeRecibo: ' B001-0000001 ',
      contenido: enBase64(PDF_DEL_RECIBO),
      reciboVigente: '',
    },
  ])
  // H18: el mensaje queda arriba, con el nombre: el egresado ya pasó a otra lista.
  assert.equal(textoDe(dom, 'mensaje-del-panel'), 'Egresada Dos Ficticia: El recibo quedó emitido.')
  dom.window.close()
})

test('la página del panel muestra a quienes ya tienen recibo, con el número vigente, y deja reemplazarlo', async () => {
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          conRecibo: [
            {
              documento: '00000003',
              nombre: 'Egresada Tres Ficticia',
              preinscritoEl: '21 de diciembre de 2026',
              comprobante: { tipo: 'boleta' },
              numeroDeRecibo: 'B001-0000001',
            },
          ],
        }),
      subirRecibo: (datos) => {
        recibidos.push(datos)
        return { subido: true, mensaje: 'El recibo quedó emitido.' }
      },
    }),
  )
  const { document } = dom.window

  assert.equal(document.querySelector<HTMLElement>('#con-recibo')?.hidden, false)
  // H18: con la columna "Captura del pago".
  assert.deepEqual(filasDe(dom, 'con-recibo'), [
    ['00000003', 'Egresada Tres Ficticia', '21 de diciembre de 2026', 'Boleta', 'B001-0000001', 'Aún no la sube'],
  ])
  const formulario = document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000003')!
  assert.equal(formulario.querySelector('button')?.textContent, 'Reemplazar recibo')

  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000003')!.value = 'B001-0000002'
  elegirArchivo(dom, 'archivo-del-recibo-00000003', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')
  formulario.requestSubmit()
  await esperarHasta(() => recibidos.length === 1)

  // Con el número vigente que ve el asistente: si otro lo cambió, el servidor no reemplaza.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    {
      documento: '00000003',
      numeroDeRecibo: 'B001-0000002',
      contenido: enBase64(PDF_DEL_RECIBO),
      reciboVigente: 'B001-0000001',
    },
  ])
  dom.window.close()
})

test('los filtros por estado muestran solo esa lista y dicen cuántos hay en cada una', () => {
  // Joel (24/12, punto 4). Nielsen 7: flexibilidad para el que atiende muchos egresados.
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          pendientes: PANEL_CON_DOS_PENDIENTES.pendientes,
          enRevision: PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision,
        }),
    }),
  )
  const { document } = dom.window
  const textos = [...document.querySelectorAll('#filtros button')].map((boton) => boton.textContent)
  const alAbrir = listasALaVista(dom)

  filtro(dom, 'Comprobante en revisión').click()
  const enRevision = listasALaVista(dom)
  const elegido = filtro(dom, 'Comprobante en revisión').getAttribute('aria-pressed')
  filtro(dom, 'Todos').click()

  assert.deepEqual(textos, [
    'Todos (3)',
    'Esperan su recibo (2)',
    'Con recibo emitido (0)',
    'Comprobante en revisión (1)',
    'Con deuda (0)',
    'Inscritos (0)',
  ])
  const todas = ['pendientes', 'con-recibo', 'en-revision', 'con-deuda', 'inscritos']
  assert.deepEqual({ alAbrir, enRevision, elegido }, { alAbrir: todas, enRevision: ['en-revision'], elegido: 'true' })
  assert.deepEqual(listasALaVista(dom), todas)
  assert.equal(filtro(dom, 'Comprobante en revisión').getAttribute('aria-pressed'), 'false')
  dom.window.close()
})

test('el filtro elegido se distingue de los demás sin usar el rojo de las acciones principales', () => {
  // Nielsen 1: se ve qué lista está a la vista. Von Restorff: el rojo queda para las acciones.
  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { getComputedStyle } = dom.window

  filtro(dom, 'Esperan su recibo').click()

  const elegido = getComputedStyle(filtro(dom, 'Esperan su recibo'))
  const otro = getComputedStyle(filtro(dom, 'Todos'))
  assert.notEqual(elegido.backgroundColor, otro.backgroundColor)
  assert.notEqual(elegido.backgroundColor, 'rgb(188, 23, 20)')
  assert.deepEqual([elegido.backgroundColor, elegido.color], ['rgb(31, 31, 31)', 'rgb(255, 255, 255)'])
  dom.window.close()
})

test('el panel usa la paleta del proyecto (texto #1f1f1f, fondo #f6f3f2), sin los azules de H9', () => {
  // Guía de diseño de USMP Virtual: los colores de la marca, los mismos de la app del egresado.
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      marcarComprobanteValido: () => ({ marcado: true, mensaje: VALIDADO }),
    }),
  )
  const { document, getComputedStyle } = dom.window
  document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!.click()

  const cuerpo = getComputedStyle(document.body)
  const mensaje = getComputedStyle(document.querySelector('#mensaje-del-panel')!)
  assert.deepEqual(
    { texto: cuerpo.color, fondo: cuerpo.backgroundColor, mensaje: mensaje.backgroundColor },
    { texto: 'rgb(31, 31, 31)', fondo: 'rgb(246, 243, 242)', mensaje: 'rgb(246, 243, 242)' },
  )
  dom.window.close()
})

test('una lista vacía dice que no hay egresados en ella, en lugar de quedar solo con los títulos de la tabla', () => {
  // Guía de diseño: cada pantalla tiene su estado vacío.
  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { document } = dom.window
  const seVe = (selector: string) => {
    const elemento = document.querySelector<HTMLElement>(selector)
    assert.ok(elemento, `falta ${selector}`)
    return !elemento.hidden
  }

  assert.deepEqual(
    {
      vacia: [seVe('#en-revision .lista-vacia'), seVe('#en-revision table')],
      conEgresados: [seVe('#pendientes .lista-vacia'), seVe('#pendientes table')],
    },
    { vacia: [true, false], conEgresados: [false, true] },
  )
  assert.equal(document.querySelector('#en-revision .lista-vacia')?.textContent, 'No hay egresados en esta lista.')
  dom.window.close()
})

test('en celular, cada tabla se desplaza de lado dentro de su lista y la página no se sale de la pantalla', () => {
  // Mobile first: sin la etiqueta viewport, el celular dibuja la página a 980 px y la achica.
  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { document, getComputedStyle } = dom.window
  const tablas = [...document.querySelectorAll('main section table')]

  const contenedores = tablas.map((tabla) => {
    const contenedor = tabla.parentElement!
    return [contenedor.closest('section')?.id, getComputedStyle(contenedor).overflowX]
  })

  assert.equal(
    document.querySelector('meta[name="viewport"]')?.getAttribute('content'),
    'width=device-width, initial-scale=1',
  )
  assert.deepEqual(contenedores, [
    ['pendientes', 'auto'],
    ['con-recibo', 'auto'],
    ['en-revision', 'auto'],
    ['con-deuda', 'auto'],
    ['inscritos', 'auto'],
  ])
  dom.window.close()
})

test('el panel usa la letra Poppins incrustada, también en los botones', async () => {
  // H18b: la misma letra de la app del egresado y de la landing, dentro de la página.
  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { document, getComputedStyle } = dom.window

  const estilos = [...document.querySelectorAll('style')].map((estilo) => estilo.textContent).join('\n')
  for (const peso of [400, 700]) {
    const ruta = new URL(`../landing/fuentes/poppins-latin-${peso}-normal.woff2`, import.meta.url)
    const letra = (await readFile(ruta)).toString('base64')
    assert.ok(estilos.includes(`url(data:font/woff2;base64,${letra})`), `falta Poppins ${peso}`)
  }
  assert.match(getComputedStyle(document.body).fontFamily, /^Poppins,/)
  // Los navegadores no heredan la letra en los botones ni en los campos: la regla debe
  // pedirlo (jsdom sí la hereda, así que se revisa la regla y no el estilo calculado).
  const reglas = [...document.styleSheets].flatMap((hoja) => [...hoja.cssRules]) as CSSStyleRule[]
  const conLaLetraHeredada = reglas
    .filter((regla) => regla.style?.fontFamily === 'inherit')
    .map((regla) => regla.selectorText.replace(/\s+/g, ' '))
  assert.deepEqual(conLaLetraHeredada, ['input, select', 'button'])
  dom.window.close()
})

test('la cabecera del panel muestra el logo blanco de USMP Virtual sobre la franja roja', async () => {
  // H18b: como la app del egresado y la landing. Va dentro de la página: Apps Script no
  // sirve imágenes sueltas.
  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { document, getComputedStyle } = dom.window
  const ruta = new URL('../landing/imagenes/logo-usmp-virtual-blanco.png', import.meta.url)
  const logoDeLaLanding = (await readFile(ruta)).toString('base64')

  const logo = document.querySelector<HTMLImageElement>('header img')
  assert.ok(logo, 'falta el logo en la cabecera')
  assert.equal(logo.src, `data:image/png;base64,${logoDeLaLanding}`)
  assert.equal(logo.alt, 'USMP Virtual')
  assert.equal(getComputedStyle(logo.closest('header')!).backgroundColor, 'rgb(188, 23, 20)')
  dom.window.close()
})

test('"Actualizar" vuelve a pedir las listas al servidor y conserva el filtro elegido', () => {
  // Joel (24/12, punto 4): ver lo que subieron los egresados sin recargar la página.
  const [enRevision] = PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision
  let pedidos = 0
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => {
        pedidos++
        const otra = { ...enRevision, documento: '00000007', nombre: 'Egresado Siete Ficticio' }
        return panelCon({ enRevision: pedidos === 1 ? [enRevision] : [enRevision, otra] })
      },
    }),
  )
  const { document } = dom.window
  filtro(dom, 'Comprobante en revisión').click()

  document.querySelector<HTMLButtonElement>('#actualizar')!.click()

  assert.equal(pedidos, 2)
  assert.deepEqual(listasALaVista(dom), ['en-revision'])
  assert.equal(filasDe(dom, 'en-revision').length, 2)
  assert.equal(filtro(dom, 'Comprobante en revisión').textContent, 'Comprobante en revisión (2)')
  assert.equal(filtro(dom, 'Comprobante en revisión').getAttribute('aria-pressed'), 'true')
  dom.window.close()
})

test('si la fecha del rechazo llegó vacía (celda dañada), el panel dice igual "Comprobante rechazado" y el motivo', () => {
  // La fecha vacía no debe confundirse con "Aún no la sube".
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          conRecibo: [
            {
              documento: '00000003',
              nombre: 'Egresado Tres Ficticio',
              preinscritoEl: '21 de diciembre de 2026',
              comprobante: { tipo: 'boleta' },
              numeroDeRecibo: 'B001-0000003',
              rechazadoEl: '',
              motivoDelRechazo: 'Monto incompleto',
            },
          ],
        }),
    }),
  )

  assert.deepEqual(
    filasDe(dom, 'con-recibo').map((fila) => fila[5]),
    ['Comprobante rechazado\nMotivo: Monto incompleto'],
  )
  dom.window.close()
})

test('en "Con recibo emitido", el egresado con la captura rechazada muestra "Comprobante rechazado", la fecha y el motivo', () => {
  // Joel (24/12, punto 5): hasta que suba otra captura.
  const conRecibo = {
    documento: '00000003',
    nombre: 'Egresado Tres Ficticio',
    preinscritoEl: '21 de diciembre de 2026',
    comprobante: { tipo: 'boleta' },
    numeroDeRecibo: 'B001-0000003',
  }
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          conRecibo: [
            {
              ...conRecibo,
              rechazadoEl: '22 de diciembre de 2026',
              motivoDelRechazo: 'La captura no muestra el monto',
            },
            { ...conRecibo, documento: '00000004', nombre: 'Egresada Cuatro Ficticia' },
          ],
        }),
    }),
  )

  const titulos = [...dom.window.document.querySelectorAll('#con-recibo th')].map((titulo) => titulo.textContent)
  assert.deepEqual(titulos.slice(4, 6), ['Recibo vigente', 'Captura del pago'])
  assert.deepEqual(
    filasDe(dom, 'con-recibo').map((fila) => fila[5]),
    [
      'Comprobante rechazado el 22 de diciembre de 2026\nMotivo: La captura no muestra el monto',
      'Aún no la sube',
    ],
  )
  dom.window.close()
})

test('la página del panel muestra la lista "Comprobante en revisión", con el número del recibo y sin el formulario para reemplazarlo', () => {
  // H10 (Joel, 19/12, P13): con el comprobante subido, el recibo ya no se reemplaza.
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          enRevision: [
            {
              documento: '00000005',
              nombre: 'Egresada Cinco Ficticia',
              preinscritoEl: '21 de diciembre de 2026',
              comprobante: { tipo: 'boleta' },
              numeroDeRecibo: 'B001-0000005',
              subidoEl: '22 de diciembre de 2026',
            },
          ],
        }),
    }),
  )
  const { document } = dom.window

  assert.equal(document.querySelector<HTMLElement>('#en-revision')?.hidden, false)
  assert.equal(document.querySelector('#en-revision h2')?.textContent, 'Comprobante en revisión')
  assert.deepEqual(filasDe(dom, 'en-revision'), [
    [
      '00000005',
      'Egresada Cinco Ficticia',
      '21 de diciembre de 2026',
      'Boleta',
      'B001-0000005',
      '22 de diciembre de 2026',
    ],
  ])
  // H11 agrega el formulario de "no válido"; el del recibo sigue sin aparecer.
  assert.equal(document.querySelector('#formulario-del-recibo-00000005'), null)
  assert.equal(document.querySelector('#en-revision input[type="file"]'), null)
  dom.window.close()
})

test('la página del panel muestra la fecha de subida en "Comprobante en revisión"', () => {
  // H11: la lista va de la captura más antigua a la más reciente.
  const dom = abrirPanelConServidor(
    servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION }),
  )

  assert.deepEqual(filasDe(dom, 'en-revision'), [
    [
      '00000005',
      'Egresada Cinco Ficticia',
      '21 de diciembre de 2026',
      'Boleta',
      'B001-0000005',
      '22 de diciembre de 2026',
    ],
  ])
  dom.window.close()
})

test('la página del panel muestra "Ver captura" y la captura como imagen', async () => {
  // H11: el servidor lee la captura, así Pagos no necesita acceso a la carpeta privada.
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      verComprobanteDePago: (datos) => {
        recibidos.push(datos)
        return { visto: true, tipo: 'image/png', contenido: enBase64(CAPTURA_DEL_PAGO) }
      },
    }),
  )
  const { document } = dom.window
  const boton = document.querySelector<HTMLButtonElement>('#ver-captura-00000005')!
  assert.equal(boton.textContent, 'Ver captura')

  boton.click()
  await esperarHasta(() => recibidos.length === 1)

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [{ documento: '00000005' }])
  const imagen = document.querySelector<HTMLImageElement>('#en-revision img')
  assert.equal(imagen?.getAttribute('src'), `data:image/png;base64,${enBase64(CAPTURA_DEL_PAGO)}`)
  assert.equal(imagen?.alt, 'Captura del pago')
  dom.window.close()
})

// El panel con la captura de 00000005 ya traída del servidor.
function panelConLaCapturaALaVista(): JSDOM {
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      verComprobanteDePago: () => ({ visto: true, tipo: 'image/png', contenido: enBase64(CAPTURA_DEL_PAGO) }),
    }),
  )
  dom.window.document.querySelector<HTMLButtonElement>('#ver-captura-00000005')!.click()
  return dom
}

test('la captura se ve en miniatura con cursor de lupa y, al hacer clic, se abre grande en una ventana centrada', () => {
  // Joel (24/12, punto 8). Ley de Jakob: el patrón conocido de las galerías de fotos.
  const dom = panelConLaCapturaALaVista()
  const { document } = dom.window
  const miniatura = document.querySelector<HTMLButtonElement>('#en-revision .miniatura')
  assert.ok(miniatura, 'falta la miniatura de la captura')
  const ventana = document.querySelector<HTMLElement>('#ventana-de-la-captura')
  assert.ok(ventana, 'falta la ventana de la captura')
  const cerradaAlInicio = ventana.hidden

  miniatura.click()

  const estilo = dom.window.getComputedStyle(miniatura)
  const estiloDeLaVentana = dom.window.getComputedStyle(ventana)
  assert.equal(estilo.cursor, 'zoom-in')
  // Con varias capturas en revisión, el lector de pantalla dice de quién es cada una.
  assert.equal(miniatura.getAttribute('aria-label'), 'Ver en grande la captura de Egresada Cinco Ficticia')
  assert.deepEqual(
    { cerradaAlInicio, abierta: !ventana.hidden, rol: ventana.getAttribute('role'), modal: ventana.getAttribute('aria-modal') },
    { cerradaAlInicio: true, abierta: true, rol: 'dialog', modal: 'true' },
  )
  assert.deepEqual(
    [estiloDeLaVentana.position, estiloDeLaVentana.alignItems, estiloDeLaVentana.justifyContent],
    ['fixed', 'center', 'center'],
  )
  const grande = ventana.querySelector('img')
  assert.equal(grande?.getAttribute('src'), `data:image/png;base64,${enBase64(CAPTURA_DEL_PAGO)}`)
  assert.equal(grande?.getAttribute('alt'), 'Captura del pago de Egresada Cinco Ficticia')
  dom.window.close()
})

test('la ventana de la captura se cierra con "Cerrar" o con Escape', () => {
  // Nielsen 3: control y libertad. El foco va a "Cerrar" al abrir y vuelve a la miniatura.
  const dom = panelConLaCapturaALaVista()
  const { document, KeyboardEvent } = dom.window
  const miniatura = document.querySelector<HTMLButtonElement>('#en-revision .miniatura')!
  const ventana = document.querySelector<HTMLElement>('#ventana-de-la-captura')!
  const cerrar = document.querySelector<HTMLButtonElement>('#cerrar-la-captura')
  assert.ok(cerrar, 'falta el botón "Cerrar" de la ventana')

  miniatura.click()
  const focoAlAbrir = document.activeElement?.id
  cerrar.click()
  const conCerrar = { cerrada: ventana.hidden, foco: document.activeElement === miniatura }
  miniatura.click()
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  const conEscape = { cerrada: ventana.hidden, foco: document.activeElement === miniatura }

  assert.equal(cerrar.textContent, 'Cerrar')
  assert.deepEqual(
    { focoAlAbrir, conCerrar, conEscape },
    {
      focoAlAbrir: 'cerrar-la-captura',
      conCerrar: { cerrada: true, foco: true },
      conEscape: { cerrada: true, foco: true },
    },
  )
  dom.window.close()
})

test('al recargar las listas, la ventana de la captura se cierra', () => {
  // La miniatura que la abrió ya no existe: el foco no tendría adónde volver.
  const dom = panelConLaCapturaALaVista()
  const { document, KeyboardEvent } = dom.window
  document.querySelector<HTMLButtonElement>('#en-revision .miniatura')!.click()
  // Con el teclado, "Actualizar" se alcanza con la ventana abierta (sin inert).
  document.querySelector<HTMLButtonElement>('#actualizar')!.click()

  assert.equal(document.querySelector<HTMLElement>('#ventana-de-la-captura')?.hidden, true)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(document.querySelector<HTMLElement>('#ventana-de-la-captura')?.hidden, true)
  dom.window.close()
})

test('si la captura no se puede ver (ya revisada, no es una imagen o sin conexión), la página lo dice', async () => {
  const yaRevisada = 'Ese egresado ya no tiene una captura en revisión. Vuelve a cargar la página.'
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
      verComprobanteDePago: () => ({ visto: false, mensaje: yaRevisada }),
    }),
  )
  dom.window.document.querySelector<HTMLButtonElement>('#ver-captura-00000005')!.click()
  await esperarHasta(() => textoDe(dom, 'mensaje-de-la-captura-00000005') !== '')

  assert.equal(textoDe(dom, 'mensaje-de-la-captura-00000005'), yaRevisada)
  assert.equal(dom.window.document.querySelector('#en-revision img'), null)
  dom.window.close()

  const servidor = servidorQueTarda('verComprobanteDePago', {
    abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
  })
  const sinConexion = abrirPanelConServidor(servidor.run)
  sinConexion.window.document.querySelector<HTMLButtonElement>('#ver-captura-00000005')!.click()
  await esperarHasta(() => servidor.llamadas.length === 1)

  servidor.llamadas[0]?.fallar(new Error('Sin conexión'))

  assert.equal(
    textoDe(sinConexion, 'mensaje-de-la-captura-00000005'),
    'No pudimos traer la captura. Revisa tu conexión e inténtalo de nuevo.',
  )
  sinConexion.window.close()
})

test('al ver la captura después de un fallo, la página quita el aviso de error', () => {
  const servidor = servidorQueTarda('verComprobanteDePago', {
    abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const boton = dom.window.document.querySelector<HTMLButtonElement>('#ver-captura-00000005')!
  boton.click()
  servidor.llamadas[0]?.fallar(new Error('Sin conexión'))

  boton.click()
  servidor.llamadas[1]?.responder({
    visto: true,
    tipo: 'image/png',
    contenido: enBase64(CAPTURA_DEL_PAGO),
  })

  assert.equal(textoDe(dom, 'mensaje-de-la-captura-00000005'), '')
  assert.notEqual(dom.window.document.querySelector('#en-revision img'), null)
  dom.window.close()
})

test('la página del panel deja marcar válida la captura que vio el asistente', async () => {
  // H11: con el ID de la captura, el servidor no marca otra que haya llegado mientras tanto.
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
  const boton = dom.window.document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!
  assert.equal(boton.textContent, 'Marcar válido')

  boton.click()
  await esperarHasta(() => recibidos.length === 1)

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { documento: '00000005', idDelArchivo: 'id-de-la-captura-ficticia' },
  ])
  assert.equal(textoDe(dom, 'mensaje-del-panel'), `Egresada Cinco Ficticia: ${VALIDADO}`)
  dom.window.close()
})

test('mientras marca válido, el botón queda desactivado, y si el servidor falla la página lo dice', () => {
  // Un doble clic enviaría dos correos T3 al egresado.
  const servidor = servidorQueTarda('marcarComprobanteValido', {
    abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const boton = dom.window.document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!

  boton.click()
  boton.click()

  assert.equal(boton.disabled, true)
  assert.equal(servidor.llamadas.length, 1)
  servidor.llamadas[0]?.fallar(new Error('Sin conexión'))
  assert.equal(
    textoDe(dom, 'mensaje-de-la-revision-00000005'),
    'No pudimos marcar la captura. Revisa tu conexión e inténtalo de nuevo.',
  )
  assert.equal(boton.disabled, false)
  dom.window.close()
})

test('si no pudo marcarla (por ejemplo, el correo no salió), el botón vuelve a funcionar', () => {
  // El asistente lo intenta de nuevo en unos minutos, sin recargar la página.
  const servidor = servidorQueTarda('marcarComprobanteValido', {
    abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const boton = dom.window.document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!
  const sinCorreo = 'No pudimos enviar el correo al egresado. Inténtalo de nuevo en unos minutos.'

  boton.click()
  servidor.llamadas[0]?.responder({ marcado: false, mensaje: sinCorreo })

  assert.equal(textoDe(dom, 'mensaje-de-la-revision-00000005'), sinCorreo)
  assert.equal(boton.disabled, false)
  dom.window.close()
})

test('la página del panel deja marcar no válida la captura con la lista de motivos (y el texto de "Otro")', async () => {
  // Joel (19/12, P21): los motivos de la lista, y "Otro" con texto libre.
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      // Marcada no válida, vuelve a "Con recibo emitido".
      abrirPanelDePagos: () =>
        recibidos.length === 0
          ? PANEL_CON_UNA_CAPTURA_EN_REVISION
          : panelCon({ conRecibo: PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision }),
      marcarComprobanteNoValido: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: AVISADO_PARA_OTRA_CAPTURA }
      },
    }),
  )
  const { document } = dom.window
  const motivo = document.querySelector<HTMLSelectElement>('#motivo-00000005')!
  assert.deepEqual(
    [...motivo.options].map((opcion) => [opcion.value, opcion.textContent]),
    [
      ['', 'Elige el motivo'],
      ['monto incompleto', 'Monto incompleto'],
      ['pago no encontrado en SAP', 'Pago no encontrado en SAP'],
      ['archivo ilegible', 'Archivo ilegible'],
      ['no corresponde al recibo', 'No corresponde al recibo'],
      ['otro', 'Otro'],
    ],
  )
  const detalle = document.querySelector<HTMLInputElement>('#detalle-del-motivo-00000005')!
  assert.equal(detalle.maxLength, 200)
  const formulario = document.querySelector<HTMLFormElement>('#formulario-no-valido-00000005')!
  assert.equal(formulario.querySelector('button')?.textContent, 'Marcar no válido')

  motivo.value = 'otro'
  detalle.value = 'El depósito es de otra persona'
  formulario.requestSubmit()
  await esperarHasta(() => recibidos.length === 1)

  // El servidor revisa el motivo y le quita los espacios al texto.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    {
      documento: '00000005',
      idDelArchivo: 'id-de-la-captura-ficticia',
      motivo: 'otro',
      detalle: 'El depósito es de otra persona',
    },
  ])
  assert.equal(textoDe(dom, 'mensaje-del-panel'), `Egresada Cinco Ficticia: ${AVISADO_PARA_OTRA_CAPTURA}`)
  dom.window.close()
})

test('mientras marca no válido, el botón queda desactivado; si no pudo o el servidor falla, la página lo dice y el botón vuelve a funcionar', () => {
  // Un doble clic enviaría dos correos al egresado.
  const servidor = servidorQueTarda('marcarComprobanteNoValido', {
    abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const { document } = dom.window
  const formulario = document.querySelector<HTMLFormElement>('#formulario-no-valido-00000005')!
  const boton = formulario.querySelector('button')!
  document.querySelector<HTMLSelectElement>('#motivo-00000005')!.value = 'archivo ilegible'

  formulario.requestSubmit()
  formulario.requestSubmit()

  assert.equal(boton.disabled, true)
  assert.equal(servidor.llamadas.length, 1)
  const sinCorreo = 'No pudimos enviar el correo al egresado. Inténtalo de nuevo en unos minutos.'
  servidor.llamadas[0]?.responder({ marcado: false, mensaje: sinCorreo })
  assert.equal(textoDe(dom, 'mensaje-de-la-revision-00000005'), sinCorreo)
  assert.equal(boton.disabled, false)

  formulario.requestSubmit()
  servidor.llamadas[1]?.fallar(new Error('Sin conexión'))
  assert.equal(
    textoDe(dom, 'mensaje-de-la-revision-00000005'),
    'No pudimos marcar la captura. Revisa tu conexión e inténtalo de nuevo.',
  )
  assert.equal(boton.disabled, false)
  dom.window.close()
})

test('la página del panel lista a los inscritos, sin formulario', () => {
  // H11: Pagos validó su pago; ya no hay nada que hacer con ellos en el panel.
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          inscritos: [
            {
              documento: '00000006',
              nombre: 'Egresado Seis Ficticio',
              preinscritoEl: '21 de diciembre de 2026',
              comprobante: { tipo: 'boleta' },
              numeroDeRecibo: 'B001-0000006',
              validadoEl: '22 de diciembre de 2026',
            },
          ],
        }),
    }),
  )
  const { document } = dom.window

  assert.equal(document.querySelector<HTMLElement>('#inscritos')?.hidden, false)
  assert.equal(document.querySelector('#inscritos h2')?.textContent, 'Inscritos')
  // H18: con la fecha de la validación ("Validado el").
  assert.deepEqual(filasDe(dom, 'inscritos'), [
    ['00000006', 'Egresado Seis Ficticio', '21 de diciembre de 2026', 'Boleta', 'B001-0000006', '22 de diciembre de 2026'],
  ])
  assert.equal(document.querySelector('#inscritos form'), null)
  assert.equal(document.querySelector('#inscritos button'), null)
  dom.window.close()
})

test('en "Inscritos", la columna "Validado el" muestra la fecha, y el mensaje de "Marcar válido" queda arriba con el nombre del egresado', () => {
  // Joel (24/12, punto 7): la columna "Aviso" salía vacía al recargar la página.
  let validado = false
  const inscrito = {
    documento: '00000005',
    nombre: 'Egresada Cinco Ficticia',
    preinscritoEl: '21 de diciembre de 2026',
    comprobante: { tipo: 'boleta' },
    numeroDeRecibo: 'B001-0000005',
    validadoEl: '23 de diciembre de 2026',
  }
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          enRevision: validado ? [] : PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision,
          inscritos: validado ? [inscrito] : [],
        }),
      marcarComprobanteValido: () => {
        validado = true
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )
  const { document } = dom.window

  document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!.click()

  const titulos = [...document.querySelectorAll('#inscritos th')].map((titulo) => titulo.textContent)
  assert.equal(titulos.at(-1), 'Validado el')
  assert.deepEqual(filasDe(dom, 'inscritos'), [
    ['00000005', 'Egresada Cinco Ficticia', '21 de diciembre de 2026', 'Boleta', 'B001-0000005', '23 de diciembre de 2026'],
  ])
  assert.equal(textoDe(dom, 'mensaje-del-panel'), `Egresada Cinco Ficticia: ${VALIDADO}`)
  dom.window.close()
})

function seVeProcesando(dom: JSDOM): boolean {
  const aviso = dom.window.document.querySelector<HTMLElement>('#procesando')
  assert.ok(aviso, 'falta el aviso de "procesando"')
  return !aviso.hidden
}

test('cada botón del panel muestra el aviso de "procesando" hasta que responde el servidor, también si falla la conexión', () => {
  // Joel (24/12, punto 3). Nielsen 1: visibilidad del estado del sistema.
  const marcar = servidorQueTarda('marcarComprobanteValido', {
    abrirPanelDePagos: () => PANEL_CON_UNA_CAPTURA_EN_REVISION,
  })
  const dom = abrirPanelConServidor(marcar.run)
  const { document } = dom.window
  const boton = document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!
  const antes = seVeProcesando(dom)

  boton.click()
  const alMarcar = seVeProcesando(dom)
  const texto = document.querySelector('#procesando')?.textContent?.trim()
  const rol = document.querySelector('#procesando')?.getAttribute('role')
  marcar.llamadas[0]?.responder({ marcado: false, mensaje: 'Otro asistente ya revisó esta captura.' })
  const alResponder = seVeProcesando(dom)
  boton.click()
  marcar.llamadas[1]?.fallar(new Error('Sin conexión'))
  const alFallar = seVeProcesando(dom)

  assert.deepEqual(
    { antes, alMarcar, texto, rol, alResponder, alFallar },
    { antes: false, alMarcar: true, texto: 'Procesando…', rol: 'status', alResponder: false, alFallar: false },
  )
  dom.window.close()

  // También al abrir el panel y con "Actualizar".
  const listas = servidorQueTarda('abrirPanelDePagos')
  const panel = abrirPanelConServidor(listas.run)
  const alAbrir = seVeProcesando(panel)
  listas.llamadas[0]?.responder(PANEL_CON_DOS_PENDIENTES)
  const abierto = seVeProcesando(panel)
  panel.window.document.querySelector<HTMLButtonElement>('#actualizar')!.click()
  const alActualizar = seVeProcesando(panel)
  listas.llamadas[1]?.fallar(new Error('Sin conexión'))

  assert.deepEqual({ alAbrir, abierto, alActualizar }, { alAbrir: true, abierto: false, alActualizar: true })
  assert.equal(seVeProcesando(panel), false)
  panel.window.close()
})

test('en el panel solo "Subir recibo" y "Marcar válido" van en rojo; las demás acciones son secundarias', () => {
  // Von Restorff: lo que avanza la inscripción resalta; si todo resalta, nada resalta.
  const [pendiente] = PANEL_CON_DOS_PENDIENTES.pendientes
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          pendientes: [pendiente],
          conRecibo: [{ ...pendiente, documento: '00000003', numeroDeRecibo: 'B001-0000003' }],
          enRevision: PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision,
          conDeuda: [{ ...pendiente, documento: '00000004' }],
        }),
    }),
  )
  const { document, getComputedStyle } = dom.window
  const ROJO = 'rgb(188, 23, 20)'
  const BLANCO = 'rgb(255, 255, 255)'
  const acciones = [...document.querySelectorAll<HTMLButtonElement>('main section button, #actualizar')]
  const texto = (boton: HTMLButtonElement) => boton.textContent ?? ''

  const enRojo = acciones.filter((boton) => getComputedStyle(boton).backgroundColor === ROJO).map(texto)
  const secundarias = acciones.filter((boton) => getComputedStyle(boton).backgroundColor !== ROJO)

  assert.deepEqual(enRojo, ['Subir recibo', 'Marcar válido'])
  assert.deepEqual(secundarias.map(texto).sort(), [
    'Actualizar',
    'Marcar con deuda',
    'Marcar no válido',
    'Marcar sin deuda',
    'Reemplazar recibo',
    'Ver captura',
  ])
  for (const boton of secundarias) {
    const estilo = getComputedStyle(boton)
    assert.deepEqual([texto(boton), estilo.backgroundColor, estilo.color], [texto(boton), BLANCO, ROJO])
  }
  dom.window.close()
})

test('el aviso de "procesando" sigue a la vista mientras quede una llamada en curso', () => {
  // Con el teclado, Enter dos veces en "Actualizar" cruza dos llamadas.
  const listas = servidorQueTarda('abrirPanelDePagos')
  const dom = abrirPanelConServidor(listas.run)
  listas.llamadas[0]?.responder(PANEL_CON_DOS_PENDIENTES)
  const actualizar = dom.window.document.querySelector<HTMLButtonElement>('#actualizar')!

  actualizar.click()
  actualizar.click()
  listas.llamadas[1]?.responder(PANEL_CON_DOS_PENDIENTES)
  const conUnaEnCurso = seVeProcesando(dom)
  listas.llamadas[2]?.fallar(new Error('Sin conexión'))

  assert.equal(conUnaEnCurso, true)
  assert.equal(seVeProcesando(dom), false)
  dom.window.close()
})

test('si el panel no abre, también sugiere la ventana de incógnito; si falla "Actualizar", no', () => {
  const listas = servidorQueTarda('abrirPanelDePagos')
  const queNoAbre = abrirPanelConServidor(listas.run)
  const queAbrio = abrirPanelConServidor(listas.run)
  const ayudaOculta = (dom: JSDOM) =>
    dom.window.document.querySelector<HTMLElement>('#ayuda-sin-acceso')?.hidden
  const error = new Error('Sin conexión')

  listas.llamadas[0]?.fallar(error)
  listas.llamadas[1]?.responder(PANEL_CON_DOS_PENDIENTES)
  queAbrio.window.document.querySelector<HTMLButtonElement>('#actualizar')!.click()
  listas.llamadas[2]?.fallar(error)

  // La página puede cargar y fallar la llamada: revisar la conexión no basta.
  assert.equal(ayudaOculta(queNoAbre), false)
  // Ya había abierto: su cuenta es la correcta.
  assert.equal(ayudaOculta(queAbrio), true)
  queNoAbre.window.close()
  queAbrio.window.close()
})

test('si la cuenta pierde el acceso con el panel abierto, "Actualizar" retira las listas', () => {
  // Revisión de seguridad: nada nuevo sale del servidor, pero tampoco debe quedar lo anterior.
  let conAcceso = true
  const sinAcceso = 'Esta cuenta no tiene acceso al panel de pagos.'
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => (conAcceso ? PANEL_CON_DOS_PENDIENTES : { autorizado: false, mensaje: sinAcceso }),
    }),
  )
  const { document } = dom.window
  conAcceso = false

  document.querySelector<HTMLButtonElement>('#actualizar')!.click()

  assert.deepEqual(listasALaVista(dom), [])
  assert.equal(document.querySelector('#pendientes tbody')?.children.length, 0)
  assert.equal(document.querySelector<HTMLElement>('#filtros')?.hidden, true)
  assert.equal(document.querySelector<HTMLElement>('#actualizar')?.hidden, true)
  assert.equal(textoDe(dom, 'mensaje-del-panel'), sinAcceso)
  dom.window.close()
})

test('si "Actualizar" falla, el mensaje pide pulsar "Actualizar" en lugar de recargar la página', () => {
  const listas = servidorQueTarda('abrirPanelDePagos')
  const dom = abrirPanelConServidor(listas.run)
  listas.llamadas[0]?.responder(PANEL_CON_DOS_PENDIENTES)

  dom.window.document.querySelector<HTMLButtonElement>('#actualizar')!.click()
  listas.llamadas[1]?.fallar(new Error('Sin conexión'))

  assert.equal(
    textoDe(dom, 'mensaje-del-panel'),
    'No pudimos actualizar el panel. Revisa tu conexión y pulsa "Actualizar".',
  )
  dom.window.close()
})

test('una respuesta vieja del panel no reemplaza a una más nueva', () => {
  // Si la primera llamada responde última, volvería a mostrar a quien ya se validó.
  const listas = servidorQueTarda('abrirPanelDePagos')
  const dom = abrirPanelConServidor(listas.run)
  listas.llamadas[0]?.responder(PANEL_CON_UNA_CAPTURA_EN_REVISION)
  const actualizar = dom.window.document.querySelector<HTMLButtonElement>('#actualizar')!

  actualizar.click()
  actualizar.click()
  listas.llamadas[2]?.responder(panelCon({}))
  listas.llamadas[1]?.responder(PANEL_CON_UNA_CAPTURA_EN_REVISION)

  assert.deepEqual(filasDe(dom, 'en-revision'), [])
  assert.equal(filtro(dom, 'Comprobante en revisión').textContent, 'Comprobante en revisión (0)')
  dom.window.close()
})

test('los filtros y "Actualizar" van en una sola fila que se desplaza de lado', () => {
  // Revisión de código: en varias filas, la barra fija tapaba hasta el 71 % de la pantalla.
  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { document, getComputedStyle } = dom.window
  const filtros = document.querySelector<HTMLElement>('#filtros')!
  const fila = filtros.parentElement!

  assert.equal(document.querySelector('#actualizar')?.parentElement, fila)
  assert.deepEqual(
    [getComputedStyle(fila).display, getComputedStyle(fila).alignItems],
    ['flex', 'center'],
  )
  assert.deepEqual(
    [getComputedStyle(filtros).display, getComputedStyle(filtros).flexWrap, getComputedStyle(filtros).overflowX],
    ['flex', 'nowrap', 'auto'],
  )
  dom.window.close()
})

test('con un filtro puesto, el mensaje de cada acción se ve en la barra de arriba aunque el egresado pase a otra lista', () => {
  // H18: la barra (filtros, "Actualizar" y mensaje) queda fija arriba al bajar por las listas.
  let validado = false
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({ enRevision: validado ? [] : PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision }),
      marcarComprobanteValido: () => {
        validado = true
        return { marcado: true, mensaje: VALIDADO }
      },
    }),
  )
  const { document } = dom.window
  filtro(dom, 'Comprobante en revisión').click()

  document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!.click()

  const barra = document.querySelector('#mensaje-del-panel')?.closest<HTMLElement>('.barra-del-panel')
  assert.ok(barra, 'el mensaje no está en la barra de arriba')
  assert.equal(dom.window.getComputedStyle(barra).position, 'sticky')
  assert.ok(barra.contains(document.querySelector('#filtros')))
  assert.ok(barra.contains(document.querySelector('#actualizar')))
  assert.deepEqual(listasALaVista(dom), ['en-revision'])
  assert.equal(textoDe(dom, 'mensaje-del-panel'), `Egresada Cinco Ficticia: ${VALIDADO}`)
  dom.window.close()
})

test('tras marcar válido o no válido, el egresado cambia de lista con el mensaje a la vista', () => {
  // Válido: pasa a "Inscritos". No válido: vuelve a "Con recibo emitido" hasta que suba otra.
  const conRecibo = {
    documento: '00000005',
    nombre: 'Egresada Cinco Ficticia',
    preinscritoEl: '21 de diciembre de 2026',
    comprobante: { tipo: 'boleta' },
    numeroDeRecibo: 'B001-0000005',
  }
  let resultado = 'en revisión'
  const servidor = servidorEnMemoria({
    abrirPanelDePagos: () =>
      panelCon({
        enRevision: resultado === 'en revisión' ? PANEL_CON_UNA_CAPTURA_EN_REVISION.enRevision : [],
        inscritos: resultado === 'válido' ? [conRecibo] : [],
        conRecibo: resultado === 'no válido' ? [conRecibo] : [],
      }),
    marcarComprobanteValido: () => {
      resultado = 'válido'
      return { marcado: true, mensaje: VALIDADO }
    },
    marcarComprobanteNoValido: () => {
      resultado = 'no válido'
      return { marcado: true, mensaje: AVISADO_PARA_OTRA_CAPTURA }
    },
  })
  const alValidar = abrirPanelConServidor(servidor)

  alValidar.window.document.querySelector<HTMLButtonElement>('#marcar-valido-00000005')!.click()

  assert.deepEqual(filasDe(alValidar, 'en-revision'), [])
  assert.equal(filasDe(alValidar, 'inscritos').length, 1)
  assert.equal(textoDe(alValidar, 'mensaje-del-panel'), `Egresada Cinco Ficticia: ${VALIDADO}`)
  alValidar.window.close()

  resultado = 'en revisión'
  const alRechazar = abrirPanelConServidor(servidor)
  const { document } = alRechazar.window
  document.querySelector<HTMLSelectElement>('#motivo-00000005')!.value = 'archivo ilegible'

  document.querySelector<HTMLFormElement>('#formulario-no-valido-00000005')!.requestSubmit()

  assert.deepEqual(filasDe(alRechazar, 'en-revision'), [])
  assert.equal(filasDe(alRechazar, 'con-recibo').length, 1)
  assert.equal(
    textoDe(alRechazar, 'mensaje-del-panel'),
    `Egresada Cinco Ficticia: ${AVISADO_PARA_OTRA_CAPTURA}`,
  )
  alRechazar.window.close()
})

test('tras emitir el recibo, el egresado pasa a "Con recibo emitido" con el mensaje a la vista', async () => {
  let emitido = false
  const [pendiente] = PANEL_CON_DOS_PENDIENTES.pendientes
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          pendientes: emitido ? [] : [pendiente],
          conRecibo: emitido ? [{ ...pendiente, numeroDeRecibo: 'B001-0000001' }] : [],
        }),
      subirRecibo: () => {
        emitido = true
        return { subido: true, mensaje: 'El recibo quedó emitido.' }
      },
    }),
  )
  const { document } = dom.window
  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000001')!.value = 'B001-0000001'
  elegirArchivo(dom, 'archivo-del-recibo-00000001', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')

  document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000001')!.requestSubmit()
  await esperarHasta(() => emitido)

  assert.deepEqual(filasDe(dom, 'pendientes'), [])
  assert.deepEqual(filasDe(dom, 'con-recibo'), [
    ['00000001', 'Egresado Uno Ficticio', '21 de diciembre de 2026', 'Boleta', 'B001-0000001', 'Aún no la sube'],
  ])
  assert.equal(textoDe(dom, 'mensaje-del-panel'), 'Egresado Uno Ficticio: El recibo quedó emitido.')
  dom.window.close()
})

test('la página del panel deja marcar "con deuda" con la captura desde la lista de pendientes', async () => {
  // H9b: el asistente revisa la deuda en SAP antes de emitir el recibo.
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
      marcarDeuda: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: 'Le avisamos al egresado de su deuda.' }
      },
    }),
  )
  const { document } = dom.window
  const formulario = document.querySelector<HTMLFormElement>('#formulario-de-la-deuda-00000001')!
  assert.equal(formulario.querySelector('button')?.textContent, 'Marcar con deuda')

  elegirArchivo(dom, 'captura-de-la-deuda-00000001', CAPTURA_DE_LA_DEUDA, 'deuda.pdf', 'application/pdf')
  formulario.requestSubmit()
  await esperarHasta(() => recibidos.length === 1)

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { documento: '00000001', contenido: enBase64(CAPTURA_DE_LA_DEUDA) },
  ])
  assert.equal(
    textoDe(dom, 'mensaje-del-panel'),
    'Egresado Uno Ficticio: Le avisamos al egresado de su deuda.',
  )
  dom.window.close()
})

test('sin captura, la página la pide; mientras marca la deuda, el botón queda desactivado', async () => {
  // Un doble clic enviaría dos avisos de deuda al egresado.
  const servidor = servidorQueTarda('marcarDeuda', {
    abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const { document } = dom.window
  const formulario = document.querySelector<HTMLFormElement>('#formulario-de-la-deuda-00000001')!
  const boton = formulario.querySelector('button')!

  formulario.requestSubmit()
  assert.equal(
    textoDe(dom, 'mensaje-de-la-deuda-00000001'),
    'Elige la captura de la deuda antes de marcarla.',
  )
  assert.equal(servidor.llamadas.length, 0)

  elegirArchivo(dom, 'captura-de-la-deuda-00000001', CAPTURA_DE_LA_DEUDA, 'deuda.pdf', 'application/pdf')
  formulario.requestSubmit()
  await esperarHasta(() => servidor.llamadas.length === 1)
  formulario.requestSubmit()
  await new Promise((resolver) => setTimeout(resolver, 20))

  assert.equal(boton.disabled, true)
  assert.equal(servidor.llamadas.length, 1)
  servidor.llamadas[0]?.responder({ marcado: false, mensaje: 'Sube la captura de la deuda en SAP.' })
  assert.equal(boton.disabled, false)
  dom.window.close()
})

test('sin número o sin archivo, la página lo pide y no llama al servidor', () => {
  let llamadas = 0
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
      subirRecibo: () => {
        llamadas += 1
        return { subido: true, mensaje: 'El recibo quedó emitido.' }
      },
    }),
  )
  const { document } = dom.window

  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000001')!.value = '   '
  elegirArchivo(dom, 'archivo-del-recibo-00000001', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')
  document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000001')!.requestSubmit()
  assert.equal(textoDe(dom, 'mensaje-del-recibo-00000001'), 'Escribe el número del recibo de SAP.')

  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000002')!.value = 'B001-0000002'
  document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000002')!.requestSubmit()
  assert.equal(
    textoDe(dom, 'mensaje-del-recibo-00000002'),
    'Elige el archivo del recibo antes de subirlo.',
  )

  assert.equal(llamadas, 0)
  dom.window.close()
})

test('mientras sube un recibo, su botón queda desactivado (sin dos correos por un doble clic)', async () => {
  const servidor = servidorQueTarda('subirRecibo', {
    abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const { document } = dom.window
  const formulario = document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000001')!
  const boton = formulario.querySelector('button')!
  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000001')!.value = 'B001-0000001'
  elegirArchivo(dom, 'archivo-del-recibo-00000001', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')

  formulario.requestSubmit()
  await esperarHasta(() => servidor.llamadas.length === 1)
  formulario.requestSubmit()
  await new Promise((resolver) => setTimeout(resolver, 20))

  assert.equal(boton.disabled, true)
  assert.equal(servidor.llamadas.length, 1)
  servidor.llamadas[0]?.responder({ subido: true, mensaje: 'El recibo quedó emitido.' })
  assert.equal(boton.disabled, false)
  dom.window.close()
})

test('si el servidor falla, la página del panel lo dice (al abrir y al subir un recibo, y el botón vuelve a funcionar)', async () => {
  const sinConexion = () => {
    throw new Error('Sin conexión')
  }
  const alAbrir = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: sinConexion }))
  assert.equal(
    textoDe(alAbrir, 'mensaje-del-panel'),
    'No pudimos abrir el panel. Revisa tu conexión y vuelve a cargar la página.',
  )
  alAbrir.window.close()

  const servidor = servidorQueTarda('subirRecibo', {
    abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
  })
  const dom = abrirPanelConServidor(servidor.run)
  const { document } = dom.window
  const formulario = document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000001')!
  document.querySelector<HTMLInputElement>('#numero-de-recibo-00000001')!.value = 'B001-0000001'
  elegirArchivo(dom, 'archivo-del-recibo-00000001', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')
  formulario.requestSubmit()
  await esperarHasta(() => servidor.llamadas.length === 1)

  servidor.llamadas[0]?.fallar(new Error('Sin conexión'))

  assert.equal(
    textoDe(dom, 'mensaje-del-recibo-00000001'),
    'No pudimos subir el recibo. Revisa tu conexión e inténtalo de nuevo.',
  )
  assert.equal(formulario.querySelector('button')?.disabled, false)
  dom.window.close()
})

test('si no puede leer el archivo del recibo, la página lo dice y el botón vuelve a funcionar', async () => {
  let llamadas = 0
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
      subirRecibo: () => {
        llamadas += 1
        return { subido: true, mensaje: 'El recibo quedó emitido.' }
      },
    }),
  )
  const { window } = dom
  class LectorQueFalla extends window.EventTarget {
    readAsDataURL(): void {
      setTimeout(() => this.dispatchEvent(new window.Event('error')))
    }
  }
  Object.defineProperty(window, 'FileReader', { value: LectorQueFalla, configurable: true })
  const formulario = window.document.querySelector<HTMLFormElement>('#formulario-del-recibo-00000001')!
  window.document.querySelector<HTMLInputElement>('#numero-de-recibo-00000001')!.value = 'B001-0000001'
  elegirArchivo(dom, 'archivo-del-recibo-00000001', PDF_DEL_RECIBO, 'recibo.pdf', 'application/pdf')

  formulario.requestSubmit()

  const pideOtro = 'No pudimos leer el archivo. Elige el archivo otra vez e inténtalo de nuevo.'
  await esperarHasta(() => textoDe(dom, 'mensaje-del-recibo-00000001') === pideOtro)
  assert.equal(formulario.querySelector('button')?.disabled, false)
  assert.equal(llamadas, 0)
  dom.window.close()
})

test('si el servidor o la lectura de la captura fallan al marcar la deuda, la página lo dice y el botón vuelve a funcionar', async () => {
  const servidor = servidorQueTarda('marcarDeuda', {
    abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES,
  })
  const conServidorCaido = abrirPanelConServidor(servidor.run)
  const formulario = conServidorCaido.window.document.querySelector<HTMLFormElement>(
    '#formulario-de-la-deuda-00000001',
  )!
  elegirArchivo(conServidorCaido, 'captura-de-la-deuda-00000001', CAPTURA_DE_LA_DEUDA, 'deuda.pdf', 'application/pdf')
  formulario.requestSubmit()
  await esperarHasta(() => servidor.llamadas.length === 1)

  servidor.llamadas[0]?.fallar(new Error('Sin conexión'))

  assert.equal(
    textoDe(conServidorCaido, 'mensaje-de-la-deuda-00000001'),
    'No pudimos marcar la deuda. Revisa tu conexión e inténtalo de nuevo.',
  )
  assert.equal(formulario.querySelector('button')?.disabled, false)
  conServidorCaido.window.close()

  const dom = abrirPanelConServidor(servidorEnMemoria({ abrirPanelDePagos: () => PANEL_CON_DOS_PENDIENTES }))
  const { window } = dom
  class LectorQueFalla extends window.EventTarget {
    readAsDataURL(): void {
      setTimeout(() => this.dispatchEvent(new window.Event('error')))
    }
  }
  Object.defineProperty(window, 'FileReader', { value: LectorQueFalla, configurable: true })
  const otroFormulario = window.document.querySelector<HTMLFormElement>('#formulario-de-la-deuda-00000001')!
  elegirArchivo(dom, 'captura-de-la-deuda-00000001', CAPTURA_DE_LA_DEUDA, 'deuda.pdf', 'application/pdf')

  otroFormulario.requestSubmit()

  const pideOtra = 'No pudimos leer la captura. Elige el archivo otra vez e inténtalo de nuevo.'
  await esperarHasta(() => textoDe(dom, 'mensaje-de-la-deuda-00000001') === pideOtra)
  assert.equal(otroFormulario.querySelector('button')?.disabled, false)
  dom.window.close()
})

test('la página del panel lista a los egresados con deuda y deja marcarlos "sin deuda"', async () => {
  // Joel (19/12, P16): si regulariza, el asistente lo devuelve a pendientes de recibo.
  const recibidos: unknown[] = []
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          conDeuda: [
            {
              documento: '00000004',
              nombre: 'Egresado Cuatro Ficticio',
              preinscritoEl: '21 de diciembre de 2026',
              comprobante: { tipo: 'boleta' },
            },
          ],
        }),
      marcarSinDeuda: (datos) => {
        recibidos.push(datos)
        return { marcado: true, mensaje: 'El egresado volvió a la lista de pendientes de recibo.' }
      },
    }),
  )
  const { document } = dom.window

  assert.equal(document.querySelector<HTMLElement>('#con-deuda')?.hidden, false)
  assert.deepEqual(filasDe(dom, 'con-deuda'), [
    ['00000004', 'Egresado Cuatro Ficticio', '21 de diciembre de 2026', 'Boleta'],
  ])
  const boton = document.querySelector<HTMLButtonElement>('#marcar-sin-deuda-00000004')!
  assert.equal(boton.textContent, 'Marcar sin deuda')

  boton.click()
  await esperarHasta(() => recibidos.length === 1)

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [{ documento: '00000004' }])
  assert.equal(
    textoDe(dom, 'mensaje-del-panel'),
    'Egresado Cuatro Ficticio: El egresado volvió a la lista de pendientes de recibo.',
  )
  dom.window.close()
})

test('tras marcar "con deuda" o "sin deuda", el egresado cambia de lista con el mensaje a la vista', async () => {
  let conDeuda = false
  const [pendiente] = PANEL_CON_DOS_PENDIENTES.pendientes
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          pendientes: conDeuda ? [] : [pendiente],
          conDeuda: conDeuda ? [pendiente] : [],
        }),
      marcarDeuda: () => {
        conDeuda = true
        return { marcado: true, mensaje: 'Le avisamos al egresado de su deuda.' }
      },
      marcarSinDeuda: () => {
        conDeuda = false
        return { marcado: true, mensaje: 'El egresado volvió a la lista de pendientes de recibo.' }
      },
    }),
  )
  const { document } = dom.window
  elegirArchivo(dom, 'captura-de-la-deuda-00000001', CAPTURA_DE_LA_DEUDA, 'deuda.pdf', 'application/pdf')

  document.querySelector<HTMLFormElement>('#formulario-de-la-deuda-00000001')!.requestSubmit()
  await esperarHasta(() => filasDe(dom, 'con-deuda').length === 1)

  assert.deepEqual(filasDe(dom, 'pendientes'), [])
  assert.equal(
    textoDe(dom, 'mensaje-del-panel'),
    'Egresado Uno Ficticio: Le avisamos al egresado de su deuda.',
  )

  document.querySelector<HTMLButtonElement>('#marcar-sin-deuda-00000001')!.click()

  assert.deepEqual(filasDe(dom, 'con-deuda'), [])
  assert.equal(filasDe(dom, 'pendientes').length, 1)
  assert.equal(
    textoDe(dom, 'mensaje-del-panel'),
    'Egresado Uno Ficticio: El egresado volvió a la lista de pendientes de recibo.',
  )
  dom.window.close()
})

test('mientras marca "sin deuda", el botón queda desactivado, y si el servidor falla la página lo dice', async () => {
  const [pendiente] = PANEL_CON_DOS_PENDIENTES.pendientes
  const servidor = servidorQueTarda('marcarSinDeuda', {
    abrirPanelDePagos: () => panelCon({ conDeuda: [pendiente] }),
  })
  const dom = abrirPanelConServidor(servidor.run)
  const boton = dom.window.document.querySelector<HTMLButtonElement>('#marcar-sin-deuda-00000001')!

  boton.click()
  boton.click()

  assert.equal(boton.disabled, true)
  assert.equal(servidor.llamadas.length, 1)
  servidor.llamadas[0]?.fallar(new Error('Sin conexión'))
  assert.equal(
    textoDe(dom, 'mensaje-de-la-deuda-00000001'),
    'No pudimos marcar al egresado sin deuda. Revisa tu conexión e inténtalo de nuevo.',
  )
  assert.equal(boton.disabled, false)
  dom.window.close()
})

test('la página del panel muestra los datos como texto, aunque traigan etiquetas HTML', () => {
  // La razón social la escribe el egresado, y los nombres vienen de las hojas.
  const conEtiquetas = '<img src="x" onerror="window.atacado = true">'
  const dom = abrirPanelConServidor(
    servidorEnMemoria({
      abrirPanelDePagos: () =>
        panelCon({
          pendientes: [
            {
              documento: '00000003',
              nombre: conEtiquetas,
              preinscritoEl: '23 de diciembre de 2026',
              comprobante: {
                tipo: 'factura',
                ruc: '20000000001',
                razonSocial: conEtiquetas,
                direccionFiscal: 'Av. Inventada 123, Lima',
              },
            },
          ],
        }),
    }),
  )

  assert.equal(dom.window.document.querySelectorAll('#pendientes img').length, 0)
  assert.equal(filasDe(dom, 'pendientes')[0]?.[1], conEtiquetas)
  assert.ok(filasDe(dom, 'pendientes')[0]?.[3]?.includes(`Razón social: ${conEtiquetas}`))
  dom.window.close()
})
