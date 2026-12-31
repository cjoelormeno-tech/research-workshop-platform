// La pestaña "Recordatorios" de BD_Inscripciones (H12): una fila por recordatorio de pago
// enviado, para que cada uno salga una sola vez por egresado.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Recordatorios'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_RECORDATORIO = 'Recordatorio'
const TITULO_DE_LA_FECHA = 'Fecha'

// T2.1 es el de los 3 días (H12).
export type Recordatorio = 'T2.1'

export type RecordatorioEnviado = {
  // El número de documento del egresado.
  readonly documento: string
  readonly recordatorio: Recordatorio
  readonly fecha: Date
}

export function filaDelRecordatorio(
  titulos: readonly unknown[],
  { documento, recordatorio, fecha }: RecordatorioEnviado,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: documento,
      [TITULO_DEL_RECORDATORIO]: recordatorio,
      [TITULO_DE_LA_FECHA]: fecha,
    },
    NOMBRE_DE_LA_HOJA,
  )
}

// Los documentos de quienes ya recibieron algún recordatorio. La pestaña se crea a mano:
// exige todas las columnas antes de enviar, porque un correo que no se puede anotar saldría
// otra vez cada mañana.
export function documentosConRecordatorio(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const [columnaDelDocumento = 0] = [
    TITULO_DEL_DOCUMENTO,
    TITULO_DEL_RECORDATORIO,
    TITULO_DE_LA_FECHA,
  ].map((titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA))
  return new Set(filas.map((fila) => documentoDeLaCelda(fila[columnaDelDocumento])))
}
