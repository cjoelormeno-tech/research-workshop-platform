// La pestaña "Comprobantes de pago" de BD_Inscripciones (H10): una fila por captura del pago
// que sube el egresado, con el número del recibo que pagó.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Comprobantes de pago'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_NUMERO = 'Número de recibo'
const TITULO_DEL_ARCHIVO = 'ID del archivo'
const TITULO_DE_LA_FECHA = 'Fecha de subida'

export type ComprobanteDePagoSubido = {
  // El número de documento del egresado.
  readonly documento: string
  // El del recibo vigente al subirlo: Pagos cruza con él la captura y el pago en SAP.
  readonly numeroDeRecibo: string
  // El ID de la captura en Drive.
  readonly idDelArchivo: string
  readonly fecha: Date
}

export function filaDelComprobanteDePago(
  titulos: readonly unknown[],
  comprobante: ComprobanteDePagoSubido,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: comprobante.documento,
      [TITULO_DEL_NUMERO]: comprobante.numeroDeRecibo,
      [TITULO_DEL_ARCHIVO]: comprobante.idDelArchivo,
      [TITULO_DE_LA_FECHA]: comprobante.fecha,
    },
    NOMBRE_DE_LA_HOJA,
  )
}

// H11: sin las capturas que Pagos ya revisó.
export function sinRevisar(
  comprobantes: ReadonlyMap<string, ComprobanteEnRevision>,
  revisadas: ReadonlySet<string>,
): Map<string, ComprobanteEnRevision> {
  return new Map(
    [...comprobantes].filter(([, comprobante]) => !revisadas.has(comprobante.idDelArchivo)),
  )
}

export type ComprobanteEnRevision = {
  // El ID de la captura en Drive.
  readonly idDelArchivo: string
  readonly fecha: Date
}

// Los comprobantes subidos que Pagos aún no valida (H11), por documento del egresado.
// La pestaña se crea a mano: exige todas las columnas, para que un título mal escrito se
// note antes de guardar la captura.
export function comprobantesEnRevision(hoja: Hoja): Map<string, ComprobanteEnRevision> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const [columnaDelDocumento = 0, , columnaDelArchivo = 0, columnaDeLaFecha = 0] = [
    TITULO_DEL_DOCUMENTO,
    TITULO_DEL_NUMERO,
    TITULO_DEL_ARCHIVO,
    TITULO_DE_LA_FECHA,
  ].map((titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA))
  return new Map(
    filas.map((fila) => [
      documentoDeLaCelda(fila[columnaDelDocumento]),
      {
        idDelArchivo: String(fila[columnaDelArchivo]),
        fecha: new Date(fila[columnaDeLaFecha] as Date),
      },
    ]),
  )
}
