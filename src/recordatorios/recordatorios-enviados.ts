// La pestaña "Recordatorios" de BD_Inscripciones (H12): una fila por recordatorio de pago
// enviado, para que cada uno salga una sola vez por egresado.
import { esElMismoDia } from '../calendario/dias-de-lima.ts'
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import type { Recordatorio } from './recordatorio-que-toca.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Recordatorios'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_RECORDATORIO = 'Recordatorio'
const TITULO_DE_LA_FECHA = 'Fecha'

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

// T2.1 sale una sola vez. T2.2 y T2.3 solo valen un día: si están anotados en otro, fueron
// para un cierre que después se movió en BD_Calendario, y tocan otra vez con la fecha nueva.
export function yaLoRecibio(
  enviados: readonly RecordatorioAnotado[],
  { documento, recordatorio, fecha }: RecordatorioEnviado,
): boolean {
  return enviados.some(
    (enviado) =>
      enviado.documento === documento &&
      enviado.recordatorio === recordatorio &&
      (recordatorio === 'T2.1' || esElMismoDia(enviado.fecha, fecha)),
  )
}

export type RecordatorioAnotado = {
  readonly documento: string
  // Como está escrito en la pestaña.
  readonly recordatorio: string
  readonly fecha: Date
}

// La pestaña se crea a mano: exige todas las columnas antes de enviar, porque un correo que
// no se puede anotar saldría otra vez con cada llamada.
export function leerRecordatoriosEnviados(hoja: Hoja): RecordatorioAnotado[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const [documento = 0, recordatorio = 0, fecha = 0] = [
    TITULO_DEL_DOCUMENTO,
    TITULO_DEL_RECORDATORIO,
    TITULO_DE_LA_FECHA,
  ].map((titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA))
  return filas.map((fila) => ({
    documento: documentoDeLaCelda(fila[documento]),
    recordatorio: String(fila[recordatorio]),
    fecha: new Date(fila[fecha] as Date),
  }))
}
