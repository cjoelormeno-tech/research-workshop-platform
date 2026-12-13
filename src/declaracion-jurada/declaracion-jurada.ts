// La declaración jurada de participación en el taller (H5, Anexo 3 del documento del
// taller): los datos del egresado que lleva y su aceptación.
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { NOMBRE_DEL_PROGRAMA_DEL_PILOTO } from '../ingreso/requisitos.ts'

export type DatosDeLaDeclaracion = {
  readonly nombreCompleto: string
  readonly maestria: string
}

// El piloto es solo para la MSC: quien llega a la DJ es egresado de esa maestría,
// aunque también figure en BD_Egresados con otra.
export function datosDeLaDeclaracion(egresado: Egresado): DatosDeLaDeclaracion {
  return {
    nombreCompleto: `${egresado.nombres} ${egresado.apellidoPaterno} ${egresado.apellidoMaterno}`,
    maestria: NOMBRE_DEL_PROGRAMA_DEL_PILOTO,
  }
}
