import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import { prepararLanding } from './preparar-landing.ts'

const LANDING = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
// Ficticia: la dirección real se conoce al publicar la app.
const DIRECCION_DE_APP_DE_PRUEBA = 'https://script.google.com/macros/s/IdDeImplementacionDePrueba/exec'

function abrirLanding(html = LANDING): Document {
  return new JSDOM(html).window.document
}

// Todo su texto, con los espacios juntados, aunque una parte esté oculta (ver textoALaVista).
function textoLimpio(elemento: Element | null | undefined): string | undefined {
  return elemento?.textContent?.replace(/\s+/g, ' ').trim()
}

// Se ve si ni él ni ninguno de sus contenedores está oculto (por ejemplo, con hidden).
function estaALaVista(elemento: Element): boolean {
  const ventana = elemento.ownerDocument.defaultView
  for (let actual: Element | null = elemento; actual; actual = actual.parentElement) {
    if (ventana?.getComputedStyle(actual).display === 'none') return false
  }
  return true
}

// Solo el texto que se ve: deja fuera lo que está dentro de una parte oculta.
function textoALaVista(raiz: Element): string {
  const documento = raiz.ownerDocument
  const recorrido = documento.createTreeWalker(raiz, documento.defaultView?.NodeFilter.SHOW_TEXT)
  const textos: string[] = []
  for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
    if (nodo.parentElement && estaALaVista(nodo.parentElement)) textos.push(nodo.textContent ?? '')
  }
  return textos.join(' ').replace(/\s+/g, ' ').trim()
}

// Los datos clave van en pares "título: valor" (por ejemplo, "Inicio: lunes 8 de...").
function datoClave(documento: Document, titulo: string): string | undefined {
  const termino = [...documento.querySelectorAll('dt')].find((dt) => textoLimpio(dt) === titulo)
  return textoLimpio(termino?.nextElementSibling)
}

// El texto de la sección que lleva ese título.
function seccion(documento: Document, titulo: string): string | undefined {
  return textoLimpio(elementoDeSeccion(documento, titulo))
}

function elementoDeSeccion(documento: Document, titulo: string): Element | null | undefined {
  const encabezado = [...documento.querySelectorAll('section > h2')].find(
    (h2) => textoLimpio(h2) === titulo,
  )
  return encabezado?.parentElement
}

// La regla de la hoja de estilos con ese selector, para lo que jsdom no calcula
// (::before, ::first-letter, :hover, :focus-visible).
function reglaDeEstilo(documento: Document, selector: string): CSSStyleRule | undefined {
  const reglas = [...documento.styleSheets].flatMap((hoja) => [...hoja.cssRules])
  return reglas.find(
    (regla): regla is CSSStyleRule => 'selectorText' in regla && regla.selectorText === selector,
  )
}

// En kB de 1000 bytes, como muestran el peso las computadoras y el navegador.
function verificarPeso(archivo: string, maximoEnKB: number): void {
  const pesoEnKB = statSync(new URL(archivo, import.meta.url)).size / 1000
  assert.ok(pesoEnKB <= maximoEnKB, `${archivo} pesa ${pesoEnKB.toFixed(1)} kB y el máximo es ${maximoEnKB} kB`)
}

// Fechas ficticias de una convocatoria, como las entrega la app desde BD_Calendario.
const FECHAS_DE_OTRA_CONVOCATORIA = {
  inicioDeInscripciones: 'lunes 5 de abril de 2027',
  cierreDeInscripciones: 'viernes 30 de abril de 2027',
  anulacionDeRecibos: 'sábado 1 de mayo de 2027',
  inicioDelTaller: 'lunes 10 de mayo de 2027',
}

type RespuestaDeLaApp = { ok: boolean; json(): Promise<unknown> }

type PedidoALaApp = { direccion: string; opciones: unknown }

// Abre la página preparada y con su programa en marcha. La app se reemplaza por
// responder, y pedidos anota lo que la página le pidió.
async function abrirLandingConLaApp(
  responder: () => Promise<RespuestaDeLaApp>,
  pedidos: PedidoALaApp[] = [],
): Promise<Document> {
  const { window } = new JSDOM(prepararLanding(LANDING, DIRECCION_DE_APP_DE_PRUEBA), {
    runScripts: 'dangerously',
    beforeParse(ventana) {
      Object.assign(ventana, {
        fetch: (direccion: string, opciones?: unknown) => {
          // Las opciones vienen de la página: se copian para compararlas aquí.
          pedidos.push({ direccion, opciones: JSON.parse(JSON.stringify(opciones ?? null)) })
          return responder()
        },
      })
    },
  })
  // Deja que la página termine de recibir la respuesta antes de mirarla.
  await new Promise((listo) => setTimeout(listo, 0))
  return window.document
}

test('al abrirse, la página pone en todos sus lugares las fechas que entrega la app', async () => {
  const pedidos: PedidoALaApp[] = []

  const documento = await abrirLandingConLaApp(
    async () => ({ ok: true, json: async () => FECHAS_DE_OTRA_CONVOCATORIA }),
    pedidos,
  )

  assert.equal(pedidos.length, 1)
  assert.equal(pedidos[0]?.direccion, `${DIRECCION_DE_APP_DE_PRUEBA}?datos=calendario`)
  assert.equal(datoClave(documento, 'Cierre de inscripciones y pagos'), 'viernes 30 de abril de 2027')
  assert.equal(datoClave(documento, 'Inicio de asesoría'), 'lunes 10 de mayo de 2027')
  assert.equal(
    datoClave(documento, 'Inscripciones'),
    'Del lunes 5 de abril de 2027 al viernes 30 de abril de 2027',
  )
  const plazo =
    'El pago vence el viernes 30 de abril de 2027; las preinscripciones sin pago se anulan ' +
    'el sábado 1 de mayo de 2027.'
  assert.ok(seccion(documento, 'Inscríbete en línea')?.includes(plazo))
  assert.ok(
    seccion(documento, 'Preguntas frecuentes')?.includes(
      'El pago vence el viernes 30 de abril de 2027. Las preinscripciones sin pago se anulan ' +
        'el sábado 1 de mayo de 2027.',
    ),
  )
  // Ninguna fecha del piloto queda en la página.
  assert.doesNotMatch(textoLimpio(documento.body) ?? '', /diciembre de 2026|febrero de 2027/)
  // La app escribe el día en minúscula; en la portada se ve con mayúscula inicial.
  const mayusculaInicial = reglaDeEstilo(documento, '.fechas dd::first-letter')
  assert.equal(mayusculaInicial?.style.textTransform, 'uppercase')
})

test('al pedir las fechas, la página no envía a Google sus cookies ni la dirección desde la que viene', async () => {
  const pedidos: PedidoALaApp[] = []

  await abrirLandingConLaApp(
    async () => ({ ok: true, json: async () => FECHAS_DE_OTRA_CONVOCATORIA }),
    pedidos,
  )

  // Salió de la revisión de seguridad: el pedido lleva solo lo indispensable.
  assert.deepEqual(pedidos[0]?.opciones, { credentials: 'omit', referrerPolicy: 'no-referrer' })
})

test('si la app no responde, o falta una fecha, la página deja todas sus fechas', async () => {
  const { inicioDeInscripciones, cierreDeInscripciones, inicioDelTaller } =
    FECHAS_DE_OTRA_CONVOCATORIA
  const sinLaAnulacion = { inicioDeInscripciones, cierreDeInscripciones, inicioDelTaller }
  const respuestasFallidas: Record<string, () => Promise<RespuestaDeLaApp>> = {
    'la app no responde': async () => {
      throw new TypeError('Failed to fetch')
    },
    // Aunque el cuerpo traiga fechas: una respuesta con error no se usa.
    'la app responde con un error': async () => ({
      ok: false,
      json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
    }),
    'la respuesta no es JSON': async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError('Unexpected token')
      },
    }),
    'la respuesta es null': async () => ({ ok: true, json: async () => null }),
    'falta una fecha': async () => ({ ok: true, json: async () => sinLaAnulacion }),
    'una fecha no es texto': async () => ({
      ok: true,
      json: async () => ({ ...FECHAS_DE_OTRA_CONVOCATORIA, anulacionDeRecibos: 4 }),
    }),
  }

  for (const [caso, responder] of Object.entries(respuestasFallidas)) {
    const documento = await abrirLandingConLaApp(responder)

    // Así no se mezclan las fechas de dos convocatorias.
    assert.equal(
      datoClave(documento, 'Inscripciones'),
      'Del lunes 21 de diciembre de 2026 al miércoles 3 de febrero de 2027',
      caso,
    )
    assert.equal(datoClave(documento, 'Inicio de asesoría'), 'Lunes 8 de febrero de 2027', caso)
    assert.match(
      seccion(documento, 'Preguntas frecuentes') ?? '',
      /se anulan el jueves 4 de febrero de 2027\./,
      caso,
    )
  }
})

// Así responde la app cuando BD_Calendario no tiene una convocatoria vigente.
const SIN_CONVOCATORIA = { sinConvocatoria: true }

const PRONTO = 'Pronto anunciaremos las nuevas fechas.'

function avisosDePronto(documento: Document): Element[] {
  return [...documento.querySelectorAll('p')].filter((parrafo) => textoLimpio(parrafo) === PRONTO)
}

test('si la app responde que no hay convocatoria, la portada y "Inscríbete en línea" dicen "Pronto anunciaremos las nuevas fechas" y no se ve ninguna fecha', async () => {
  const conConvocatoria = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
  }))
  const sinConvocatoria = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => SIN_CONVOCATORIA,
  }))

  // Joel (19/12, P42): entre convocatorias, la página no muestra fechas viejas.
  assert.deepEqual(avisosDePronto(conConvocatoria).filter(estaALaVista), [])
  const avisos = avisosDePronto(sinConvocatoria).filter(estaALaVista)
  assert.equal(avisos.length, 2)
  assert.ok(avisos[0]?.closest('header.portada'), 'el primer aviso va en la portada')
  assert.equal(avisos[1]?.closest('section'), elementoDeSeccion(sinConvocatoria, 'Inscríbete en línea'))
  assert.deepEqual([...sinConvocatoria.querySelectorAll('[data-fecha]')].filter(estaALaVista), [])
  assert.doesNotMatch(textoALaVista(sinConvocatoria.body), /\d+ de [a-z]+ de \d{4}/)
  // Los pasos de inscripción se siguen viendo: explican cómo será la próxima vez.
  const pasos = sinConvocatoria.querySelector('.pasos')
  assert.ok(pasos && estaALaVista(pasos))
})

test('con convocatoria, o si la app falla, se ven las fechas y los botones "Inscríbete", y no el aviso "Pronto anunciaremos las nuevas fechas"', async () => {
  // Salió de la revisión de código: solo "no hay convocatoria" cambia la página. Un error
  // pasajero de la app en plena convocatoria no debe esconder los botones "Inscríbete".
  const respuestas: Record<string, () => Promise<RespuestaDeLaApp>> = {
    'la app entrega las fechas': async () => ({
      ok: true,
      json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
    }),
    'la app no responde': async () => {
      throw new TypeError('Failed to fetch')
    },
    'la app responde con un error': async () => ({ ok: false, json: async () => SIN_CONVOCATORIA }),
    'la respuesta no es JSON': async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError('Unexpected token')
      },
    }),
    'la respuesta es null': async () => ({ ok: true, json: async () => null }),
    // Así responde la app cuando no puede leer BD_Calendario.
    'la respuesta viene vacía': async () => ({ ok: true, json: async () => ({}) }),
    'falta una fecha': async () => ({
      ok: true,
      json: async () => ({ ...FECHAS_DE_OTRA_CONVOCATORIA, anulacionDeRecibos: undefined }),
    }),
  }

  for (const [caso, responder] of Object.entries(respuestas)) {
    const documento = await abrirLandingConLaApp(responder)

    const fechas = [...documento.querySelectorAll('[data-fecha]')]
    assert.equal(fechas.filter(estaALaVista).length, fechas.length, caso)
    const inscribete = [...documento.querySelectorAll('a')].filter(
      (enlace) => textoLimpio(enlace) === 'Inscríbete',
    )
    assert.equal(inscribete.length, 2, caso)
    assert.equal(inscribete.filter(estaALaVista).length, 2, caso)
    assert.deepEqual(avisosDePronto(documento).filter(estaALaVista), [], caso)
  }
})

test('sin convocatoria, no se ve ningún botón "Inscríbete" ni la nota de inscripción 24/7, y siguen a la vista el botón de "Contáctanos" y el flotante de WhatsApp', async () => {
  const documento = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => SIN_CONVOCATORIA,
  }))

  const inscribete = [...documento.querySelectorAll('a')].filter(
    (enlace) => textoLimpio(enlace) === 'Inscríbete',
  )
  assert.notEqual(inscribete.length, 0)
  assert.deepEqual(inscribete.filter(estaALaVista), [])
  const nota = documento.querySelector('.nota-portada')
  assert.ok(nota && !estaALaVista(nota), 'la nota "Inscripción en línea 24/7" no se ve')
  // Joel (19/12, P42): se mantienen el botón de "Contáctanos" y el flotante de WhatsApp.
  const contacto = elementoDeSeccion(documento, 'Contáctanos')
  const masInformacion = [...(contacto?.querySelectorAll('a') ?? [])].find(
    (enlace) => textoLimpio(enlace) === 'Más información',
  )
  assert.ok(masInformacion && estaALaVista(masInformacion), 'se ve "Más información"')
  const flotante = documento.querySelector('#whatsapp')
  assert.ok(flotante && estaALaVista(flotante), 'se ve el botón flotante de WhatsApp')
})

test('el título y el subtítulo nuevos, con el cierre de inscripciones y pagos y el inicio de asesoría', () => {
  const documento = abrirLanding()

  const portada = documento.querySelector('header')
  assert.match(textoLimpio(portada) ?? '', /Para egresados de la Maestría en Solución de Conflictos/)
  assert.equal(textoLimpio(portada?.querySelector('h1')), 'Taller de Trabajo de Investigación')
  assert.equal(
    textoLimpio(portada?.querySelector('.subtitulo')),
    'Culmina tu Trabajo de Investigación con asesoría y avanza hacia tu grado de maestro con la USMP.',
  )
  assert.equal(
    datoClave(documento, 'Cierre de inscripciones y pagos'),
    'Miércoles 3 de febrero de 2027',
  )
  assert.equal(datoClave(documento, 'Inicio de asesoría'), 'Lunes 8 de febrero de 2027')
})

test('la nota de la portada dice "Inscripción en línea 24/7, ingresando con tu número de documento"', () => {
  const documento = abrirLanding()

  const nota = documento.querySelector('header .nota-portada')

  assert.equal(textoLimpio(nota), 'Inscripción en línea 24/7, ingresando con tu número de documento.')
})

test('la página no menciona la fecha de nacimiento', () => {
  const documento = abrirLanding()

  // Decisión de Joel (12/12): el egresado la descubre al entrar a la app, como pregunta de
  // seguridad. La página solo habla del número de documento.
  assert.doesNotMatch(textoLimpio(documento.body) ?? '', /nacimiento/i)
})

test('muestra la inversión S/ 4,600.00 y las fechas de inscripción', () => {
  const documento = abrirLanding()

  assert.equal(datoClave(documento, 'Inversión'), 'S/ 4,600.00')
  assert.equal(
    datoClave(documento, 'Inscripciones'),
    'Del lunes 21 de diciembre de 2026 al miércoles 3 de febrero de 2027',
  )
})

test('explica a quién está dirigido y qué incluye el taller', () => {
  const documento = abrirLanding()

  const dirigidoA = seccion(documento, '¿A quién está dirigido este taller?') ?? ''
  assert.match(dirigidoA, /egresados de la Maestría en Solución de Conflictos de USMP Virtual/)
  assert.match(dirigidoA, /grupos de 2 a 5 integrantes/)
  assert.match(dirigidoA, /no tener deudas pendientes con la USMP/)
  const incluye = seccion(documento, '¿Qué incluye el taller?') ?? ''
  assert.match(
    incluye,
    /Incluye acompañamiento metodológico y académico para que desarrolles y culmines tu Trabajo de Investigación, uno de los requisitos para obtener el grado de maestro\./,
  )
  assert.match(incluye, /Modalidad: Virtual, con actividades sincrónicas/)
  assert.match(incluye, /asesor temático/)
  assert.match(incluye, /Corrección de estilo y asesoría estadística/)
})

test('"¿A quién está dirigido este taller?" termina con la foto de asesoría virtual, en su recorte de celular y de computadora', () => {
  const documento = abrirLanding()

  const foto = elementoDeSeccion(documento, '¿A quién está dirigido este taller?')?.lastElementChild
  const enComputadora = foto?.querySelector('source')
  const enCelular = foto?.querySelector('img')

  assert.equal(foto?.tagName, 'PICTURE')
  assert.equal(enComputadora?.getAttribute('media'), '(min-width: 48rem)')
  assert.equal(enComputadora?.getAttribute('srcset'), 'imagenes/asesoria-virtual-1408x792.webp')
  assert.deepEqual([enComputadora?.getAttribute('width'), enComputadora?.getAttribute('height')], ['1408', '792'])
  assert.equal(enCelular?.getAttribute('src'), 'imagenes/asesoria-virtual-700x525.webp')
  assert.deepEqual([enCelular?.getAttribute('width'), enCelular?.getAttribute('height')], ['700', '525'])
  assert.equal(
    enCelular?.getAttribute('alt'),
    'Profesional avanza su trabajo de investigación en una asesoría virtual desde su laptop.',
  )
  // Carga diferida: el navegador arma primero la portada y pide la foto después.
  assert.equal(enCelular?.getAttribute('loading'), 'lazy')
  // Pesos acordados con el especialista, para que cargue rápido con datos móviles.
  verificarPeso('imagenes/asesoria-virtual-1408x792.webp', 120)
  verificarPeso('imagenes/asesoria-virtual-700x525.webp', 60)
})

test('al compartir el enlace, se ve la vista previa con el título, la descripción y la imagen del taller', () => {
  const documento = abrirLanding()
  const vistaPrevia = (propiedad: string) =>
    documento.head.querySelector(`meta[property="${propiedad}"]`)?.getAttribute('content')
  // WhatsApp pide la imagen con su dirección completa: la que Joel eligió para la landing.
  const direccionDeLaLanding = 'https://taller-trabajo-investigacion.usmpvirtual.edu.pe/'

  assert.equal(vistaPrevia('og:type'), 'website')
  assert.equal(vistaPrevia('og:url'), direccionDeLaLanding)
  assert.equal(vistaPrevia('og:title'), 'Taller de Trabajo de Investigación | USMP Virtual')
  // Sin fechas ni precio: la misma vista previa sirve para todas las convocatorias.
  assert.equal(
    vistaPrevia('og:description'),
    'Culmina tu Trabajo de Investigación con asesoría virtual. Para egresados de la Maestría en Solución de Conflictos de USMP Virtual.',
  )
  assert.equal(vistaPrevia('og:image'), `${direccionDeLaLanding}imagenes/vista-previa-1200x630.jpg`)
  assert.deepEqual([vistaPrevia('og:image:width'), vistaPrevia('og:image:height')], ['1200', '630'])
  assert.equal(
    vistaPrevia('og:image:alt'),
    'Taller de Trabajo de Investigación de USMP Virtual para egresados de la Maestría en Solución de Conflictos',
  )
  verificarPeso('imagenes/vista-previa-1200x630.jpg', 300)
})

test('lo que incluye la asesoría del asesor temático empieza con mayúscula', () => {
  const documento = abrirLanding()

  const incluye = elementoDeSeccion(documento, '¿Qué incluye el taller?')
  const asesoria = [...(incluye?.querySelectorAll('ul ul li') ?? [])].map(textoLimpio)

  assert.deepEqual(asesoria, [
    'Sesiones teóricas sincrónicas, según la programación.',
    'Dos sesiones semanales de asesoría y seguimiento.',
    'Fichas de asesoría y retroalimentación personalizada.',
  ])
})

test('la franja de datos clave muestra la duración, la modalidad virtual, los grupos, la dedicación y que no requiere sustentación', () => {
  const documento = abrirLanding()

  assert.equal(datoClave(documento, 'Duración'), '4 meses (16 semanas)')
  assert.equal(datoClave(documento, 'Modalidad'), 'Virtual')
  assert.equal(datoClave(documento, 'Grupos'), 'De 2 a 5 integrantes')
  assert.equal(datoClave(documento, 'Dedicación'), '16 horas por semana')
  assert.equal(datoClave(documento, 'Sustentación'), 'No requiere')
})

test('muestra los cinco beneficios del documento de Joel', () => {
  const documento = abrirLanding()

  const beneficios = [...documento.querySelectorAll('#beneficios h3')].map(textoLimpio)

  assert.deepEqual(beneficios, [
    'Asesoría especializada',
    'Orientación continua',
    'Seguimiento personalizado',
    'Ruta de investigación guiada',
    'Flexibilidad virtual',
  ])
  assert.match(
    seccion(documento, 'Tus beneficios') ?? '',
    /desde la búsqueda científica hasta el análisis y la síntesis de resultados/,
  )
})

test('muestra las 4 etapas con sus semanas y las notas sobre la sustentación y el grado', () => {
  const documento = abrirLanding()

  const fases = [...documento.querySelectorAll('#etapas h3')].map(textoLimpio)
  assert.deepEqual(fases, ['Taller de Investigación, con tu asesor', 'Oficina de Grados y Títulos'])
  const etapas = [...documento.querySelectorAll('#etapas li')].map(textoLimpio)
  // Joel (19/12, P27): las semanas de las etapas I y II son las del cronograma del documento
  // del taller, no las de su primer texto (1 a 4 y 5 a 12).
  assert.deepEqual(etapas, [
    'Etapa I · Semanas 1 a 6. Formulación y aprobación del Plan de Trabajo de Investigación.',
    'Etapa II · Semanas 7 a 12. Desarrollo y aprobación del Trabajo de Investigación.',
    'Etapa III · Semana 13. Presentación del Trabajo de Investigación ante la Oficina de ' +
      'Grados y Títulos de la Unidad de Virtualización Académica, para su evaluación conforme ' +
      'a la normativa institucional vigente.',
    'Etapa IV · Semanas 14 a 16. Levantamiento de observaciones y obtención de la conformidad ' +
      'final de la Oficina de Grados y Títulos de la Unidad de Virtualización Académica.',
  ])
  const metodologia = seccion(documento, 'Metodología: tu ruta en 4 etapas') ?? ''
  assert.match(metodologia, /diseño de revisión sistemática/)
  assert.match(metodologia, /no requiere ser sustentado/)
  assert.match(metodologia, /lo evalúa y califica un jurado designado por la Oficina de Grados/)
  assert.match(metodologia, /La aprobación del taller no otorga automáticamente el grado académico/)
})

test('muestra las cuatro líneas de investigación de la MSC', () => {
  const documento = abrirLanding()

  const lineas = [...documento.querySelectorAll('#lineas-de-investigacion li')].map(textoLimpio)

  // Anexo 1 del documento del taller, Maestría en Solución de Conflictos.
  assert.deepEqual(lineas, [
    'Administración y regulación',
    'Institucionalidad - Organización del Estado',
    'Políticas Públicas de Protección Social',
    'Políticas Públicas para el Crecimiento',
  ])
})

test('la inversión explica el desglose, que es por participante, lo que no incluye y las condiciones de la declaración jurada', () => {
  const documento = abrirLanding()

  const inversion = seccion(documento, 'Inversión') ?? ''

  assert.match(inversion, /S\/ 4,600\.00 por participante/)
  assert.match(
    inversion,
    /costo de inscripción \(S\/ 3,000\.00\) y el derecho de asesor \(S\/ 1,600\.00\)/,
  )
  assert.match(inversion, /Cada integrante del grupo se inscribe y paga por separado/)
  assert.match(inversion, /No incluye los costos administrativos para obtener el grado de maestro/)
  // Condiciones del Anexo 3 (declaración jurada), en lugar de "Aplica TyC".
  assert.match(inversion, /más del 30 % de inasistencias/)
  assert.match(inversion, /retiro hasta la primera semana del taller, y sin devolución/)
  assert.match(inversion, /declaración jurada del taller, que aceptas en línea al inscribirte/)
})

test('avisa que, si la convocatoria no llega al mínimo de 10 grupos, se extiende la fecha de inicio', () => {
  const documento = abrirLanding()

  const inversion = seccion(documento, 'Inversión') ?? ''

  // Joel (19/12, P26): cuentan los grupos, no los integrantes de cada uno.
  assert.match(
    inversion,
    /El taller necesita un mínimo de 10 grupos por convocatoria, sin importar cuántos integrantes tenga cada grupo\. Si no se llega a ese mínimo, se extiende la fecha de inicio\./,
  )
  // No es una condición de la DJ: va después de la línea que remite a ella.
  const condiciones = [...documento.querySelectorAll('.tarjeta-inversion li')].map(textoLimpio)
  const remiteALaDJ = condiciones.findIndex((linea) => linea?.startsWith('Estas y las demás condiciones'))
  const minimoDeGrupos = condiciones.findIndex((linea) => linea?.includes('mínimo de 10 grupos'))
  assert.notEqual(remiteALaDJ, -1)
  assert.ok(minimoDeGrupos > remiteALaDJ, 'el mínimo de 10 grupos va después de la línea de la DJ')
})

// La página del sitio que muestra la app (H20), con su dirección en ese sitio.
const PAGINA_DE_INSCRIPCION = 'inscripcion/'

test('los botones "Inscríbete" llevan a /inscripcion, en el mismo sitio, y no a la dirección de la app', () => {
  const documento = abrirLanding(prepararLanding(LANDING, DIRECCION_DE_APP_DE_PRUEBA))

  const botones = [...documento.querySelectorAll('a')].filter(
    (enlace) => textoLimpio(enlace) === 'Inscríbete',
  )

  assert.notEqual(botones.length, 0, 'la landing no tiene un botón "Inscríbete"')
  // La dirección de la app no abre con varias cuentas de Google en el navegador (Joel, 31/12).
  for (const boton of botones) assert.equal(boton.getAttribute('href'), PAGINA_DE_INSCRIPCION)
  assert.ok(existsSync(new URL(`${PAGINA_DE_INSCRIPCION}index.html`, import.meta.url)))
})

test('repite el botón "Inscríbete" en la sección "Inscríbete en línea", para no tener que volver arriba', () => {
  const documento = abrirLanding()

  const inscripcion = elementoDeSeccion(documento, 'Inscríbete en línea')
  const enlaces = [...(inscripcion?.querySelectorAll('a') ?? [])].map(textoLimpio)

  assert.deepEqual(enlaces, ['Inscríbete'])
})

// Los botones "Inscríbete", por su dirección: su texto cambia al pulsarlos.
function botonesInscribete(documento: Document): HTMLAnchorElement[] {
  return [...documento.querySelectorAll<HTMLAnchorElement>(`a[href="${PAGINA_DE_INSCRIPCION}"]`)]
}

// Pulsa el botón como lo haría la persona, pero sin salir de la página (jsdom no navega).
function pulsar(boton: HTMLAnchorElement, teclas: MouseEventInit = {}): void {
  const ventana = boton.ownerDocument.defaultView
  assert.ok(ventana)
  ventana.addEventListener('click', (evento) => evento.preventDefault(), { once: true })
  boton.dispatchEvent(
    new ventana.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...teclas }),
  )
}

test('al pulsar "Inscríbete", el botón dice "Abriendo la inscripción…" con una ruedita que gira', async () => {
  const documento = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
  }))
  const [dePortada] = botonesInscribete(documento)
  assert.ok(dePortada, 'la landing no tiene un botón "Inscríbete"')

  pulsar(dePortada)

  // La app de Apps Script puede tardar unos segundos en abrir: así no parece que no pasó nada.
  assert.equal(textoLimpio(dePortada), 'Abriendo la inscripción…')
  assert.ok(dePortada.classList.contains('abriendo'), 'falta la clase que muestra la ruedita')
  // La ruedita se dibuja (sin content no aparece) y gira (sin @keyframes no se mueve).
  const ruedita = reglaDeEstilo(documento, '.boton.abriendo::before')
  assert.ok(ruedita?.style.content, 'la ruedita no se dibuja: falta content')
  assert.match(ruedita?.style.animation ?? '', /girar/)
  const reglas = [...documento.styleSheets].flatMap((hoja) => [...hoja.cssRules])
  const giro = reglas.find(
    (regla) => 'name' in regla && (regla as CSSKeyframesRule).name === 'girar',
  )
  assert.ok(giro, 'falta @keyframes girar: la ruedita no gira')
})

test('si abre "Inscríbete" en otra pestaña o ventana, o lo descarga (Ctrl, Cmd, Mayús, Alt o la rueda del ratón), el botón no cambia', async () => {
  const documento = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
  }))
  const [dePortada] = botonesInscribete(documento)
  assert.ok(dePortada, 'la landing no tiene un botón "Inscríbete"')

  // La landing sigue a la vista: si el botón dijera "Abriendo…", se quedaría así.
  pulsar(dePortada, { ctrlKey: true })
  pulsar(dePortada, { metaKey: true })
  pulsar(dePortada, { shiftKey: true })
  pulsar(dePortada, { altKey: true })
  pulsar(dePortada, { button: 1 })

  assert.equal(textoLimpio(dePortada), 'Inscríbete')
  assert.equal(dePortada.classList.contains('abriendo'), false)
})

test('al volver atrás a la landing, los botones vuelven a decir "Inscríbete"', async () => {
  const documento = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
  }))
  const ventana = documento.defaultView
  assert.ok(ventana)
  const botones = botonesInscribete(documento)
  assert.equal(botones.length, 2)
  for (const boton of botones) pulsar(boton)

  // El navegador guarda la página tal como quedó y la muestra así al volver atrás.
  ventana.dispatchEvent(new ventana.PageTransitionEvent('pageshow', { persisted: true }))

  assert.deepEqual(botones.map(textoLimpio), ['Inscríbete', 'Inscríbete'])
  assert.deepEqual(
    botones.map((boton) => boton.classList.contains('abriendo')),
    [false, false],
  )
})

test('si pulsa "Inscríbete" antes de que la landing termine de cargar, el botón sigue diciendo "Abriendo la inscripción…"', async () => {
  const documento = await abrirLandingConLaApp(async () => ({
    ok: true,
    json: async () => FECHAS_DE_OTRA_CONVOCATORIA,
  }))
  const ventana = documento.defaultView
  assert.ok(ventana)
  const [dePortada] = botonesInscribete(documento)
  assert.ok(dePortada, 'la landing no tiene un botón "Inscríbete"')

  pulsar(dePortada)
  // En un celular lento, el navegador termina de cargar la página (y avisa con pageshow,
  // sin "persisted") cuando la app ya se está abriendo.
  ventana.dispatchEvent(new ventana.PageTransitionEvent('pageshow', { persisted: false }))

  assert.equal(textoLimpio(dePortada), 'Abriendo la inscripción…')
})

test('con "menos movimiento" en el equipo, la ruedita del botón "Inscríbete" queda quieta', () => {
  const documento = abrirLanding()

  const reglas = [...documento.styleSheets].flatMap((hoja) => [...hoja.cssRules])
  const menosMovimiento = reglas.find(
    (regla): regla is CSSMediaRule =>
      'media' in regla &&
      (regla as CSSMediaRule).media.mediaText === '(prefers-reduced-motion: reduce)',
  )
  const ruedita = [...(menosMovimiento?.cssRules ?? [])].find(
    (regla): regla is CSSStyleRule =>
      'selectorText' in regla && regla.selectorText === '.boton.abriendo::before',
  )

  // Como en la app: se ve la ruedita quieta y el texto "Abriendo la inscripción…".
  assert.equal(ruedita?.style.animation, 'none')
})

test('el botón blanco de la portada cambia de color al pasar el ratón, como los demás', () => {
  const documento = abrirLanding()

  // Los botones rojos se oscurecen; el blanco de la portada pasa al gris claro de la paleta
  // (el rojo del texto sobre ese gris contrasta 5,8:1). Antes la regla de la portada tapaba
  // la de los demás botones y no cambiaba.
  assert.equal(reglaDeEstilo(documento, '.boton:hover')?.style.background, 'var(--rojo-oscuro)')
  assert.equal(
    reglaDeEstilo(documento, '.portada .boton:hover')?.style.backgroundColor,
    'var(--fondo-suave)',
  )
})

test('explica que el recibo llega por correo después de confirmar la preinscripción y que el pago vence el 03/02/2027', () => {
  const documento = abrirLanding()

  const inscripcion = seccion(documento, 'Inscríbete en línea') ?? ''

  // El recibo lo emite a mano el asistente de pagos después de la preinscripción (H8 y H9).
  assert.match(inscripcion, /confirmes tu preinscripción, el área de pagos te enviará tu recibo por correo/)
  assert.match(inscripcion, /Paga y sube tu comprobante en la plataforma de inscripción\./)
  assert.match(inscripcion, /El pago vence el miércoles 3 de febrero de 2027/)
  assert.match(inscripcion, /las preinscripciones sin pago se anulan el jueves 4 de febrero de 2027/)
})

test('la sección "Inscríbete en línea" muestra lo que hay que tener a la mano y los pasos', () => {
  const documento = abrirLanding()

  const inscripcion = elementoDeSeccion(documento, 'Inscríbete en línea')
  const pasos = [...(inscripcion?.querySelectorAll('ol li') ?? [])].map(textoLimpio)

  assert.match(textoLimpio(inscripcion) ?? '', /Ten a la mano tu DNI y una imagen de tu firma/)
  assert.deepEqual(pasos, [
    'Entra con tu número de documento a la plataforma de inscripción.',
    'Revisa y confirma tus datos.',
    'Acepta en línea la declaración jurada del taller.',
    'Sube tu DNI y la imagen de tu firma.',
    'Confirma tu preinscripción.',
  ])
})

test('las preguntas frecuentes se abren y se cierran sin programas', () => {
  const documento = abrirLanding()

  const preguntas = elementoDeSeccion(documento, 'Preguntas frecuentes')
  // details y summary: el navegador las abre y las cierra por sí solo.
  const titulos = [...(preguntas?.querySelectorAll('details > summary') ?? [])].map(textoLimpio)

  assert.deepEqual(titulos, [
    '¿Tengo que sustentar mi Trabajo de Investigación?',
    '¿Aprobar el taller me da el grado de maestro?',
    '¿En qué horarios son las asesorías?',
    '¿Qué pasa si no pago a tiempo?',
  ])
  assert.match(
    textoLimpio(preguntas) ?? '',
    /El informe aprobado de tu asesor te habilita para pasar a la evaluación del jurado/,
  )
  // Las mismas fechas que la sección "Inscríbete en línea", para que no se contradigan.
  assert.match(
    textoLimpio(preguntas) ?? '',
    /El pago vence el miércoles 3 de febrero de 2027\. Las preinscripciones sin pago se anulan el jueves 4 de febrero de 2027\./,
  )
})

test('el contacto solo da el WhatsApp de Ventas, sin correo', () => {
  const documento = abrirLanding()

  const contacto = elementoDeSeccion(documento, 'Contáctanos')
  const enlaces = [...(contacto?.querySelectorAll<HTMLAnchorElement>('a') ?? [])]
  const masInformacion = enlaces.find((enlace) => textoLimpio(enlace) === 'Más información')

  assert.match(masInformacion?.href ?? '', /^https:\/\/wa\.me\/51963896895\b/)
  assert.equal(masInformacion?.target, '_blank')
  assert.equal(masInformacion?.rel, 'noopener noreferrer')
  assert.match(textoLimpio(contacto) ?? '', /WhatsApp: \+51 963 896 895/)
  // Decisión de Joel (12/12): el único canal de atención es WhatsApp.
  assert.doesNotMatch(textoLimpio(documento.body) ?? '', /@/)
  assert.equal(documento.querySelectorAll('a[href^="mailto:"]').length, 0)
})

test('muestra el logo de USMP Virtual con un texto alternativo, arriba y en el pie', () => {
  const documento = abrirLanding()

  const logos = [...documento.querySelectorAll<HTMLImageElement>('header img, footer img')]

  assert.equal(logos.length, 2)
  for (const logo of logos) {
    assert.equal(logo.alt, 'USMP, Universidad de San Martín de Porres | USMP Virtual')
    const archivo = new URL(logo.getAttribute('src') ?? '', import.meta.url)
    assert.ok(existsSync(archivo), `falta el archivo del logo: ${logo.getAttribute('src')}`)
  }
})

test('el pie dice solo "© 2026 Universidad de San Martín de Porres | Todos los derechos reservados"', () => {
  const documento = abrirLanding()

  const pie = documento.querySelector('footer')

  assert.equal(
    textoLimpio(pie),
    '© 2026 Universidad de San Martín de Porres | Todos los derechos reservados',
  )
})

test('usa Poppins, el logo y el ícono desde la propia página, sin pedir nada a otros sitios', () => {
  const documento = abrirLanding()

  const estilos = [...documento.querySelectorAll('style')].map((estilo) => estilo.textContent).join('\n')
  const direccionesEnEstilos = [...estilos.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map(
    ([, direccion]) => direccion ?? '',
  )
  const recursos = [
    ...[...documento.querySelectorAll('img')].map((imagen) => imagen.getAttribute('src') ?? ''),
    ...[...documento.querySelectorAll('link[href]')].map((enlace) => enlace.getAttribute('href') ?? ''),
    ...direccionesEnEstilos,
  ]

  // Así nadie de afuera (por ejemplo, Google Fonts) se entera de quién visita la página.
  assert.deepEqual(direccionesEnEstilos.sort(), [
    'fuentes/poppins-latin-400-normal.woff2',
    'fuentes/poppins-latin-700-normal.woff2',
  ])
  assert.match(estilos, /font-family: Poppins/)
  for (const recurso of recursos) {
    assert.doesNotMatch(recurso, /^([a-z]+:)?\/\//, `pide un recurso a otro sitio: ${recurso}`)
    assert.ok(existsSync(new URL(recurso, import.meta.url)), `falta el archivo: ${recurso}`)
  }
})

test('la foto de asesoría virtual ocupa el ancho del texto, para no salirse de la pantalla del celular', () => {
  const documento = abrirLanding()

  const foto = documento.querySelector('picture img')
  const estilo = documento.defaultView?.getComputedStyle(foto!)

  // Sin esto, el navegador la muestra a sus 700 px y la página se mueve de lado.
  assert.equal(estilo?.width, '100%')
  assert.equal(estilo?.height, 'auto')
})

test('el pie deja espacio para que el botón flotante de WhatsApp no tape su texto', () => {
  const documento = abrirLanding()

  const pie = documento.querySelector('footer')

  // El botón mide 3.5 rem y flota a 1 rem del borde inferior: el pie deja 6 rem (96 px).
  assert.equal(documento.defaultView?.getComputedStyle(pie!).paddingBottom, '96px')
})

test('las listas sin viñetas se siguen anunciando como listas en los lectores de pantalla', () => {
  const documento = abrirLanding()

  // Safari con VoiceOver deja de anunciar como lista una lista sin viñetas, salvo con role="list".
  const listasSinVinetas = [...documento.querySelectorAll('.tarjetas, .ruta ol, .pasos')]

  assert.equal(listasSinVinetas.length, 4)
  for (const lista of listasSinVinetas) assert.equal(lista.getAttribute('role'), 'list')
})

test('el foco del botón flotante de WhatsApp se ve sobre la portada roja', () => {
  const documento = abrirLanding()

  const foco = reglaDeEstilo(documento, '#whatsapp:focus-visible')

  // Contorno blanco con un anillo negro: se distingue sobre el rojo, el verde y el blanco
  // (el contorno naranja general apenas contrasta 1.85:1 con el rojo de la portada).
  assert.equal(foco?.style.outlineColor, 'rgb(255, 255, 255)')
  assert.match(foco?.style.boxShadow ?? '', /rgb\(0, 0, 0\)/)
})

test('la landing no tiene formularios ni campos, y su único programa es el suyo, el que pide las fechas', () => {
  const documento = abrirLanding()

  // Así no puede pedir ni guardar datos personales: los datos se piden solo en la app.
  const elementos = documento.querySelectorAll('form, input, textarea, select, iframe')
  // Desde el 12/12 la página pide las fechas a la app (BD_Calendario). Ese programa va
  // escrito en la misma página: ninguno se descarga de otro sitio.
  const programas = [...documento.querySelectorAll('script')]

  assert.deepEqual([...elementos].map((elemento) => elemento.tagName), [])
  assert.equal(programas.length, 1)
  assert.equal(programas[0]?.hasAttribute('src'), false)
  assert.match(programas[0]?.textContent ?? '', /\?datos=calendario/)
})

test('no prepara la página para publicar sin una dirección de app de Apps Script', () => {
  const direccionesInvalidas = [
    '',
    'https://example.com/inscripcion',
    'http://script.google.com/macros/s/IdDeImplementacionDePrueba/exec',
    // La forma con el dominio de la universidad puede pedir iniciar sesión con una cuenta
    // institucional, y los egresados entran sin ella: se usa la forma general.
    'https://script.google.com/a/macros/example.com/s/IdDeImplementacionDePrueba/exec',
    `${DIRECCION_DE_APP_DE_PRUEBA}" onclick="alert(1)`,
  ]

  for (const direccion of direccionesInvalidas) {
    assert.throws(() => prepararLanding(LANDING, direccion), /dirección de la app/, direccion)
  }
})

test('el botón flotante de WhatsApp es solo el logo y abre un chat con el número de Ventas', () => {
  const documento = abrirLanding()

  const boton = documento.querySelector<HTMLAnchorElement>('a#whatsapp')
  const logo = boton?.querySelector('img')

  assert.equal(`${boton?.origin}${boton?.pathname}`, 'https://wa.me/51963896895')
  // Sin texto a la vista (Joel, 12/12). Los lectores de pantalla leen el texto alternativo.
  assert.equal(textoLimpio(boton), '')
  assert.equal(logo?.alt, 'Escríbenos por WhatsApp')
  assert.ok(existsSync(new URL(logo?.getAttribute('src') ?? '', import.meta.url)))
  assert.equal(boton?.target, '_blank')
  assert.equal(boton?.rel, 'noopener noreferrer')
  // Flotante: queda fijo en la pantalla mientras se recorre la página.
  assert.equal(documento.defaultView?.getComputedStyle(boton!).position, 'fixed')
})

test('el WhatsApp abre el chat con un mensaje ya escrito sobre el taller', () => {
  const documento = abrirLanding()

  const enlacesAWhatsApp = [...documento.querySelectorAll<HTMLAnchorElement>('a')].filter(
    (enlace) => enlace.hostname === 'wa.me',
  )

  // Ventas sabe de dónde viene el contacto. El mensaje no lleva datos personales.
  assert.equal(enlacesAWhatsApp.length, 2)
  for (const enlace of enlacesAWhatsApp) {
    assert.equal(
      new URL(enlace.href).searchParams.get('text'),
      'Hola, solicito más información del Taller de Trabajo de Investigación.',
    )
  }
})

test('la página está en español y se adapta al ancho del celular', () => {
  const documento = abrirLanding()

  assert.equal(documento.documentElement.lang, 'es')
  assert.equal(
    documento.querySelector('meta[name="viewport"]')?.getAttribute('content'),
    'width=device-width, initial-scale=1',
  )
})
