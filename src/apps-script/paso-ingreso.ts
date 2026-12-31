// H1: el egresado entra con su documento y su fecha de nacimiento. Quien puede
// inscribirse recibe un código de sesión para los pasos siguientes.
import { esElMismoDia } from '../calendario/dias-de-lima.ts'
import type { FechaDeUnDocumento } from '../hojas/hoja.ts'
import { leerDocumentosConDeuda } from '../ingreso/deudas.ts'
import { estaVencido, ingresar } from '../ingreso/ingresar.ts'
import type { IntentosFallidos, RegistroDeIntentos } from '../ingreso/ingresar.ts'
import { filaDelIngreso, leerIngresos } from '../ingreso/ingresos.ts'
import { normalizarDocumento } from '../ingreso/reconocer-egresado.ts'
import type { ResultadoDeIngreso, SolicitudDeIngreso } from '../ingreso/reconocer-egresado.ts'
import { avisoDeInscripcionesCerradas } from '../ingreso/requisitos.ts'
import { comprobantesEnRevision } from '../pagos/comprobantes-de-pago.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { leerValidaciones } from '../pagos/validaciones-de-pago.ts'
import { estaPreinscrito } from '../preinscripcion/preinscripciones.ts'
import { leerBdCalendario } from './calendario.ts'
import {
  abrirComprobantesDePago,
  abrirDatosActualizados,
  abrirDeudas,
  abrirIngresos,
  abrirPreinscripciones,
  abrirRecibos,
  abrirValidacionesDePago,
  agregarFilaComoTexto,
  conElCandado,
  esTextoCorto,
  leerEgresadosAlDia,
  propiedadObligatoria,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { abrirSesion } from './sesion.ts'
import type { RespuestaDeIngreso } from './sesion.ts'

const PROPIEDAD_SECRETO_INTENTOS = 'SECRETO_INTENTOS'
// Solo en la copia de prueba, con "si": abre la convocatoria antes de su fecha para una
// demostración con datos ficticios. Nunca en la app con datos reales.
const PROPIEDAD_ABRIR_ANTES_PARA_PRUEBAS = 'ABRIR_ANTES_PARA_PRUEBAS'
const AVISO_APERTURA_ANTICIPADA =
  'Inscripciones abiertas antes de su fecha en BD_Calendario por ABRIR_ANTES_PARA_PRUEBAS: ' +
  'úsala solo en la copia de prueba, nunca con datos reales.'
const PREFIJO_DE_INTENTOS = 'intentos_'
const PROPIEDAD_ULTIMA_LIMPIEZA = 'ultima_limpieza_de_intentos'
const MILISEGUNDOS_ENTRE_LIMPIEZAS = 60 * 60 * 1000
const MENSAJE_DATOS_ILEGIBLES =
  'Revisa tus datos: escribe solo tu número de documento y tu fecha de nacimiento.'
const MENSAJE_PREINSCRIPCION_CONFIRMADA =
  'Tu preinscripción está confirmada: pronto recibirás tu recibo de pago.'
const MENSAJE_YA_TIENE_RECIBO =
  'Ya tienes tu recibo de pago: cuando pagues, sube aquí la captura de tu pago.'
// Joel (19/12, P20).
const MENSAJE_COMPROBANTE_EN_REVISION =
  'Tu comprobante de pago está en revisión: Pagos lo valida en un plazo máximo de 1 día ' +
  'hábil y te avisamos por correo.'
const MENSAJE_INSCRIPCION_COMPLETA =
  'Tu inscripción está completa: te enviamos a tu correo los próximos pasos.'
function mensajeDeCapturaNoValida(motivo: string): string {
  return `Pagos no pudo validar la captura de tu pago por este motivo: ${motivo}. Sube otra captura aquí.`
}
const MENSAJE_ERROR_INESPERADO =
  'Tuvimos un problema al revisar tus datos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'

export function ingresarALaApp(datos: unknown): RespuestaDeIngreso {
  const solicitud = leerSolicitud(datos)
  if (!solicitud) return { reconocido: false, mensaje: MENSAJE_DATOS_ILEGIBLES }
  try {
    const documento = normalizarDocumento(solicitud.documento)
    const resultado = conLaPreinscripcion(ingresarConElCandado(solicitud), documento)
    if (resultado.reconocido && resultado.puedeInscribirse && !resultado.preinscrito) {
      anotarElIngreso(documento)
    }
    return abrirSesion(resultado, documento)
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni la fecha.
    console.error('No se pudo atender un ingreso.', String(error))
    return { reconocido: false, mensaje: MENSAJE_ERROR_INESPERADO }
  }
}

// Joel (19/12, P6): quien ya se preinscribió ve que su preinscripción está confirmada.
function conLaPreinscripcion(resultado: ResultadoDeIngreso, documento: string): ResultadoDeIngreso {
  if (!resultado.reconocido || !resultado.puedeInscribirse) return resultado
  const propiedades = PropertiesService.getScriptProperties()
  const preinscripciones = abrirPreinscripciones(propiedades)
  if (!estaPreinscrito(preinscripciones, documento)) return resultado
  const { revisadas, inscritos, rechazos } = leerValidaciones(
    abrirValidacionesDePago(propiedades),
  )
  // H11: Pagos validó su pago.
  if (inscritos.has(documento)) {
    return {
      ...resultado,
      preinscrito: true,
      mensaje: `${resultado.mensaje}. ${MENSAJE_INSCRIPCION_COMPLETA}`,
    }
  }
  const enRevision = comprobantesEnRevision(abrirComprobantesDePago(propiedades), revisadas)
  if (enRevision.has(documento)) {
    return {
      ...resultado,
      preinscrito: true,
      mensaje: `${resultado.mensaje}. ${MENSAJE_COMPROBANTE_EN_REVISION}`,
    }
  }
  // H10: con el recibo, el siguiente paso es subir la captura del pago. H11: si Pagos no
  // pudo validar la anterior, sube otra y ve por qué.
  if (recibosVigentes(abrirRecibos(propiedades)).has(documento)) {
    const motivo = rechazos.get(documento)?.motivo
    const conRecibo = { ...resultado, preinscrito: true, puedeSubirComprobanteDePago: true } as const
    if (motivo === undefined) {
      return { ...conRecibo, mensaje: `${resultado.mensaje}. ${MENSAJE_YA_TIENE_RECIBO}` }
    }
    return {
      ...conRecibo,
      capturaNoValida: true,
      mensaje: `${resultado.mensaje}. ${mensajeDeCapturaNoValida(motivo)}`,
    }
  }
  return {
    ...resultado,
    preinscrito: true,
    mensaje: `${resultado.mensaje}. ${MENSAJE_PREINSCRIPCION_CONFIRMADA}`,
  }
}

// H13: quien entra y no acepta la DJ no deja otro rastro, y Ventas no sabría que se quedó
// ahí. Anotarlo no es motivo para no dejarlo entrar: si falla, se registra y se sigue.
function anotarElIngreso(documento: string): void {
  try {
    const ahora = new Date()
    const ingresos = abrirIngresos(PropertiesService.getScriptProperties())
    if (yaEntroHoy(leerIngresos(ingresos), documento, ahora)) return
    const [titulos = []] = ingresos.getDataRange().getValues()
    agregarFilaComoTexto(ingresos, filaDelIngreso(titulos, documento, ahora))
    // Sheets rechaza una fila recién al aplicar los cambios: sin esto, el error saldría al
    // terminar y el egresado no entraría.
    SpreadsheetApp.flush()
  } catch (error) {
    console.error('No se pudo anotar un ingreso.', String(error))
  }
}

// Para saber desde cuándo está a medias basta una fila por día: no se guarda más de lo
// necesario.
function yaEntroHoy(
  ingresos: readonly FechaDeUnDocumento[],
  documento: string,
  ahora: Date,
): boolean {
  return ingresos.some(
    (ingreso) => ingreso.documento === documento && esElMismoDia(ingreso.fecha, ahora),
  )
}

// Los intentos se leen y guardan de a un ingreso a la vez: si dos llegan juntos
// con el mismo documento, el segundo debe ver el intento fallido que guardó el
// primero. Las hojas, que es lo lento, se leen antes, sin el candado.
function ingresarConElCandado(solicitud: SolicitudDeIngreso): ResultadoDeIngreso {
  const propiedades = PropertiesService.getScriptProperties()
  const abrirAntesParaPruebas = propiedades.getProperty(PROPIEDAD_ABRIR_ANTES_PARA_PRUEBAS) === 'si'
  // Fuera de fechas no hace falta abrir las demás hojas: se ahorra tiempo y cuota, y una
  // hoja mal configurada no cambia el mensaje de "inscripciones cerradas".
  const calendario = leerBdCalendario()
  const alLlegar = new Date()
  const cerradas = avisoDeInscripcionesCerradas(calendario, alLlegar, abrirAntesParaPruebas)
  if (cerradas !== null) return { reconocido: false, mensaje: cerradas }
  // Si la propiedad quedara puesta en la app con datos reales, el registro lo delata.
  if (avisoDeInscripcionesCerradas(calendario, alLlegar) !== null) {
    console.warn(AVISO_APERTURA_ANTICIPADA)
  }
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const conDeuda = leerDocumentosConDeuda(
    abrirDeudas(propiedades),
    (aviso) => console.warn(aviso),
  )
  return conElCandado(() => {
    const ahora = new Date()
    borrarIntentosVencidos(propiedades, ahora)
    const intentos = registroEnPropiedades(propiedades)
    return ingresar(solicitud, {
      egresados,
      intentos,
      calendario,
      ahora,
      conDeuda,
      abrirAntesParaPruebas,
    })
  })
}

// Decisión de Joel (12/12): los intentos de un documento se borran 24 horas
// después de su último fallo, aunque esa persona no vuelva a intentar. Revisar
// todo el almacén cuesta, así que se hace como mucho una vez por hora.
function borrarIntentosVencidos(propiedades: Propiedades, ahora: Date): void {
  const ultimaLimpieza = Number(propiedades.getProperty(PROPIEDAD_ULTIMA_LIMPIEZA))
  if (ahora.getTime() - ultimaLimpieza < MILISEGUNDOS_ENTRE_LIMPIEZAS) return
  for (const [clave, valor] of Object.entries(propiedades.getProperties())) {
    if (clave.startsWith(PREFIJO_DE_INTENTOS) && sePuedeBorrar(valor, ahora)) {
      propiedades.deleteProperty(clave)
    }
  }
  propiedades.setProperty(PROPIEDAD_ULTIMA_LIMPIEZA, String(ahora.getTime()))
}

// Un registro que no se puede leer (dañado o editado a mano) se borra como uno
// vencido: si no, haría fallar la limpieza y nadie podría entrar.
function sePuedeBorrar(valor: string, ahora: Date): boolean {
  try {
    const intentos: unknown = JSON.parse(valor)
    if (typeof intentos !== 'object' || intentos === null) return true
    return estaVencido(intentos as IntentosFallidos, ahora)
  } catch {
    return true
  }
}

// Lo que llega del navegador puede venir manipulado: solo se aceptan dos textos cortos.
function leerSolicitud(datos: unknown): SolicitudDeIngreso | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { documento, fechaNacimiento } = datos as Record<string, unknown>
  if (!esTextoCorto(documento) || !esTextoCorto(fechaNacimiento)) return null
  return { documento, fechaNacimiento }
}

// Los intentos se guardan bajo una firma HMAC del documento, no bajo el documento:
// una captura o un registro de las propiedades no muestra qué documentos
// intentaron entrar. No protege de quien edite el proyecto, porque el secreto
// está en el mismo almacén: por eso la lista de editores debe ser mínima.
function registroEnPropiedades(propiedades: Propiedades): RegistroDeIntentos {
  const secreto = propiedadObligatoria(propiedades, PROPIEDAD_SECRETO_INTENTOS)
  const claveDe = (documento: string) =>
    PREFIJO_DE_INTENTOS + enHexadecimal(Utilities.computeHmacSha256Signature(documento, secreto))
  return {
    leer(documento) {
      const guardado = propiedades.getProperty(claveDe(documento))
      return guardado === null ? undefined : JSON.parse(guardado)
    },
    // Una cuenta en cero no se guarda: así las propiedades solo crecen con
    // documentos que fallaron, y no con cada egresado que entró bien.
    guardar(documento, intentos) {
      if (intentos.cantidad === 0) {
        propiedades.deleteProperty(claveDe(documento))
        return
      }
      propiedades.setProperty(claveDe(documento), JSON.stringify(intentos))
    },
  }
}

// Utilities entrega bytes con signo (de -128 a 127).
function enHexadecimal(bytes: readonly number[]): string {
  return bytes.map((byte) => (byte & 0xff).toString(16).padStart(2, '0')).join('')
}
