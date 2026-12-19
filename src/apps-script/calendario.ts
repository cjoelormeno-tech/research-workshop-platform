// Las fechas de la convocatoria vigente de BD_Calendario, que usan la landing y los
// correos.
import { leerConvocatorias } from '../calendario/bd-calendario.ts'
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { abrirPestana } from './compartido.ts'

const PROPIEDAD_ID_BD_CALENDARIO = 'ID_BD_CALENDARIO'
const PESTANA_BD_CALENDARIO = 'BD_Calendario'

// undefined si ninguna convocatoria tiene la inscripción abierta o por abrir.
export function leerFechasDeLaConvocatoriaVigente(): FechasEnPalabras | undefined {
  const propiedades = PropertiesService.getScriptProperties()
  const hoja = abrirPestana(propiedades, PROPIEDAD_ID_BD_CALENDARIO, PESTANA_BD_CALENDARIO)
  const zonaHoraria = hoja.getParent().getSpreadsheetTimeZone()
  const convocatorias = leerConvocatorias(hoja, (aviso) => console.warn(aviso))
  const convocatoria = convocatoriaVigente(convocatorias, new Date())
  return convocatoria ? convocatoriaEnPalabras(convocatoria, zonaHoraria) : undefined
}
