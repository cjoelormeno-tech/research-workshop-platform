// La pestaña "Abandonos avisados" de BD_Inscripciones (H13): una fila por egresado y paso que
// ya salió en un resumen, para no repetirlo.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Abandonos avisados'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_PASO = 'Paso'
const TITULO_DE_LA_FECHA = 'Fecha'

export type PasoAvisado = {
  // El número de documento del egresado.
  readonly documento: string
  readonly paso: string
  // Cuándo salió en el resumen.
  readonly fecha: Date
}

export function filaDelAbandono(
  titulos: readonly unknown[],
  { documento, paso, fecha }: PasoAvisado,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    { [TITULO_DEL_DOCUMENTO]: documento, [TITULO_DEL_PASO]: paso, [TITULO_DE_LA_FECHA]: fecha },
    NOMBRE_DE_LA_HOJA,
  )
}

// Una fila sin documento (vaciada a mano) no es de nadie.
export function leerPasosAvisados(hoja: Hoja): PasoAvisado[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  const paso = columnaConTitulo(titulos, TITULO_DEL_PASO, NOMBRE_DE_LA_HOJA)
  const fecha = columnaConTitulo(titulos, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)
  return filas
    .map((fila) => ({
      documento: documentoDeLaCelda(fila[documento]),
      paso: String(fila[paso]),
      fecha: new Date(fila[fecha] as Date),
    }))
    .filter((leida) => leida.documento !== '')
}
