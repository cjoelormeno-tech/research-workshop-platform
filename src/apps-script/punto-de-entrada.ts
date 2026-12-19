// Puntos de entrada de la app en Apps Script. Son las únicas funciones que el
// paquete deja a la vista (ver src/empaquetado/empaquetar.ts). Cada paso de la
// inscripción tiene su archivo (paso-*.ts); lo que comparten está en compartido.ts
// y en sesion.ts.

import { leerConvocatorias } from '../calendario/bd-calendario.ts'
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { abrirPestana } from './compartido.ts'

export { confirmarDatos } from './paso-confirmar-datos.ts'
export { aceptarDeclaracion } from './paso-declaracion-jurada.ts'
export { descargarDeclaracion } from './paso-descargar-declaracion.ts'
export { ingresarALaApp } from './paso-ingreso.ts'
export { subirDocumento } from './paso-subir-documentos.ts'

const PAGINA_DE_INGRESO = 'ingreso'
const TITULO_DE_LA_PAGINA = 'Inscripción | Taller Trabajo de Investigación'
const PROPIEDAD_ID_BD_CALENDARIO = 'ID_BD_CALENDARIO'
const PESTANA_BD_CALENDARIO = 'BD_Calendario'
// La landing pide las fechas con ?datos=calendario.
const PEDIDO_DE_FECHAS = 'calendario'

export function doGet(
  evento?: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.HTML.HtmlOutput | GoogleAppsScript.Content.TextOutput {
  if (evento?.parameter?.datos === PEDIDO_DE_FECHAS) return fechasDeLaConvocatoriaVigente()
  return HtmlService.createHtmlOutputFromFile(PAGINA_DE_INGRESO)
    .setTitle(TITULO_DE_LA_PAGINA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

// Entre convocatorias, la landing dice "Pronto anunciaremos las nuevas fechas" (Joel, 19/12).
const SIN_CONVOCATORIA = { sinConvocatoria: true } as const

// Las fechas que muestra la landing, ya escritas en palabras. Son datos públicos: no
// lleva nada de los egresados. Si la app no pudo leerlas, responde sin fechas y la
// landing deja las suyas.
function fechasDeLaConvocatoriaVigente(): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(leerFechasParaLaLanding())).setMimeType(
    ContentService.MimeType.JSON,
  )
}

function leerFechasParaLaLanding(): Partial<FechasEnPalabras> | typeof SIN_CONVOCATORIA {
  try {
    const propiedades = PropertiesService.getScriptProperties()
    const hoja = abrirPestana(propiedades, PROPIEDAD_ID_BD_CALENDARIO, PESTANA_BD_CALENDARIO)
    const zonaHoraria = hoja.getParent().getSpreadsheetTimeZone()
    const convocatorias = leerConvocatorias(hoja, (aviso) => console.warn(aviso))
    const convocatoria = convocatoriaVigente(convocatorias, new Date())
    return convocatoria ? convocatoriaEnPalabras(convocatoria, zonaHoraria) : SIN_CONVOCATORIA
  } catch (error) {
    // Por ejemplo, falta la propiedad ID_BD_CALENDARIO o una columna de la hoja.
    console.error('No se pudieron leer las fechas de BD_Calendario.', String(error))
    return {}
  }
}
