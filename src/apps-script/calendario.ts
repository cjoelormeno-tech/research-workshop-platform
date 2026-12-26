// Las fechas de la convocatoria vigente de BD_Calendario, que usan la landing y los
// correos.
import { leerConvocatorias } from '../calendario/bd-calendario.ts'
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import type { Convocatoria } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { abrirPestana } from './compartido.ts'

const PROPIEDAD_ID_BD_CALENDARIO = 'ID_BD_CALENDARIO'
const PESTANA_BD_CALENDARIO = 'BD_Calendario'

// undefined si ninguna convocatoria tiene la inscripción abierta o por abrir.
export function leerFechasDeLaConvocatoriaVigente(): FechasEnPalabras | undefined {
  return leerFechasDeLaConvocatoriaVigenteEl(new Date())
}

// H11: la convocatoria en que se preinscribió el egresado, aunque ya haya cerrado (P38).
export function leerFechasDeLaConvocatoriaVigenteEl(dia: Date): FechasEnPalabras | undefined {
  const { convocatorias, zonaHoraria } = leerBdCalendario()
  const convocatoria = convocatoriaVigente(convocatorias, dia)
  return convocatoria ? convocatoriaEnPalabras(convocatoria, zonaHoraria) : undefined
}

// Todas las convocatorias, con la zona horaria de la hoja, que hace falta para escribir sus
// fechas en palabras.
export function leerBdCalendario(): { convocatorias: Convocatoria[]; zonaHoraria: string } {
  const propiedades = PropertiesService.getScriptProperties()
  const hoja = abrirPestana(propiedades, PROPIEDAD_ID_BD_CALENDARIO, PESTANA_BD_CALENDARIO)
  return {
    convocatorias: leerConvocatorias(hoja, (aviso) => console.warn(aviso)),
    zonaHoraria: hoja.getParent().getSpreadsheetTimeZone(),
  }
}
