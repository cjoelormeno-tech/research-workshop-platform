// La pestaña "Comprobantes de pago" de BD_Inscripciones (H10): una fila por captura del pago
// que sube el egresado, con el número del recibo que pagó.
import { filaBajoSusTitulos } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Comprobantes de pago'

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
      ID: comprobante.documento,
      'Número de recibo': comprobante.numeroDeRecibo,
      'ID del archivo': comprobante.idDelArchivo,
      'Fecha de subida': comprobante.fecha,
    },
    NOMBRE_DE_LA_HOJA,
  )
}
