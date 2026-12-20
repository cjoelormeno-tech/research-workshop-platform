// La pestaña "Validaciones de pago" de BD_Inscripciones (H11): una fila por captura que
// revisa Pagos, con el resultado, quién y cuándo. Nada se borra ni se sobrescribe.
import { filaBajoSusTitulos } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Validaciones de pago'
const TITULOS = {
  documento: 'ID',
  archivo: 'ID del archivo',
  resultado: 'Resultado',
  motivo: 'Motivo',
  fecha: 'Fecha',
  cuenta: 'Cuenta',
} as const
const VALIDO = 'válido'

export type ValidacionDePago = {
  // El número de documento del egresado.
  readonly documento: string
  // El ID de la captura revisada, el mismo de "Comprobantes de pago".
  readonly idDelArchivo: string
  readonly fecha: Date
  // La cuenta de Pagos que la revisó.
  readonly cuenta: string
}

export function filaDeLaValidacion(titulos: readonly unknown[], validacion: ValidacionDePago): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULOS.documento]: validacion.documento,
      [TITULOS.archivo]: validacion.idDelArchivo,
      [TITULOS.resultado]: VALIDO,
      [TITULOS.motivo]: '',
      [TITULOS.fecha]: validacion.fecha,
      [TITULOS.cuenta]: validacion.cuenta,
    },
    NOMBRE_DE_LA_HOJA,
  )
}
