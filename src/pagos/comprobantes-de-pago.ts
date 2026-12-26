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

// Los documentos de quienes subieron alguna captura, la haya revisado Pagos o no (H12).
export function documentosConComprobante(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  return new Set(filas.map((fila) => documentoDeLaCelda(fila[columna])))
}

export type ComprobanteEnRevision = {
  // El ID de la captura en Drive.
  readonly idDelArchivo: string
  readonly fecha: Date
}

// Por documento del egresado, la última captura que subió, si Pagos aún no la revisa (H11:
// revisadas son los ID de las capturas ya revisadas).
// La pestaña se crea a mano: exige todas las columnas, para que un título mal escrito se
// note antes de guardar la captura.
export function comprobantesEnRevision(
  hoja: Hoja,
  revisadas: ReadonlySet<string>,
): Map<string, ComprobanteEnRevision> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const [columnaDelDocumento = 0, , columnaDelArchivo = 0, columnaDeLaFecha = 0] = [
    TITULO_DEL_DOCUMENTO,
    TITULO_DEL_NUMERO,
    TITULO_DEL_ARCHIVO,
    TITULO_DE_LA_FECHA,
  ].map((titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA))
  const ultimas = new Map<string, ComprobanteEnRevision>(
    filas.map((fila) => [
      documentoDeLaCelda(fila[columnaDelDocumento]),
      {
        idDelArchivo: String(fila[columnaDelArchivo]),
        fecha: new Date(fila[columnaDeLaFecha] as Date),
      },
    ]),
  )
  return new Map([...ultimas].filter(([, ultima]) => !revisadas.has(ultima.idDelArchivo)))
}
