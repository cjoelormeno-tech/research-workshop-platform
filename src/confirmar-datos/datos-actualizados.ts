// Lee la pestaña "Datos actualizados" de BD_Inscripciones, donde la app guarda los
// datos de contacto que corrigió cada egresado (H4). Cada confirmación con cambios
// agrega una fila con solo los datos que cambiaron; las demás celdas quedan vacías.
import { columnaConTitulo, documentoDeLaCelda } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import type { DatosDeContacto } from './datos-de-contacto.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Datos actualizados'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_LA_FECHA = 'Fecha'
// Los mismos títulos que en BD_Egresados.
const TITULOS_DE_LOS_DATOS: Readonly<Record<keyof DatosDeContacto, string>> = {
  nombres: 'Nombres',
  apellidoPaterno: 'Apellido Paterno',
  apellidoMaterno: 'Apellido Materno',
  correoPersonal: 'Correo personal',
  celular: 'Teléfono',
}

// Devuelve, por documento, el dato más reciente de cada campo que el egresado
// corrigió. Las filas están en el orden en que se guardaron: la última gana.
export function leerDatosActualizados(hoja: Hoja): Map<string, Partial<DatosDeContacto>> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  const columnas = Object.entries(TITULOS_DE_LOS_DATOS).map(
    ([campo, titulo]) => [campo, columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA)] as const,
  )
  const actualizados = new Map<string, Partial<DatosDeContacto>>()
  for (const fila of filas) {
    const clave = documentoDeLaCelda(fila[documento])
    const cambiados = columnas
      .filter(([, columna]) => fila[columna] !== '')
      .map(([campo, columna]) => [campo, String(fila[columna])])
    actualizados.set(clave, { ...actualizados.get(clave), ...Object.fromEntries(cambiados) })
  }
  return actualizados
}

// La fila que se agrega a "Datos actualizados" cuando el egresado cambia algo: el
// documento, la fecha y solo los datos que cambiaron, cada uno bajo su título.
export function filaDeDatosActualizados(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
  cambios: Partial<DatosDeContacto>,
): unknown[] {
  const fila: unknown[] = titulos.map(() => '')
  fila[columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)] = documento
  fila[columnaConTitulo(titulos, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)] = fecha
  for (const [campo, titulo] of Object.entries(TITULOS_DE_LOS_DATOS)) {
    const valor = cambios[campo as keyof DatosDeContacto]
    if (valor !== undefined) fila[columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA)] = valor
  }
  return fila
}

// La app usa siempre el dato más reciente: lo corregido en "Datos actualizados" va
// por encima de lo que trae BD_Egresados desde Admisión.
export function aplicarDatosActualizados(
  egresados: readonly Egresado[],
  actualizados: ReadonlyMap<string, Partial<DatosDeContacto>>,
): Egresado[] {
  return egresados.map((egresado) => ({ ...egresado, ...actualizados.get(egresado.documento) }))
}
