// Lo que comparten los pasos de la app en Apps Script: las propiedades del script,
// las pestañas de las hojas, la hora de Lima y la revisión de lo que llega del
// navegador.
import { ZONA_HORARIA_DE_LIMA } from '../calendario/dias-de-lima.ts'
import {
  aplicarDatosActualizados,
  leerDatosActualizados,
} from '../confirmar-datos/datos-actualizados.ts'
import { leerEgresados } from '../ingreso/bd-egresados.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

export type Propiedades = GoogleAppsScript.Properties.Properties

const PROPIEDAD_ID_BD_EGRESADOS = 'ID_BD_EGRESADOS'
const PROPIEDAD_ID_ACCESOS_A_CANVAS = 'ID_ACCESOS_A_CANVAS'
export const PROPIEDAD_ID_BD_INSCRIPCIONES = 'ID_BD_INSCRIPCIONES'
// El correo de Pagos, para sus avisos (H8 y H10): va en las propiedades del script, no en el
// repositorio.
export const PROPIEDAD_CORREO_PAGOS = 'CORREO_PAGOS'
// La dirección del panel de pagos, para el botón de esos avisos (la de la app con
// ?vista=pagos, o la de su implementación solo para el dominio, si hace falta el plan B de H9).
export const PROPIEDAD_URL_DEL_PANEL_DE_PAGOS = 'URL_DEL_PANEL_DE_PAGOS'
// Una fila por egresado que confirmó su preinscripción (H8).
const PESTANA_PREINSCRIPCIONES = 'Preinscripciones'
const PESTANA_BD_EGRESADOS = 'BD_Egresados'
const PESTANA_ACCESOS = 'Accesos'
// Quiénes reciben el resumen de abandonos (H13): la llena Joel en el mismo archivo (P37).
const PESTANA_ASESORES_DE_VENTAS = 'Asesores de ventas'
const PESTANA_DATOS_ACTUALIZADOS = 'Datos actualizados'
// Una fila por ingreso de quien puede inscribirse y aún no se preinscribe (H13).
const PESTANA_INGRESOS = 'Ingresos'
const PESTANA_DEUDAS = 'Deudas'
const PESTANA_RECIBOS = 'Recibos'
// Una fila por captura del pago que sube el egresado (H10).
const PESTANA_COMPROBANTES_DE_PAGO = 'Comprobantes de pago'
// Una fila por captura que revisa Pagos (H11).
const PESTANA_VALIDACIONES_DE_PAGO = 'Validaciones de pago'
// Una fila por recordatorio de pago enviado (H12).
const PESTANA_RECORDATORIOS = 'Recordatorios'
// Una fila por egresado y paso que ya salió en un resumen para Ventas (H13).
const PESTANA_ABANDONOS_AVISADOS = 'Abandonos avisados'
const ESPERA_MAXIMA_POR_EL_CANDADO_MS = 10_000
const LONGITUD_MAXIMA_DE_UN_DATO = 30
// Alcanza para nombres compuestos y correos largos; el código de sesión mide 36.
export const LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO = 100

// BD_Egresados con lo que cada egresado corrigió (H4) por encima de lo que trae de Admisión.
export function leerEgresadosAlDia(
  propiedades: Propiedades,
  pestanaDeDatosActualizados: GoogleAppsScript.Spreadsheet.Sheet,
): Egresado[] {
  return aplicarDatosActualizados(
    leerEgresados(
      abrirPestana(propiedades, PROPIEDAD_ID_BD_EGRESADOS, PESTANA_BD_EGRESADOS),
      (aviso) => console.warn(aviso),
    ),
    leerDatosActualizados(pestanaDeDatosActualizados),
  )
}

// El egresado de una sesión abierta, con sus datos al día. Si no está, la hoja cambió
// después del ingreso: es un error de la hoja, no del egresado.
export function egresadoAlDia(propiedades: Propiedades, documento: string): Egresado {
  return egresadoConDocumento(
    leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades)),
    documento,
  )
}

export function egresadoConDocumento(egresados: readonly Egresado[], documento: string): Egresado {
  const egresado = egresados.find((candidato) => candidato.documento === documento)
  if (!egresado) throw new Error('No se encontró en BD_Egresados al egresado de la sesión.')
  return egresado
}

export function abrirAsesoresDeVentas(
  propiedades: Propiedades,
): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_EGRESADOS, PESTANA_ASESORES_DE_VENTAS)
}

// Los accesos a Canvas que sube Joel (H11). Con la pregunta 50 van en Egresados | USMP
// Virtual, y la propiedad lleva ese ID; si se mueven a otro archivo, solo cambia la propiedad.
export function abrirAccesos(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_ACCESOS_A_CANVAS, PESTANA_ACCESOS)
}

export function abrirPreinscripciones(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_PREINSCRIPCIONES)
}

export function abrirDatosActualizados(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DATOS_ACTUALIZADOS)
}

export function abrirIngresos(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_INGRESOS)
}

export function abrirDeudas(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DEUDAS)
}

export function abrirRecibos(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_RECIBOS)
}

export function abrirComprobantesDePago(
  propiedades: Propiedades,
): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_COMPROBANTES_DE_PAGO)
}

export function abrirValidacionesDePago(
  propiedades: Propiedades,
): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_VALIDACIONES_DE_PAGO)
}

export function abrirRecordatorios(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_RECORDATORIOS)
}

export function abrirAbandonosAvisados(
  propiedades: Propiedades,
): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_ABANDONOS_AVISADOS)
}

// De a una acción a la vez en toda la app (el candado del script): lo que una acción lee y
// anota en las hojas no se cruza con otra pestaña u otro asistente.
export function conElCandado<T>(accion: () => T): T {
  const candado = LockService.getScriptLock()
  candado.waitLock(ESPERA_MAXIMA_POR_EL_CANDADO_MS)
  try {
    return accion()
  } finally {
    // Apps Script puede dejar sin aplicar las filas agregadas: se aplican antes de soltar el
    // candado, para que la siguiente acción las vea (documentación de Lock.releaseLock).
    SpreadsheetApp.flush()
    candado.releaseLock()
  }
}

// Sheets guarda la fecha y la hora en la zona del archivo: fuera de Lima, la hora
// de aceptación de la DJ o de subida de un archivo quedaría corrida.
export function exigirHoraDeLima(pestana: GoogleAppsScript.Spreadsheet.Sheet): void {
  const zonaHoraria = pestana.getParent().getSpreadsheetTimeZone()
  if (zonaHoraria !== ZONA_HORARIA_DE_LIMA) {
    throw new Error(
      `BD_Inscripciones está en la zona horaria ${zonaHoraria} y debe estar en ` +
        `${ZONA_HORARIA_DE_LIMA}. Cámbiala en Archivo > Configuración.`,
    )
  }
}

// appendRow toma cada texto como si se escribiera a mano y no respeta el formato de texto de
// la columna (prueba completa del 24/12: 00000001 quedó como el número 1). Un carné
// 001234567 se leería como 01234567, un "+51..." perdería el "+" y lo que empieza con "="
// sería una fórmula. El apóstrofo inicial obliga a Sheets a guardarlo como texto y no queda
// en el valor.
export function agregarFilaComoTexto(
  pestana: GoogleAppsScript.Spreadsheet.Sheet,
  fila: readonly unknown[],
): void {
  pestana.appendRow(fila.map((valor) => (typeof valor === 'string' ? `'${valor}` : valor)))
}

export function esTextoCorto(
  valor: unknown,
  longitudMaxima = LONGITUD_MAXIMA_DE_UN_DATO,
): valor is string {
  return typeof valor === 'string' && valor.length <= longitudMaxima
}

// Los ID de las hojas y el secreto van en las propiedades del script, nunca en
// el repositorio. Sin ellos la app no puede atender a nadie con seguridad.
export function propiedadObligatoria(propiedades: Propiedades, nombre: string): string {
  const valor = propiedades.getProperty(nombre)
  if (!valor) throw new Error(`Falta la propiedad del script ${nombre}.`)
  return valor
}

export function abrirPestana(
  propiedades: Propiedades,
  propiedadDelId: string,
  pestana: string,
): GoogleAppsScript.Spreadsheet.Sheet {
  const id = propiedadObligatoria(propiedades, propiedadDelId)
  const hoja = SpreadsheetApp.openById(id).getSheetByName(pestana)
  if (!hoja) throw new Error(`No se encontró la pestaña ${pestana}`)
  return hoja
}
