// La pestaña "Asesores de ventas" del archivo de BD_Egresados, que Joel mantiene al día
// porque los asesores rotan (H13, P37).
import { FORMATO_DE_CORREO } from '../confirmar-datos/datos-de-contacto.ts'
import { columnaConTitulo } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Asesores de ventas'
const TITULO_DEL_CORREO = 'Correo institucional'
// Joel (30/12, pregunta 54): todos los asesores usan un correo de la universidad. Con otro
// dominio, un error al escribir llevaría nombres y celulares de egresados a un extraño.
export const DOMINIO_DE_LOS_ASESORES = '@usmpvirtual.edu.pe'

// La primera fila de una hoja es la 1, y tiene los títulos.
const PRIMERA_FILA_CON_DATOS = 2

export type AsesoresDeVentas = {
  readonly correos: readonly string[]
  // Los números de fila de la hoja, para corregirlas: un correo mal escrito haría fallar el
  // envío a todos.
  readonly filasMalEscritas: readonly number[]
}

// Si no hay ninguno, falla: si no, nadie se enteraría de que el resumen no le llega a nadie.
export function leerAsesores(hoja: Hoja): AsesoresDeVentas {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = columnaConTitulo(titulos, TITULO_DEL_CORREO, NOMBRE_DE_LA_HOJA)
  const escritos = filas
    .map((fila, i) => ({ correo: String(fila[columna]).trim(), fila: i + PRIMERA_FILA_CON_DATOS }))
    .filter(({ correo }) => correo !== '')
  const bienEscritos = escritos.filter(({ correo }) => esDeLaUniversidad(correo))
  if (bienEscritos.length === 0) {
    throw new Error(
      `La pestaña Asesores de ventas no tiene ningún correo ${DOMINIO_DE_LOS_ASESORES} bien escrito.`,
    )
  }
  return {
    correos: bienEscritos.map(({ correo }) => correo),
    filasMalEscritas: escritos
      .filter((escrito) => !bienEscritos.includes(escrito))
      .map(({ fila }) => fila),
  }
}

function esDeLaUniversidad(correo: string): boolean {
  return FORMATO_DE_CORREO.test(correo) && correo.toLowerCase().endsWith(DOMINIO_DE_LOS_ASESORES)
}
