// La pestaña "Recibos" de BD_Inscripciones (H9): una fila por recibo que sube Pagos. La
// fila es también el registro de quién lo subió y cuándo.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Recibos'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_NUMERO = 'Número de recibo'
const TITULO_DEL_ARCHIVO = 'ID del archivo'
const TITULO_DE_LA_FECHA = 'Fecha de emisión'
const TITULO_DE_LA_CUENTA = 'Cuenta'

export type ReciboSubido = {
  // El número de documento del egresado.
  readonly documento: string
  readonly numeroDeRecibo: string
  // El ID del recibo en Drive.
  readonly idDelArchivo: string
  readonly fecha: Date
  // La cuenta de Pagos que lo subió.
  readonly cuenta: string
}

// La fila que se agrega cada vez que Pagos sube un recibo: también dice quién y cuándo.
export function filaDelRecibo(titulos: readonly unknown[], recibo: ReciboSubido): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: recibo.documento,
      [TITULO_DEL_NUMERO]: recibo.numeroDeRecibo,
      [TITULO_DEL_ARCHIVO]: recibo.idDelArchivo,
      [TITULO_DE_LA_FECHA]: recibo.fecha,
      [TITULO_DE_LA_CUENTA]: recibo.cuenta,
    },
    NOMBRE_DE_LA_HOJA,
  )
}

export type ReciboVigente = Pick<ReciboSubido, 'numeroDeRecibo' | 'fecha'>

// El recibo vigente de cada egresado que ya tiene uno, por su documento: el de su última
// fila. La pestaña se crea a mano: exige todas las columnas, para que un título mal escrito
// se note antes de guardar el recibo o enviar el correo.
export function recibosVigentes(hoja: Hoja): Map<string, ReciboVigente> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const [columnaDelDocumento = 0, columnaDelNumero = 0, , columnaDeLaFecha = 0] = [
    TITULO_DEL_DOCUMENTO,
    TITULO_DEL_NUMERO,
    TITULO_DEL_ARCHIVO,
    TITULO_DE_LA_FECHA,
    TITULO_DE_LA_CUENTA,
  ].map((titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA))
  return new Map(
    filas.map((fila) => [
      documentoDeLaCelda(fila[columnaDelDocumento]),
      {
        numeroDeRecibo: String(fila[columnaDelNumero]),
        fecha: new Date(fila[columnaDeLaFecha] as Date),
      },
    ]),
  )
}
