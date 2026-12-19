// La pestaña "Recibos" de BD_Inscripciones (H9): una fila por recibo que sube Pagos. La
// fila es también el registro de quién lo subió y cuándo.
import { columnaConTitulo, documentoDeLaCelda } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Recibos'
const TITULO_DEL_DOCUMENTO = 'ID'

// Los documentos de los egresados que ya tienen un recibo.
export function documentosConRecibo(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDelDocumento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  return new Set(filas.map((fila) => documentoDeLaCelda(fila[columnaDelDocumento])))
}
