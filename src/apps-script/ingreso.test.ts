import assert from 'node:assert/strict'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import { paginaDeIngreso } from '../empaquetado/empaquetar.ts'

// La página tal como se sube a Apps Script, con el texto del Anexo 3 en la DJ.
const PAGINA_DE_INGRESO = await paginaDeIngreso()

type Responder = (datos: unknown) => unknown

type Manejador = (valor: unknown) => void

// Llama al responder de una función del servidor y entrega su resultado. Si el
// responder lanza un error, la llamada falla como cuando no hay conexión.
function responderAlInstante(responder: Responder, alTenerExito: Manejador, alFallar: Manejador) {
  return (datos: unknown) => {
    let resultado: unknown
    try {
      resultado = responder(datos)
    } catch (error) {
      alFallar(error)
      return
    }
    alTenerExito(resultado)
  }
}

function funcionesAlInstante(
  funciones: Record<string, Responder>,
  alTenerExito: Manejador,
  alFallar: Manejador,
) {
  return Object.fromEntries(
    Object.entries(funciones).map(([nombre, responder]) => [
      nombre,
      responderAlInstante(responder, alTenerExito, alFallar),
    ]),
  )
}

// Como google.script.run: se encadena con withSuccessHandler y withFailureHandler
// y luego se llama a la función del servidor.
function servidorEnMemoria(funciones: Record<string, Responder>) {
  const crearLlamada = (alTenerExito: Manejador, alFallar: Manejador): Record<string, unknown> => ({
    withSuccessHandler: (manejador: Manejador) => crearLlamada(manejador, alFallar),
    withFailureHandler: (manejador: Manejador) => crearLlamada(alTenerExito, manejador),
    ...funcionesAlInstante(funciones, alTenerExito, alFallar),
  })
  return crearLlamada(
    () => {},
    () => {},
  )
}

// Un servidor cuya función funcionQueTarda todavía no responde: guarda cada llamada para
// responderla después. Las funciones de alInstante responden en el momento.
function servidorQueTarda(
  funcionQueTarda = 'ingresarALaApp',
  alInstante: Record<string, Responder> = {},
) {
  const llamadas: { datos: unknown; responder: Manejador; fallar: Manejador }[] = []
  const crearLlamada = (alTenerExito: Manejador, alFallar: Manejador): Record<string, unknown> => ({
    withSuccessHandler: (manejador: Manejador) => crearLlamada(manejador, alFallar),
    withFailureHandler: (manejador: Manejador) => crearLlamada(alTenerExito, manejador),
    ...funcionesAlInstante(alInstante, alTenerExito, alFallar),
    [funcionQueTarda]: (datos: unknown) =>
      llamadas.push({ datos, responder: alTenerExito, fallar: alFallar }),
  })
  return {
    run: crearLlamada(
      () => {},
      () => {},
    ),
    llamadas,
  }
}

function abrirPaginaDeIngreso(responder: Responder) {
  return abrirPaginaConServidor(servidorEnMemoria({ ingresarALaApp: responder }))
}

function abrirPaginaConServidor(run: unknown) {
  return new JSDOM(PAGINA_DE_INGRESO, {
    runScripts: 'dangerously',
    beforeParse(window) {
      Object.assign(window, { google: { script: { run } } })
    },
  })
}

function ingresar(dom: JSDOM, documento: string, fechaNacimiento: string): void {
  const { document } = dom.window
  document.querySelector<HTMLInputElement>('#documento')!.value = documento
  document.querySelector<HTMLInputElement>('#fecha-de-nacimiento')!.value = fechaNacimiento
  document.querySelector('form')!.requestSubmit()
}

// Lo que responde ingresarALaApp a quien puede inscribirse (H4).
const BIENVENIDA = {
  reconocido: true,
  puedeInscribirse: true,
  mensaje: 'Bienvenido(a), Egresada de Prueba',
  datos: {
    nombres: 'Egresada de Prueba',
    apellidoPaterno: 'Ficticia',
    apellidoMaterno: 'Inventada',
    correoPersonal: 'e*****@example.com',
    celular: '******000',
  },
  sesion: 'sesion-ficticia-1',
}

function valorDe(dom: JSDOM, id: string): string | undefined {
  return dom.window.document.querySelector<HTMLInputElement>(`#${id}`)?.value
}

test('tras ingresar, la página muestra "Confirma tus datos" con los nombres y apellidos para corregir y el correo y el celular ocultos', () => {
  const dom = abrirPaginaDeIngreso(() => BIENVENIDA)
  const { document } = dom.window
  const seccion = document.querySelector<HTMLElement>('#confirmar-datos')
  assert.equal(seccion?.hidden, true, 'antes de ingresar no se ve')

  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(seccion?.hidden, false)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-ingreso')?.hidden, true)
  assert.equal(seccion?.querySelector('h2')?.textContent, 'Confirma tus datos')
  assert.deepEqual(
    ['nombres', 'apellido-paterno', 'apellido-materno', 'correo-personal', 'celular'].map((id) =>
      valorDe(dom, id),
    ),
    ['Egresada de Prueba', 'Ficticia', 'Inventada', '', ''],
  )
  assert.equal(document.querySelector('#correo-registrado')?.textContent, 'e*****@example.com')
  assert.equal(document.querySelector('#celular-registrado')?.textContent, '******000')
  dom.window.close()
})

function confirmar(dom: JSDOM, cambios: Record<string, string> = {}): void {
  const { document } = dom.window
  for (const [id, valor] of Object.entries(cambios)) {
    document.querySelector<HTMLInputElement>(`#${id}`)!.value = valor
  }
  document.querySelector<HTMLFormElement>('#formulario-de-datos')!.requestSubmit()
}

test('la página envía a confirmarDatos el código de sesión y los datos del formulario', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: (datos) => {
        recibidos.push(datos)
        return { confirmado: true, mensaje: 'Gracias. Tus datos están confirmados.' }
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom, { 'apellido-materno': 'Corregida', 'correo-personal': 'nuevo@example.com' })

  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    {
      sesion: 'sesion-ficticia-1',
      nombres: 'Egresada de Prueba',
      apellidoPaterno: 'Ficticia',
      apellidoMaterno: 'Corregida',
      correoPersonal: 'nuevo@example.com',
      celular: '',
    },
  ])
  dom.window.close()
})

test('la página muestra la respuesta de confirmarDatos como texto, sin interpretar HTML', () => {
  const mensajeConHtml = '<img src="x" onerror="window.atacado = true">Gracias'
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => ({ confirmado: true, mensaje: mensajeConHtml }),
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom)

  const { document } = dom.window
  assert.equal(document.querySelector('#mensaje-de-datos')?.textContent, mensajeConHtml)
  assert.equal(document.querySelector('img'), null)
  dom.window.close()
})

test('si la llamada a confirmarDatos falla, la página muestra un mensaje amable y permite volver a intentar', () => {
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => {
        llamadas += 1
        throw new Error('NetworkError: Connection failure due to HTTP 0')
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom)
  confirmar(dom)

  assert.equal(
    dom.window.document.querySelector('#mensaje-de-datos')?.textContent,
    'No pudimos conectarnos. Revisa tu conexión a internet e inténtalo de nuevo, o escríbenos por WhatsApp.',
  )
  assert.equal(llamadas, 2)
  dom.window.close()
})

test('mientras espera la respuesta de confirmarDatos, la página no vuelve a enviar', () => {
  const servidor = servidorQueTarda('confirmarDatos', { ingresarALaApp: () => BIENVENIDA })
  const dom = abrirPaginaConServidor(servidor.run)
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom, { celular: '12' })
  confirmar(dom, { celular: '12' })
  assert.equal(servidor.llamadas.length, 1)

  servidor.llamadas[0]?.responder({ confirmado: false, mensaje: 'Revisa tu celular.' })
  confirmar(dom, { celular: '900000001' })
  assert.equal(servidor.llamadas.length, 2, 'con la respuesta, puede corregir y volver a enviar')
  dom.window.close()
})

test('si la sesión venció, la página vuelve a mostrar el ingreso con el mensaje del servidor', () => {
  const sesionVencida = {
    confirmado: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  }
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => BIENVENIDA, confirmarDatos: () => sesionVencida }),
  )
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#confirmar-datos')?.hidden, true)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-ingreso')?.hidden, false)
  assert.equal(document.querySelector('#mensaje')?.textContent, sesionVencida.mensaje)
  dom.window.close()
})

test('al mostrar "Confirma tus datos", la página empieza con el correo, el celular y el mensaje vacíos', () => {
  const respuestas = [
    { confirmado: true, mensaje: 'Gracias. Tus datos están confirmados.' },
    { confirmado: false, sesionVencida: true, mensaje: 'Tu sesión venció.' },
  ]
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => BIENVENIDA, confirmarDatos: () => respuestas.shift() }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom, { 'correo-personal': 'nuevo@example.com', celular: '900000001' })
  confirmar(dom)

  ingresar(dom, '00000001', '16/03/1990')

  assert.deepEqual(
    [
      valorDe(dom, 'correo-personal'),
      valorDe(dom, 'celular'),
      dom.window.document.querySelector('#mensaje-de-datos')?.textContent,
    ],
    ['', '', ''],
  )
  dom.window.close()
})

test('sin correo o celular registrado, "Confirma tus datos" dice "ninguno" y pide escribirlo', () => {
  // Joel (13/12): la DJ siempre lleva el correo y el celular.
  const sinCorreoNiCelular = {
    ...BIENVENIDA,
    datos: { ...BIENVENIDA.datos, correoPersonal: '', celular: '' },
  }
  const dom = abrirPaginaDeIngreso(() => sinCorreoNiCelular)

  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(textoDe(dom, 'correo-registrado'), 'ninguno; escríbelo para continuar')
  assert.equal(textoDe(dom, 'celular-registrado'), 'ninguno; escríbelo para continuar')
  dom.window.close()
})

// Lo que responde confirmarDatos cuando confirma (H5): los datos que lleva la DJ.
const CONFIRMACION_CON_DJ = {
  confirmado: true,
  mensaje: 'Gracias. Tus datos están confirmados.',
  declaracion: {
    nombreCompleto: 'Egresada de Prueba Ficticia Inventada',
    documento: '*****000',
    maestria: 'Maestría en Solución de Conflictos',
    correo: 'e*****@example.com',
    celular: '******000',
  },
}

function textoDe(dom: JSDOM, id: string): string | null | undefined {
  return dom.window.document.querySelector(`#${id}`)?.textContent
}

test('tras confirmar sus datos, la página muestra la DJ con el nombre, la maestría y el documento y el celular ocultos', () => {
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => BIENVENIDA, confirmarDatos: () => CONFIRMACION_CON_DJ }),
  )
  const { document } = dom.window
  const seccion = document.querySelector<HTMLElement>('#declaracion-jurada')
  ingresar(dom, '00000000', '15/03/1990')
  assert.equal(seccion?.hidden, true, 'antes de confirmar los datos no se ve')

  confirmar(dom)

  assert.equal(seccion?.hidden, false)
  assert.equal(document.querySelector<HTMLElement>('#confirmar-datos')?.hidden, true)
  assert.deepEqual(
    ['dj-nombre', 'dj-documento', 'dj-maestria', 'dj-celular'].map((id) => textoDe(dom, id)),
    [
      'Egresada de Prueba Ficticia Inventada',
      '*****000',
      'Maestría en Solución de Conflictos',
      '******000',
    ],
  )
  dom.window.close()
})

test('la DJ de la página muestra el correo electrónico en parte oculto', () => {
  // Joel (13/12): la "Dirección" del Anexo 3 es la dirección de correo electrónico.
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => BIENVENIDA, confirmarDatos: () => CONFIRMACION_CON_DJ }),
  )
  ingresar(dom, '00000000', '15/03/1990')

  confirmar(dom)

  assert.equal(textoDe(dom, 'dj-correo'), 'e*****@example.com')
  assert.match(
    dom.window.document.querySelector('#declaracion-jurada')?.textContent ?? '',
    /correo electrónico/,
  )
  dom.window.close()
})

test('la DJ de la página tiene las once declaraciones del Anexo 3 y el párrafo final', () => {
  const dom = abrirPaginaDeIngreso(() => BIENVENIDA)
  const { document } = dom.window
  // Un fragmento de cada declaración del Anexo 3 del documento del taller, en orden.
  const fragmentos = [
    'Las copias fotostáticas que adjunto corresponden a documentos válidos y auténticos. (DNI)',
    'No tengo ningún tipo de deudas pendientes con la USMP.',
    'si acumulo más del 30% de inasistencias, quedaré automáticamente desaprobado',
    'presentar la propuesta del proyecto a desarrollar solo durante la duración del Taller',
    // Joel (19/12, P28): "del trabajo de investigación" donde el Anexo 3 dice "de la tesis".
    'estaré sujeto a las evaluaciones del avance del trabajo de investigación',
    // Joel (13/12, pregunta 29): el nombre y el precio del taller, no "Taller de Tesis".
    'Acepto que el costo del Taller Trabajo de Investigación es de S/ 4,600.',
    'solo podré solicitar mi retiro hasta la primera semana de iniciado el taller',
    'Derecho de grado académico: S/.2340 para Maestría.',
    'la nota o el informe aprobado del asesor solo lo declara apto',
    'tendré una segunda oportunidad para levantar las observaciones',
    'el cronograma de entrega de documentos a los jurados evaluadores podrá ser modificado',
  ]
  const declaraciones = [...document.querySelectorAll('#dj-declaraciones > li')].map((li) =>
    li.textContent?.replace(/\s+/g, ' '),
  )

  assert.equal(declaraciones.length, fragmentos.length)
  fragmentos.forEach((fragmento, indice) => {
    assert.ok(declaraciones[indice]?.includes(fragmento), `declaración ${indice + 1}`)
  })
  assert.match(
    document.querySelector('#declaracion-jurada')?.textContent?.replace(/\s+/g, ' ') ?? '',
    /DECLARO BAJO JURAMENTO QUE:.*Declaro finalmente, que esta declaración expresa la verdad/,
  )
  dom.window.close()
})

function aceptar(dom: JSDOM, acepto: boolean): void {
  const { document } = dom.window
  document.querySelector<HTMLInputElement>('#acepto')!.checked = acepto
  document.querySelector<HTMLFormElement>('#formulario-de-declaracion')!.requestSubmit()
}

test('la página envía a aceptarDeclaracion solo el código de sesión y si marcó "Acepto"', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: (datos) => {
        recibidos.push(datos)
        // Como el servidor: sin "Acepto" no acepta, y la casilla sigue a la vista.
        return { aceptado: (datos as { acepto: boolean }).acepto, mensaje: 'Respuesta ficticia.' }
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)

  aceptar(dom, false)
  aceptar(dom, true)

  // La "Dirección" del Anexo 3 es el correo, que ya se confirmó: no hay campo de dirección.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { sesion: 'sesion-ficticia-1', acepto: false },
    { sesion: 'sesion-ficticia-1', acepto: true },
  ])
  assert.equal(dom.window.document.querySelector('#direccion'), null)
  dom.window.close()
})

test('la página muestra la respuesta de aceptarDeclaracion como texto, sin interpretar HTML', () => {
  const mensajeConHtml = '<img src="x" onerror="window.atacado = true">Gracias'
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => ({ aceptado: true, mensaje: mensajeConHtml }),
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)

  aceptar(dom, true)

  assert.equal(textoDe(dom, 'mensaje-de-declaracion'), mensajeConHtml)
  assert.equal(dom.window.document.querySelector('img'), null)
  dom.window.close()
})

test('si la llamada a aceptarDeclaracion falla, la página muestra un mensaje amable y permite volver a intentar', () => {
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => {
        llamadas += 1
        throw new Error('NetworkError: Connection failure due to HTTP 0')
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)

  aceptar(dom, true)
  aceptar(dom, true)

  assert.equal(
    textoDe(dom, 'mensaje-de-declaracion'),
    'No pudimos conectarnos. Revisa tu conexión a internet e inténtalo de nuevo, o escríbenos por WhatsApp.',
  )
  assert.equal(llamadas, 2)
  dom.window.close()
})

test('mientras espera la respuesta de aceptarDeclaracion, la página no vuelve a enviar', () => {
  const servidor = servidorQueTarda('aceptarDeclaracion', {
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
  })
  const dom = abrirPaginaConServidor(servidor.run)
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)

  aceptar(dom, true)
  aceptar(dom, true)
  assert.equal(servidor.llamadas.length, 1, 'un segundo envío guardaría otra aceptación')

  servidor.llamadas[0]?.fallar(new Error('NetworkError: Connection failure due to HTTP 0'))
  aceptar(dom, true)
  assert.equal(servidor.llamadas.length, 2, 'con la respuesta, puede volver a enviar')
  dom.window.close()
})

test('si la sesión venció al aceptar la DJ, la página vuelve a mostrar el ingreso con el mensaje del servidor', () => {
  const sesionVencida = {
    aceptado: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  }
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => sesionVencida,
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)

  aceptar(dom, true)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#declaracion-jurada')?.hidden, true)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-ingreso')?.hidden, false)
  assert.equal(textoDe(dom, 'mensaje'), sesionVencida.mensaje)
  dom.window.close()
})

test('al mostrar la DJ, la página empieza con la casilla sin marcar y sin mensaje', () => {
  // En una computadora compartida, quien llega después no encuentra la aceptación de otro.
  const respuestas = [
    { aceptado: false, mensaje: 'Tuvimos un problema al registrar tu aceptación.' },
    { aceptado: false, sesionVencida: true, mensaje: 'Tu sesión venció.' },
  ]
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => respuestas.shift(),
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)
  aceptar(dom, true)
  aceptar(dom, true)

  ingresar(dom, '00000001', '16/03/1990')
  confirmar(dom)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#declaracion-jurada')?.hidden, false)
  assert.equal(document.querySelector<HTMLInputElement>('#acepto')?.checked, false)
  assert.equal(textoDe(dom, 'mensaje-de-declaracion'), '')
  dom.window.close()
})

test('tras aceptar la DJ, la página oculta la casilla y el botón y no deja volver a enviarla', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: (datos) => {
        recibidos.push(datos)
        return { aceptado: true, mensaje: 'Gracias. Registramos que aceptaste la declaración jurada.' }
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)

  aceptar(dom, true)
  aceptar(dom, true)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-declaracion')?.hidden, true)
  assert.equal(textoDe(dom, 'mensaje-de-declaracion'), 'Gracias. Registramos que aceptaste la declaración jurada.')
  assert.equal(recibidos.length, 1)
  dom.window.close()
})

// H6: lo que responde aceptarDeclaracion cuando registra la aceptación.
const DECLARACION_ACEPTADA = {
  aceptado: true,
  mensaje: 'Gracias. Registramos que aceptaste la declaración jurada.',
}

// Un servidor en el que el egresado ya puede llegar a "Sube tu documento de identidad y tu firma".
function servidorHastaLosDocumentos(subirDocumento: Responder = () => ({ subido: true, mensaje: '' })) {
  return servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    subirDocumento,
  })
}

test('tras aceptar la DJ, la página deja de mostrar la DJ y muestra "Sube tu documento de identidad y tu firma"', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())
  const { document } = dom.window
  const seccion = document.querySelector<HTMLElement>('#subir-documentos')
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)
  assert.equal(seccion?.hidden, true, 'antes de aceptar la DJ no se ve')

  aceptar(dom, true)

  // En una computadora compartida, la DJ con los datos en parte ocultos no queda a la vista.
  assert.equal(document.querySelector<HTMLElement>('#declaracion-jurada')?.hidden, true)
  assert.equal(seccion?.hidden, false)
  assert.equal(seccion?.querySelector('h2')?.textContent, 'Sube tu documento de identidad y tu firma')
  dom.window.close()
})

test('la página pide el documento de identidad por ambas caras en un solo archivo', () => {
  // Joel (13/12, pregunta 32): como la copia de DNI que la USMP suele pedir.
  const dom = abrirPaginaDeIngreso(() => BIENVENIDA)

  const texto = textoDe(dom, 'formulario-de-identidad')?.replace(/\s+/g, ' ')

  assert.match(texto ?? '', /por ambas caras, en un solo archivo/)
  dom.window.close()
})

test('cada selector de archivos ofrece solo los formatos permitidos', () => {
  const dom = abrirPaginaDeIngreso(() => BIENVENIDA)
  const { document } = dom.window
  const selector = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)

  const selectores = ['archivo-de-identidad', 'archivo-de-firma'].map((id) => ({
    tipo: selector(id)?.type,
    acepta: selector(id)?.accept,
  }))

  // La firma va dentro del PDF de la DJ (H7): solo imágenes.
  assert.deepEqual(selectores, [
    { tipo: 'file', acepta: 'application/pdf,image/png,image/jpeg' },
    { tipo: 'file', acepta: 'image/png,image/jpeg' },
  ])
  dom.window.close()
})

// Archivos ficticios, con los primeros bytes de cada formato.
const PDF_FICTICIO = [...Buffer.from('%PDF-1.7\ndocumento de identidad ficticio')]
const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]
const enBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64')

// Como en la página: entra, confirma sus datos y acepta la DJ.
function llegarALosDocumentos(dom: JSDOM): void {
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)
  aceptar(dom, true)
}

// Como si el egresado eligiera un archivo de su computadora en el selector con ese id.
// jsdom no deja elegir archivos: el selector los guarda aquí y, como en el navegador,
// los suelta cuando la página le pone el valor vacío.
function elegirArchivo(dom: JSDOM, id: string, bytes: number[], nombre: string, tipo: string): void {
  const archivo = new dom.window.File([new Uint8Array(bytes)], nombre, { type: tipo })
  const selector = dom.window.document.querySelector<HTMLInputElement>(`#${id}`)!
  let elegidos = [archivo]
  Object.defineProperty(selector, 'files', { get: () => elegidos, configurable: true })
  Object.defineProperty(selector, 'value', {
    get: () => {
      const [primero] = elegidos
      return primero ? `C:\\fakepath\\${primero.name}` : ''
    },
    set: (valor: string) => {
      if (valor === '') elegidos = []
    },
    configurable: true,
  })
}

function subir(dom: JSDOM, formulario: 'identidad' | 'firma'): void {
  dom.window.document.querySelector<HTMLFormElement>(`#formulario-de-${formulario}`)!.requestSubmit()
}

// La página lee el archivo antes de enviarlo, y leer toma un momento: espera a que se
// cumpla la condición, o falla a los 2 segundos.
async function esperarHasta(condicion: () => boolean): Promise<void> {
  const limite = Date.now() + 2000
  while (!condicion()) {
    if (Date.now() > limite) throw new Error('La condición no se cumplió a tiempo.')
    await new Promise((resolver) => setTimeout(resolver, 5))
  }
}

test('la página envía a subirDocumento el código de sesión, cuál documento es y el contenido del archivo, sin su nombre', async () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos((datos) => {
      recibidos.push(datos)
      return { subido: true, mensaje: 'Respuesta ficticia.' }
    }),
  )
  llegarALosDocumentos(dom)

  elegirArchivo(dom, 'archivo-de-identidad', PDF_FICTICIO, 'DNI de Egresada de Prueba.pdf', 'application/pdf')
  subir(dom, 'identidad')
  await esperarHasta(() => recibidos.length === 1)
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'Firma de Egresada de Prueba.png', 'image/png')
  subir(dom, 'firma')
  await esperarHasta(() => recibidos.length === 2)

  // El nombre del archivo puede traer el nombre del egresado: no se envía.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { sesion: 'sesion-ficticia-1', cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) },
    { sesion: 'sesion-ficticia-1', cual: 'firma', contenido: enBase64(PNG_FICTICIO) },
  ])
  dom.window.close()
})

test('sin un archivo elegido, la página lo pide y no llama al servidor', async () => {
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return { subido: true, mensaje: 'Respuesta ficticia.' }
    }),
  )
  llegarALosDocumentos(dom)

  subir(dom, 'identidad')
  subir(dom, 'firma')
  // Por si la página intentara leer un archivo: leer toma un momento.
  await new Promise((resolver) => setTimeout(resolver, 50))

  assert.equal(llamadas, 0)
  assert.deepEqual(
    [textoDe(dom, 'mensaje-de-identidad'), textoDe(dom, 'mensaje-de-firma')],
    ['Elige un archivo antes de subirlo.', 'Elige un archivo antes de subirlo.'],
  )
  dom.window.close()
})

test('un archivo de más de 10 MB se rechaza en la página, sin enviarlo', async () => {
  // Así no espera a que suba por datos móviles un archivo que el servidor va a rechazar.
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return { subido: true, mensaje: 'Respuesta ficticia.' }
    }),
  )
  llegarALosDocumentos(dom)
  const pesado = [...PNG_FICTICIO, ...new Array<number>(10 * 1024 * 1024).fill(0)]

  elegirArchivo(dom, 'archivo-de-firma', pesado, 'firma.png', 'image/png')
  subir(dom, 'firma')
  await new Promise((resolver) => setTimeout(resolver, 50))

  assert.equal(llamadas, 0)
  assert.equal(
    textoDe(dom, 'mensaje-de-firma'),
    'El archivo pesa más de 10 MB. Elige uno más liviano, por ejemplo una foto con menos resolución.',
  )
  dom.window.close()
})

test('la página muestra la respuesta de subirDocumento como texto, sin interpretar HTML', async () => {
  const mensajeConHtml = '<img src="x" onerror="window.atacado = true">Recibimos tu firma.'
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return { subido: true, mensaje: mensajeConHtml }
    }),
  )
  llegarALosDocumentos(dom)

  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')
  subir(dom, 'firma')
  await esperarHasta(() => llamadas === 1)

  assert.equal(textoDe(dom, 'mensaje-de-firma'), mensajeConHtml)
  assert.equal(dom.window.document.querySelector('img'), null)
  dom.window.close()
})

test('tras subir un archivo, la página vacía su selector y deja el otro como estaba', async () => {
  // En una computadora compartida, el nombre del archivo elegido puede decir de quién es.
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return { subido: true, mensaje: 'Recibimos tu firma.' }
    }),
  )
  llegarALosDocumentos(dom)
  elegirArchivo(dom, 'archivo-de-identidad', PDF_FICTICIO, 'dni.pdf', 'application/pdf')
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')

  subir(dom, 'firma')
  await esperarHasta(() => llamadas === 1)

  const elegidos = (id: string) => dom.window.document.querySelector<HTMLInputElement>(`#${id}`)?.files?.length
  assert.equal(elegidos('archivo-de-firma'), 0)
  assert.equal(elegidos('archivo-de-identidad'), 1)
  assert.equal(textoDe(dom, 'mensaje-de-firma'), 'Recibimos tu firma.')
  dom.window.close()
})

test('si no se puede leer el archivo elegido, la página pide elegir otro y no llama al servidor', async () => {
  // Por ejemplo, un archivo de la nube que el celular no llegó a descargar.
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return { subido: true, mensaje: 'Recibimos tu firma.' }
    }),
  )
  const { window } = dom
  class LectorQueFalla extends window.EventTarget {
    readAsDataURL(): void {
      setTimeout(() => this.dispatchEvent(new window.Event('error')))
    }
  }
  Object.defineProperty(window, 'FileReader', { value: LectorQueFalla, configurable: true })
  llegarALosDocumentos(dom)
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')

  subir(dom, 'firma')

  const pideOtro = 'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.'
  await esperarHasta(() => textoDe(dom, 'mensaje-de-firma') === pideOtro)
  assert.equal(llamadas, 0)
  dom.window.close()
})

test('si la llamada a subirDocumento falla, la página muestra un mensaje amable y permite volver a intentar', async () => {
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      throw new Error('NetworkError: Connection failure due to HTTP 0')
    }),
  )
  llegarALosDocumentos(dom)
  elegirArchivo(dom, 'archivo-de-identidad', PDF_FICTICIO, 'documento.pdf', 'application/pdf')

  subir(dom, 'identidad')
  await esperarHasta(() => llamadas === 1)
  subir(dom, 'identidad')
  await esperarHasta(() => llamadas === 2)

  assert.equal(
    textoDe(dom, 'mensaje-de-identidad'),
    'No pudimos conectarnos. Revisa tu conexión a internet e inténtalo de nuevo, o escríbenos por WhatsApp.',
  )
  dom.window.close()
})

test('mientras espera la respuesta de subirDocumento, la página no vuelve a enviar y avisa que está subiendo el archivo', async () => {
  const servidor = servidorQueTarda('subirDocumento', {
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
  })
  const dom = abrirPaginaConServidor(servidor.run)
  llegarALosDocumentos(dom)
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')

  subir(dom, 'firma')
  await esperarHasta(() => servidor.llamadas.length === 1)
  // Un archivo grande por datos móviles puede tardar: el egresado sabe que está subiendo.
  assert.equal(textoDe(dom, 'mensaje-de-firma'), 'Subiendo tu archivo…')
  subir(dom, 'firma')
  await new Promise((resolver) => setTimeout(resolver, 50))
  assert.equal(servidor.llamadas.length, 1, 'un segundo envío guardaría otro archivo')

  servidor.llamadas[0]?.fallar(new Error('NetworkError: Connection failure due to HTTP 0'))
  subir(dom, 'firma')
  await esperarHasta(() => servidor.llamadas.length === 2)
  dom.window.close()
})

const SESION_VENCIDA_AL_SUBIR = {
  subido: false,
  sesionVencida: true,
  mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
}

test('si la sesión venció al subir un archivo, la página vuelve a mostrar el ingreso con el mensaje del servidor', async () => {
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return SESION_VENCIDA_AL_SUBIR
    }),
  )
  llegarALosDocumentos(dom)
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')

  subir(dom, 'firma')
  await esperarHasta(() => llamadas === 1)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#subir-documentos')?.hidden, true)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-ingreso')?.hidden, false)
  assert.equal(textoDe(dom, 'mensaje'), SESION_VENCIDA_AL_SUBIR.mensaje)
  dom.window.close()
})

test('tras aceptar la DJ y volver al ingreso, la siguiente persona ve la casilla y el botón de la DJ', async () => {
  // En una computadora compartida, quien llega después también tiene que poder aceptarla.
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return SESION_VENCIDA_AL_SUBIR
    }),
  )
  llegarALosDocumentos(dom)
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')
  subir(dom, 'firma')
  await esperarHasta(() => llamadas === 1)

  ingresar(dom, '00000001', '16/03/1990')
  confirmar(dom)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#declaracion-jurada')?.hidden, false)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-declaracion')?.hidden, false)
  assert.equal(document.querySelector<HTMLButtonElement>('#formulario-de-declaracion button')?.disabled, false)
  dom.window.close()
})

test('al mostrar "Sube tu documento de identidad y tu firma", la página empieza sin archivos elegidos ni mensajes', async () => {
  // En una computadora compartida, quien llega después no sube por error el DNI de otro.
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorHastaLosDocumentos(() => {
      llamadas += 1
      return SESION_VENCIDA_AL_SUBIR
    }),
  )
  llegarALosDocumentos(dom)
  subir(dom, 'identidad')
  elegirArchivo(dom, 'archivo-de-identidad', PDF_FICTICIO, 'dni.pdf', 'application/pdf')
  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')
  subir(dom, 'firma')
  await esperarHasta(() => llamadas === 1)

  ingresar(dom, '00000001', '16/03/1990')
  confirmar(dom)
  aceptar(dom, true)

  const { document } = dom.window
  const elegidos = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)?.files?.length
  assert.equal(document.querySelector<HTMLElement>('#subir-documentos')?.hidden, false)
  assert.equal(elegidos('archivo-de-identidad'), 0)
  assert.equal(elegidos('archivo-de-firma'), 0)
  assert.equal(textoDe(dom, 'mensaje-de-identidad'), '')
  assert.equal(textoDe(dom, 'mensaje-de-firma'), '')
  dom.window.close()
})

// H7: el egresado descarga su DJ en PDF.
test('en el paso de documentos hay un botón "Descargar mi declaración jurada"', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())

  llegarALosDocumentos(dom)

  const seccion = dom.window.document.querySelector<HTMLElement>('#subir-documentos')
  assert.equal(seccion?.hidden, false)
  assert.equal(
    seccion?.querySelector('#formulario-de-descarga button')?.textContent,
    'Descargar mi declaración jurada',
  )
  dom.window.close()
})

function descargar(dom: JSDOM): void {
  dom.window.document.querySelector<HTMLFormElement>('#formulario-de-descarga')!.requestSubmit()
}

// Un servidor en el que el egresado llega a los documentos y descarga su DJ.
function servidorConLaDescarga(descargarDeclaracion: Responder) {
  return servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    descargarDeclaracion,
  })
}

test('la página pide la DJ a descargarDeclaracion con el código de sesión', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorConLaDescarga((datos) => {
      recibidos.push(datos)
      return { descargado: false, mensaje: '' }
    }),
  )
  llegarALosDocumentos(dom)

  descargar(dom)

  // Solo el código: el servidor sabe de quién es y qué archivos subió.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [{ sesion: 'sesion-ficticia-1' }])
  dom.window.close()
})

const PDF_DE_LA_DJ = [...Buffer.from('%PDF-1.7\ndeclaración jurada ficticia')]
const DECLARACION_LISTA = {
  descargado: true,
  mensaje: 'Tu declaración jurada está lista.',
  contenido: enBase64(PDF_DE_LA_DJ),
}

// jsdom no arma enlaces a archivos en memoria ni descarga: se anota lo que la página
// entrega al navegador para guardar.
function anotarDescargas(dom: JSDOM) {
  const archivos: Blob[] = []
  const descargas: { nombre: string; enlace: string | null }[] = []
  dom.window.URL.createObjectURL = (archivo: Blob) => {
    archivos.push(archivo)
    return 'blob:declaracion-ficticia'
  }
  dom.window.document.addEventListener('click', (evento) => {
    const enlace = evento.target as HTMLAnchorElement
    if (!enlace.download) return
    descargas.push({ nombre: enlace.download, enlace: enlace.getAttribute('href') })
    evento.preventDefault()
  })
  return { archivos, descargas }
}

test('la página descarga el PDF que recibe, como declaracion-jurada.pdf', async () => {
  const dom = abrirPaginaConServidor(servidorConLaDescarga(() => DECLARACION_LISTA))
  const { archivos, descargas } = anotarDescargas(dom)
  llegarALosDocumentos(dom)

  descargar(dom)

  assert.deepEqual(descargas, [{ nombre: 'declaracion-jurada.pdf', enlace: 'blob:declaracion-ficticia' }])
  assert.equal(archivos[0]?.type, 'application/pdf')
  assert.deepEqual([...new Uint8Array(await archivos[0]!.arrayBuffer())], PDF_DE_LA_DJ)
  assert.equal(textoDe(dom, 'mensaje-de-descarga'), 'Tu declaración jurada está lista.')
  dom.window.close()
})

test('tras descargar, la página suelta el PDF de la memoria del navegador', () => {
  const dom = abrirPaginaConServidor(servidorConLaDescarga(() => DECLARACION_LISTA))
  anotarDescargas(dom)
  const soltados: string[] = []
  dom.window.URL.revokeObjectURL = (enlace: string) => soltados.push(enlace)
  // Los relojes de la página se adelantan a mano: el PDF no se suelta antes del clic.
  const pendientes: { alCumplirse: () => void; milisegundos: number }[] = []
  dom.window.setTimeout = ((alCumplirse: () => void, milisegundos: number) =>
    pendientes.push({ alCumplirse, milisegundos })) as unknown as typeof dom.window.setTimeout
  llegarALosDocumentos(dom)

  descargar(dom)
  assert.deepEqual(soltados, [], 'el navegador aún puede estar leyendo el archivo')
  for (const { alCumplirse } of pendientes) alCumplirse()

  // En una computadora compartida, la DJ con los datos completos y la firma no se queda en
  // la pestaña abierta.
  assert.deepEqual(soltados, ['blob:declaracion-ficticia'])
  dom.window.close()
})

test('la página muestra el mensaje de descargarDeclaracion cuando no hay PDF', () => {
  const sinFirma = {
    descargado: false,
    mensaje: 'Primero sube tu documento de identidad y tu firma para armar tu declaración jurada.',
  }
  const dom = abrirPaginaConServidor(servidorConLaDescarga(() => sinFirma))
  const { descargas } = anotarDescargas(dom)
  llegarALosDocumentos(dom)

  descargar(dom)

  assert.equal(textoDe(dom, 'mensaje-de-descarga'), sinFirma.mensaje)
  assert.deepEqual(descargas, [])
  dom.window.close()
})

test('si la llamada a descargarDeclaracion falla, la página muestra un mensaje amable y permite volver a intentar', () => {
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorConLaDescarga(() => {
      llamadas += 1
      throw new Error('NetworkError: Connection failure due to HTTP 0')
    }),
  )
  llegarALosDocumentos(dom)

  descargar(dom)
  descargar(dom)

  assert.equal(llamadas, 2)
  assert.equal(
    textoDe(dom, 'mensaje-de-descarga'),
    'No pudimos conectarnos. Revisa tu conexión a internet e inténtalo de nuevo, o escríbenos por WhatsApp.',
  )
  dom.window.close()
})

test('mientras espera, la página no vuelve a pedir la DJ y avisa que la está armando', () => {
  const servidor = servidorQueTarda('descargarDeclaracion', {
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
  })
  const dom = abrirPaginaConServidor(servidor.run)
  llegarALosDocumentos(dom)

  descargar(dom)
  // Armar el PDF toma unos segundos: el egresado sabe que se está armando.
  assert.equal(textoDe(dom, 'mensaje-de-descarga'), 'Armando tu declaración jurada…')
  descargar(dom)
  assert.equal(servidor.llamadas.length, 1, 'un segundo pedido guardaría otra DJ')

  servidor.llamadas[0]?.fallar(new Error('NetworkError: Connection failure due to HTTP 0'))
  descargar(dom)
  assert.equal(servidor.llamadas.length, 2)
  dom.window.close()
})

test('si la sesión venció al descargar la DJ, la página vuelve a mostrar el ingreso con el mensaje del servidor', () => {
  const sesionVencida = {
    descargado: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  }
  const dom = abrirPaginaConServidor(servidorConLaDescarga(() => sesionVencida))
  const { descargas } = anotarDescargas(dom)
  llegarALosDocumentos(dom)

  descargar(dom)

  const { document } = dom.window
  assert.equal(document.querySelector<HTMLElement>('#subir-documentos')?.hidden, true)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-ingreso')?.hidden, false)
  assert.equal(textoDe(dom, 'mensaje'), sesionVencida.mensaje)
  assert.deepEqual(descargas, [])
  dom.window.close()
})

test('al mostrar el paso de documentos, la página empieza sin el mensaje de descarga de la persona anterior', () => {
  // En una computadora compartida, quien llega después no lee que "su" DJ ya se armó.
  let llamadas = 0
  const dom = abrirPaginaConServidor(
    servidorConLaDescarga(() => {
      llamadas += 1
      return llamadas === 1
        ? DECLARACION_LISTA
        : { descargado: false, sesionVencida: true, mensaje: 'Tu sesión venció.' }
    }),
  )
  anotarDescargas(dom)
  llegarALosDocumentos(dom)
  descargar(dom)
  descargar(dom)

  ingresar(dom, '00000001', '16/03/1990')
  confirmar(dom)
  aceptar(dom, true)

  assert.equal(dom.window.document.querySelector<HTMLElement>('#subir-documentos')?.hidden, false)
  assert.equal(textoDe(dom, 'mensaje-de-descarga'), '')
  dom.window.close()
})

test('la casilla "Acepto" se ve como casilla, no como un campo a todo el ancho', () => {
  const dom = abrirPaginaDeIngreso(() => BIENVENIDA)
  const casilla = dom.window.document.querySelector<HTMLInputElement>('#acepto')

  const estilo = dom.window.getComputedStyle(casilla!)

  assert.equal(estilo.width, 'auto')
  dom.window.close()
})

test('tras un ingreso correcto, la página borra el documento y la fecha del formulario de ingreso', () => {
  const dom = abrirPaginaDeIngreso(() => BIENVENIDA)

  ingresar(dom, '00000000', '15/03/1990')

  assert.deepEqual([valorDe(dom, 'documento'), valorDe(dom, 'fecha-de-nacimiento')], ['', ''])
  dom.window.close()
})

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

test('mientras espera la respuesta, la página no vuelve a enviar y avisa que está revisando los datos', () => {
  const servidor = servidorQueTarda()
  const dom = abrirPaginaConServidor(servidor.run)

  ingresar(dom, '00000000', '16/03/1990')
  ingresar(dom, '00000000', '16/03/1990')

  const { document } = dom.window
  assert.equal(servidor.llamadas.length, 1)
  assert.equal(document.querySelector('#mensaje')?.textContent, 'Revisando tus datos…')
  assert.equal(document.querySelector('button')?.disabled, true)
  dom.window.close()
})

test('cuando el servidor responde o falla, la página permite volver a intentar', () => {
  const servidor = servidorQueTarda()
  const dom = abrirPaginaConServidor(servidor.run)

  ingresar(dom, '00000000', '16/03/1990')
  servidor.llamadas[0]?.responder({ reconocido: false, mensaje: 'No encontramos tus datos.' })
  ingresar(dom, '00000000', '15/03/1990')
  servidor.llamadas[1]?.fallar(new Error('NetworkError: Connection failure due to HTTP 0'))
  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(servidor.llamadas.length, 3)
  dom.window.close()
})

test('la página muestra un botón de WhatsApp que abre un chat con Ventas', () => {
  const dom = abrirPaginaDeIngreso(() => ({ reconocido: false, mensaje: '' }))

  const boton = dom.window.document.querySelector<HTMLAnchorElement>('a#whatsapp')

  assert.equal(boton?.href, 'https://wa.me/51963896895')
  assert.equal(boton?.textContent?.trim(), 'Escríbenos por WhatsApp')
  // La app corre dentro de un marco: el chat se abre en otra pestaña sin sacar al egresado.
  assert.equal(boton?.target, '_blank')
  assert.equal(boton?.rel, 'noopener noreferrer')
  dom.window.close()
})

test('si la llamada al servidor falla, la página muestra un mensaje amable', () => {
  const dom = abrirPaginaDeIngreso(() => {
    throw new Error('NetworkError: Connection failure due to HTTP 0')
  })

  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(
    dom.window.document.querySelector('#mensaje')?.textContent,
    'No pudimos conectarnos. Revisa tu conexión a internet e inténtalo de nuevo, o escríbenos por WhatsApp.',
  )
  dom.window.close()
})
