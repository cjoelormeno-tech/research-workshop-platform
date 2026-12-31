// La página de ingreso (ingreso.html) abierta en jsdom, con un servidor en memoria en lugar
// de google.script.run, y los pasos que da el egresado en ella. Lo usan las pruebas de la
// página (ingreso.test.ts y las de cada historia).
import { JSDOM } from 'jsdom'

import { paginaDeIngreso } from '../empaquetado/empaquetar.ts'
import { elegirArchivo, esperarHasta } from './archivos-en-la-pagina.ts'

// La página tal como se sube a Apps Script, con el texto del Anexo 3 en la DJ.
const PAGINA_DE_INGRESO = await paginaDeIngreso()

export type Responder = (datos: unknown) => unknown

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
export function servidorEnMemoria(funciones: Record<string, Responder>) {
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
export function servidorQueTarda(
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

export function abrirPaginaDeIngreso(responder: Responder) {
  return abrirPaginaConServidor(servidorEnMemoria({ ingresarALaApp: responder }))
}

export function abrirPaginaConServidor(run: unknown) {
  return new JSDOM(PAGINA_DE_INGRESO, {
    runScripts: 'dangerously',
    beforeParse(window) {
      Object.assign(window, { google: { script: { run } } })
    },
  })
}

export function ingresar(dom: JSDOM, documento: string, fechaNacimiento: string): void {
  const { document } = dom.window
  document.querySelector<HTMLInputElement>('#documento')!.value = documento
  document.querySelector<HTMLInputElement>('#fecha-de-nacimiento')!.value = fechaNacimiento
  document.querySelector('form')!.requestSubmit()
}

// Lo que responde ingresarALaApp a quien puede inscribirse (H4).
export const BIENVENIDA = {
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

export function valorDe(dom: JSDOM, id: string): string | undefined {
  return dom.window.document.querySelector<HTMLInputElement>(`#${id}`)?.value
}

export function confirmar(dom: JSDOM, cambios: Record<string, string> = {}): void {
  const { document } = dom.window
  for (const [id, valor] of Object.entries(cambios)) {
    document.querySelector<HTMLInputElement>(`#${id}`)!.value = valor
  }
  document.querySelector<HTMLFormElement>('#formulario-de-datos')!.requestSubmit()
}

// Lo que responde confirmarDatos cuando confirma (H5): los datos que lleva la DJ.
export const CONFIRMACION_CON_DJ = {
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

export function textoDe(dom: JSDOM, id: string): string | null | undefined {
  return dom.window.document.querySelector(`#${id}`)?.textContent
}

export function aceptar(dom: JSDOM, acepto: boolean): void {
  const { document } = dom.window
  document.querySelector<HTMLInputElement>('#acepto')!.checked = acepto
  document.querySelector<HTMLFormElement>('#formulario-de-declaracion')!.requestSubmit()
}

// H6: lo que responde aceptarDeclaracion cuando registra la aceptación.
export const DECLARACION_ACEPTADA = {
  aceptado: true,
  mensaje: 'Gracias. Registramos que aceptaste la declaración jurada.',
}

// Un servidor en el que el egresado ya puede llegar a "Sube tu documento de identidad y tu firma".
export function servidorHastaLosDocumentos(subirDocumento: Responder = () => ({ subido: true, mensaje: '' })) {
  return servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    subirDocumento,
  })
}

// Como en la página: entra, confirma sus datos y acepta la DJ.
export function llegarALosDocumentos(dom: JSDOM): void {
  ingresar(dom, '00000000', '15/03/1990')
  confirmar(dom)
  aceptar(dom, true)
}

// Archivos ficticios, con los primeros bytes de cada formato.
export const PDF_FICTICIO = [...Buffer.from('%PDF-1.7\ndocumento de identidad ficticio')]
export const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]

// H22: lo que hace falta para llegar a la pantalla "Pide tu recibo de pago".
export function continuarAlRecibo(dom: JSDOM): void {
  dom.window.document.querySelector<HTMLButtonElement>('#continuar-al-recibo')!.click()
}

// Elige el archivo, pulsa su botón "Subir" y espera la respuesta del servidor.
export async function subirEnLaPagina(
  dom: JSDOM,
  cual: 'identidad' | 'firma',
  llamadas: () => number,
): Promise<void> {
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
export function servidorQueAceptaLosArchivos(
  respuesta: Responder = () => ({ subido: true, mensaje: 'Recibido.' }),
) {
  let llamadas = 0
  const run = servidorHastaLosDocumentos((datos) => {
    llamadas += 1
    return respuesta(datos)
  })
  return { run, llamadas: () => llamadas }
}

// Como en la página: llega a los documentos, sube los dos y pulsa "Continuar".
export async function llegarAlRecibo(dom: JSDOM, servidor: { llamadas: () => number }): Promise<void> {
  llegarALosDocumentos(dom)
  await subirEnLaPagina(dom, 'identidad', servidor.llamadas)
  await subirEnLaPagina(dom, 'firma', servidor.llamadas)
  continuarAlRecibo(dom)
}

// H8: lo que responde confirmarPreinscripcion cuando confirma.
export const PREINSCRIPCION_CONFIRMADA = {
  confirmado: true,
  mensaje:
    'Confirmamos tu preinscripción. En un plazo máximo de 1 día hábil te enviaremos a tu correo tu recibo de pago.',
}

// H8: un servidor en el que el egresado llega a los documentos y pide su recibo.
export function servidorHastaElRecibo(confirmarPreinscripcion: Responder) {
  return servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    confirmarPreinscripcion,
  })
}

export function pedirElRecibo(dom: JSDOM): void {
  dom.window.document.querySelector<HTMLFormElement>('#formulario-de-recibo')!.requestSubmit()
}

export function elegirComprobante(dom: JSDOM, valor: 'boleta' | 'factura'): void {
  const opcion = dom.window.document.querySelector<HTMLInputElement>(
    `#formulario-de-recibo input[value="${valor}"]`,
  )!
  opcion.checked = true
  opcion.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
}

export function escribir(dom: JSDOM, id: string, valor: string): void {
  dom.window.document.querySelector<HTMLInputElement>(`#${id}`)!.value = valor
}
