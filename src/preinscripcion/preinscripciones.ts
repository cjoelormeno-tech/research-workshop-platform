// La pestaña "Preinscripciones" de BD_Inscripciones, donde la app anota a cada egresado
// que pidió su recibo (H8): una fila por preinscripción.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import type { Comprobante } from './comprobante.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Preinscripciones'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_LA_FECHA = 'Fecha de preinscripción'
const TITULO_DEL_COMPROBANTE = 'Comprobante'
const TITULO_DEL_RUC = 'RUC'
const TITULO_DE_LA_RAZON_SOCIAL = 'Razón social'
const TITULO_DE_LA_DIRECCION_FISCAL = 'Dirección fiscal'

// La fila que se agrega cuando el egresado confirma su preinscripción.
export function filaDeLaPreinscripcion(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
  comprobante: Comprobante,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: documento,
      [TITULO_DE_LA_FECHA]: fecha,
      ...datosDelComprobante(comprobante),
    },
    NOMBRE_DE_LA_HOJA,
  )
}

// Si el egresado ya tiene su fila: entonces ya pidió su recibo.
export function estaPreinscrito(hoja: Hoja, documento: string): boolean {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDelDocumento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  return filas.some((fila) => documentoDeLaCelda(fila[columnaDelDocumento]) === documento)
}

export type Preinscripcion = {
  readonly documento: string
  readonly fecha: Date
  readonly comprobante: Comprobante
}

// Las preinscripciones anotadas, en el orden de la hoja (H9).
export function leerPreinscripciones(hoja: Hoja): Preinscripcion[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = (titulo: string) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA)
  const columnaDelDocumento = columna(TITULO_DEL_DOCUMENTO)
  const columnaDeLaFecha = columna(TITULO_DE_LA_FECHA)
  const columnaDelComprobante = columna(TITULO_DEL_COMPROBANTE)
  const columnaDelRuc = columna(TITULO_DEL_RUC)
  const columnaDeLaRazonSocial = columna(TITULO_DE_LA_RAZON_SOCIAL)
  const columnaDeLaDireccionFiscal = columna(TITULO_DE_LA_DIRECCION_FISCAL)
  return filas.map((fila) => ({
    documento: documentoDeLaCelda(fila[columnaDelDocumento]),
    fecha: new Date(fila[columnaDeLaFecha] as Date),
    comprobante:
      fila[columnaDelComprobante] === 'Factura'
        ? {
            tipo: 'factura',
            ruc: String(fila[columnaDelRuc]),
            razonSocial: String(fila[columnaDeLaRazonSocial]),
            direccionFiscal: String(fila[columnaDeLaDireccionFiscal]),
          }
        : { tipo: 'boleta' },
  }))
}

function datosDelComprobante(comprobante: Comprobante): Record<string, string> {
  if (comprobante.tipo === 'boleta') return { [TITULO_DEL_COMPROBANTE]: 'Boleta' }
  return {
    [TITULO_DEL_COMPROBANTE]: 'Factura',
    [TITULO_DEL_RUC]: comprobante.ruc,
    [TITULO_DE_LA_RAZON_SOCIAL]: comprobante.razonSocial,
    [TITULO_DE_LA_DIRECCION_FISCAL]: comprobante.direccionFiscal,
  }
}
