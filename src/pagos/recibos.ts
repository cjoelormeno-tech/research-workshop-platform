// La pestaña "Recibos" de BD_Inscripciones (H9): una fila por recibo que sube Pagos. La
// fila es también el registro de quién lo subió y cuándo.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Recibos'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_NUMERO = 'Número de recibo'
const TITULO_DEL_ARCHIVO = 'ID del archivo'

// La fila que se agrega cada vez que Pagos sube un recibo: documento es el número de
// documento del egresado, idDelArchivo el ID del recibo en Drive.
export function filaDelRecibo(
  titulos: readonly unknown[],
  documento: string,
  numeroDeRecibo: string,
  idDelArchivo: string,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: documento,
      [TITULO_DEL_NUMERO]: numeroDeRecibo,
      [TITULO_DEL_ARCHIVO]: idDelArchivo,
    },
    NOMBRE_DE_LA_HOJA,
  )
}

// Los documentos de los egresados que ya tienen un recibo.
export function documentosConRecibo(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDelDocumento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  return new Set(filas.map((fila) => documentoDeLaCelda(fila[columnaDelDocumento])))
}
