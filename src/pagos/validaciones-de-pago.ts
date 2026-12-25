// La pestaña "Validaciones de pago" de BD_Inscripciones (H11): una fila por captura que
// revisa Pagos, con el resultado, quién y cuándo. Nada se borra ni se sobrescribe.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import { motivoParaElEgresado } from './motivo-no-valido.ts'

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
const NO_VALIDO = 'no válido'

export type ValidacionDePago = {
  // El número de documento del egresado.
  readonly documento: string
  // El ID de la captura revisada, el mismo de "Comprobantes de pago".
  readonly idDelArchivo: string
  readonly esValido: boolean
  // Por qué no es válido (P21); vacío si es válido.
  readonly motivo: string
  readonly fecha: Date
  // La cuenta de Pagos que la revisó.
  readonly cuenta: string
}

export type Validaciones = {
  // Los ID de las capturas que Pagos ya revisó: ya no están en revisión.
  readonly revisadas: ReadonlySet<string>
  // Los documentos de los egresados con una captura revisada como "válido", con la fecha
  // en que se validó (H18: "Validado el" en el panel).
  readonly inscritos: ReadonlyMap<string, Date>
  // La última captura "no válida" de cada egresado.
  readonly rechazos: ReadonlyMap<string, RechazoDeCaptura>
}

export type RechazoDeCaptura = {
  // Por qué no fue válida, como lo lee el egresado.
  readonly motivo: string
  // Cuándo la revisó Pagos (H18: el panel la muestra).
  readonly fecha: Date
}

// La pestaña se crea a mano: exige todas las columnas, para que un título mal escrito se
// note antes de enviar el correo al egresado.
export function leerValidaciones(hoja: Hoja): Validaciones {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const [documento = 0, archivo = 0, resultado = 0, motivo = 0, fecha = 0] = Object.values(TITULOS).map(
    (titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA),
  )
  const validas = filas.filter((fila) => fila[resultado] === VALIDO)
  const noValidas = filas.filter((fila) => fila[resultado] === NO_VALIDO)
  return {
    revisadas: new Set(filas.map((fila) => String(fila[archivo]))),
    inscritos: new Map(
      validas.map((fila) => [documentoDeLaCelda(fila[documento]), new Date(fila[fecha] as Date)]),
    ),
    rechazos: new Map(
      noValidas.map((fila) => [
        documentoDeLaCelda(fila[documento]),
        { motivo: motivoParaElEgresado(String(fila[motivo])), fecha: new Date(fila[fecha] as Date) },
      ]),
    ),
  }
}

export function filaDeLaValidacion(titulos: readonly unknown[], validacion: ValidacionDePago): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULOS.documento]: validacion.documento,
      [TITULOS.archivo]: validacion.idDelArchivo,
      [TITULOS.resultado]: validacion.esValido ? VALIDO : NO_VALIDO,
      [TITULOS.motivo]: validacion.motivo,
      [TITULOS.fecha]: validacion.fecha,
      [TITULOS.cuenta]: validacion.cuenta,
    },
    NOMBRE_DE_LA_HOJA,
  )
}
