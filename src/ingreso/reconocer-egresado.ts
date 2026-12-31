import type { DatosDeContacto } from '../confirmar-datos/datos-de-contacto.ts'

export type Egresado = {
  readonly documento: string
  readonly fechaNacimiento: string
  readonly nombres: string
  readonly programa: string
  readonly apellidoPaterno: string
  readonly apellidoMaterno: string
  readonly celular: string
  readonly correoPersonal: string
}

export type SolicitudDeIngreso = {
  readonly documento: string
  readonly fechaNacimiento: string
}

// Si los datos coinciden con un egresado de BD_Egresados (H1).
export type Reconocimiento =
  | { readonly reconocido: false; readonly mensaje: string }
  | { readonly reconocido: true; readonly mensaje: string }

// Lo que responde el ingreso: además de reconocerlo, si cumple los requisitos (H2)
// y, si los cumple, los datos que debe confirmar (H4), con el correo y el celular ocultos.
export type ResultadoDeIngreso =
  | { readonly reconocido: false; readonly mensaje: string }
  | { readonly reconocido: true; readonly puedeInscribirse: false; readonly mensaje: string }
  | {
      readonly reconocido: true
      readonly puedeInscribirse: true
      readonly mensaje: string
      readonly datos: DatosDeContacto
      // Ya confirmó su preinscripción (H8): solo puede actualizar su correo y su celular.
      readonly preinscrito?: true
      // Ya tiene su recibo (H10): puede subir la captura de su pago.
      readonly puedeSubirComprobanteDePago?: true
      // Pagos no validó su última captura (H11): el aviso lleva el icono de alerta (H22).
      readonly capturaNoValida?: true
    }

// El mismo mensaje para un documento inexistente y para una fecha equivocada:
// así nadie puede averiguar si un documento está registrado.
export const MENSAJE_NO_ENCONTRADO =
  'No encontramos tus datos. Revisa tu documento y tu fecha de nacimiento, o escríbenos por WhatsApp'
const MENSAJE_DOCUMENTO_VACIO =
  'Escribe tu número de documento (DNI, carné de extranjería o pasaporte).'
const MENSAJE_FORMATO_DE_FECHA =
  'Escribe tu fecha de nacimiento con el formato dd/mm/aaaa, por ejemplo 05/03/1990.'
const MENSAJE_FECHA_INEXISTENTE =
  'Esa fecha no existe. Revisa el día y el mes de tu fecha de nacimiento.'

export const FORMATO_DE_FECHA = /^\d{2}\/\d{2}\/\d{4}$/

export function reconocerEgresado(
  egresados: readonly Egresado[],
  solicitud: SolicitudDeIngreso,
): Reconocimiento {
  const errorDeFormato = validarSolicitud(solicitud)
  if (errorDeFormato !== null) return { reconocido: false, mensaje: errorDeFormato }

  const [egresado] = buscarEgresados(egresados, solicitud)
  if (!egresado) return { reconocido: false, mensaje: MENSAJE_NO_ENCONTRADO }
  return { reconocido: true, mensaje: bienvenida(egresado) }
}

export function bienvenida(egresado: Egresado): string {
  return `Bienvenido(a), ${egresado.nombres}`
}

// Todas las filas de la persona: quien egresó de dos maestrías figura dos veces.
export function buscarEgresados(
  egresados: readonly Egresado[],
  solicitud: SolicitudDeIngreso,
): Egresado[] {
  const documento = normalizarDocumento(solicitud.documento)
  return egresados.filter(
    (candidato) =>
      candidato.documento === documento && candidato.fechaNacimiento === solicitud.fechaNacimiento,
  )
}

// Devuelve el mensaje que explica qué corregir, o null si el formato está bien.
export function validarSolicitud(solicitud: SolicitudDeIngreso): string | null {
  if (normalizarDocumento(solicitud.documento) === '') return MENSAJE_DOCUMENTO_VACIO
  if (!FORMATO_DE_FECHA.test(solicitud.fechaNacimiento)) return MENSAJE_FORMATO_DE_FECHA
  if (!existeLaFecha(solicitud.fechaNacimiento)) return MENSAJE_FECHA_INEXISTENTE
  return null
}

export function normalizarDocumento(documento: string): string {
  return documento.replace(/[\s.-]/g, '').toUpperCase()
}

// Recibe una fecha que ya cumple el formato dd/mm/aaaa. Date.UTC acomoda los
// desbordes (31/02 pasa a 03/03), así que si el día o el mes cambian, no existe.
function existeLaFecha(fechaDdMmAaaa: string): boolean {
  const [dia, mes, anio] = fechaDdMmAaaa.split('/').map(Number) as [number, number, number]
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  return (
    fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia
  )
}
