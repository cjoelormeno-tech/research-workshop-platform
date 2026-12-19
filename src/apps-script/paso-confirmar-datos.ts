// H4: el egresado confirma o corrige sus datos de contacto y sigue a la DJ (H5).
import { filaDeDatosActualizados } from '../confirmar-datos/datos-actualizados.ts'
import { revisarCambios } from '../confirmar-datos/datos-de-contacto.ts'
import type { DatosDeContacto } from '../confirmar-datos/datos-de-contacto.ts'
import { datosDeLaDeclaracion } from '../declaracion-jurada/declaracion-jurada.ts'
import type { DatosDeLaDeclaracion } from '../declaracion-jurada/declaracion-jurada.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { estaPreinscrito } from '../preinscripcion/preinscripciones.ts'
import {
  abrirDatosActualizados,
  abrirPestana,
  esTextoCorto,
  leerEgresadosAlDia,
  LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO,
  PESTANA_PREINSCRIPCIONES,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
} from './compartido.ts'
import {
  DECLARACION_MOSTRADA,
  documentoDeLaSesion,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
  SEGUNDOS_DE_SESION,
} from './sesion.ts'

const MENSAJE_DATOS_CONFIRMADOS = 'Gracias. Tus datos están confirmados.'
const MENSAJE_CONTACTO_GUARDADO = 'Gracias. Guardamos tu correo y tu celular.'
const MENSAJE_ERROR_AL_CONFIRMAR =
  'Tuvimos un problema al guardar tus datos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'
const MENSAJE_DATOS_DE_CONTACTO_ILEGIBLES =
  'Revisa tus datos: escribe solo tus nombres, tus apellidos, tu correo y tu celular.'

// Quien confirma sus datos sigue a la DJ (H5): recibe los datos que ella lleva.
type RespuestaDeConfirmacion =
  | {
      readonly confirmado: true
      readonly mensaje: string
      readonly declaracion: DatosDeLaDeclaracion
    }
  | { readonly confirmado: true; readonly preinscrito: true; readonly mensaje: string }
  | { readonly confirmado: false; readonly mensaje: string; readonly sesionVencida?: true }

const SESION_VENCIDA = {
  confirmado: false,
  sesionVencida: true,
  mensaje: MENSAJE_SESION_VENCIDA,
} as const

type SolicitudDeConfirmacion = DatosDeContacto & { readonly sesion: string }

// H4: el egresado confirma o corrige sus datos de contacto. Los datos corregidos se
// guardan en "Datos actualizados" (BD_Inscripciones) y no en BD_Egresados, que se
// arma con fórmulas desde Admisión: escribir encima las rompería.
export function confirmarDatos(datos: unknown): RespuestaDeConfirmacion {
  const solicitud = leerConfirmacion(datos)
  if (!solicitud) return { confirmado: false, mensaje: MENSAJE_DATOS_DE_CONTACTO_ILEGIBLES }
  try {
    return confirmarConLaSesion(solicitud)
  } catch (error) {
    // Al registro va solo el error técnico, nunca los datos del egresado.
    console.error('No se pudieron confirmar los datos.', String(error))
    return { confirmado: false, mensaje: MENSAJE_ERROR_AL_CONFIRMAR }
  }
}

function confirmarConLaSesion(solicitud: SolicitudDeConfirmacion): RespuestaDeConfirmacion {
  const { sesion, ...propuestos } = solicitud
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) return SESION_VENCIDA
  const propiedades = PropertiesService.getScriptProperties()
  const pestanaDeDatosActualizados = abrirDatosActualizados(propiedades)
  const egresados = leerEgresadosAlDia(propiedades, pestanaDeDatosActualizados)
  const egresado = egresados.find((candidato) => candidato.documento === documento)
  if (!egresado) return SESION_VENCIDA
  const preinscrito = estaPreinscrito(
    abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_PREINSCRIPCIONES),
    documento,
  )
  // Joel (19/12, P6): ya preinscrito, solo cambian el correo y el celular; sus nombres ya
  // están en la DJ y en el recibo.
  const revision = revisarCambios(
    egresado,
    preinscrito ? { ...propuestos, ...nombresDe(egresado) } : propuestos,
  )
  if (!revision.valido) return { confirmado: false, mensaje: revision.mensaje }
  if (Object.keys(revision.cambios).length > 0) {
    const [titulos = []] = pestanaDeDatosActualizados.getDataRange().getValues()
    pestanaDeDatosActualizados.appendRow(
      filaDeDatosActualizados(titulos, documento, new Date(), revision.cambios),
    )
  }
  if (preinscrito) return { confirmado: true, preinscrito: true, mensaje: MENSAJE_CONTACTO_GUARDADO }
  // Solo se puede aceptar la DJ que el servidor mostró en esta sesión.
  CacheService.getScriptCache().put(
    PREFIJO_DE_DECLARACION + sesion,
    DECLARACION_MOSTRADA,
    SEGUNDOS_DE_SESION,
  )
  return {
    confirmado: true,
    mensaje: MENSAJE_DATOS_CONFIRMADOS,
    declaracion: datosDeLaDeclaracion({ ...egresado, ...revision.cambios }),
  }
}

function nombresDe({ nombres, apellidoPaterno, apellidoMaterno }: Egresado) {
  return { nombres, apellidoPaterno, apellidoMaterno }
}

const CAMPOS_DE_LA_CONFIRMACION = [
  'sesion',
  'nombres',
  'apellidoPaterno',
  'apellidoMaterno',
  'correoPersonal',
  'celular',
] as const

// Lo que llega del navegador puede venir manipulado: solo se aceptan textos de
// largo razonable en cada campo.
function leerConfirmacion(datos: unknown): SolicitudDeConfirmacion | null {
  if (typeof datos !== 'object' || datos === null) return null
  const recibidos = datos as Record<string, unknown>
  const sonTextos = CAMPOS_DE_LA_CONFIRMACION.every((campo) =>
    esTextoCorto(recibidos[campo], LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO),
  )
  if (!sonTextos) return null
  return Object.fromEntries(
    CAMPOS_DE_LA_CONFIRMACION.map((campo) => [campo, recibidos[campo]]),
  ) as SolicitudDeConfirmacion
}
