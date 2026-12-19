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

function datosDelComprobante(comprobante: Comprobante): Record<string, string> {
  if (comprobante.tipo === 'boleta') return { [TITULO_DEL_COMPROBANTE]: 'Boleta' }
  return {
    [TITULO_DEL_COMPROBANTE]: 'Factura',
    [TITULO_DEL_RUC]: comprobante.ruc,
    [TITULO_DE_LA_RAZON_SOCIAL]: comprobante.razonSocial,
    [TITULO_DE_LA_DIRECCION_FISCAL]: comprobante.direccionFiscal,
  }
}
