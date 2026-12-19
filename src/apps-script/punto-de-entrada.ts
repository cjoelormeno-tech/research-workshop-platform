// Puntos de entrada de la app en Apps Script. Son las únicas funciones que el
// paquete deja a la vista (ver src/empaquetado/empaquetar.ts). Cada paso de la
// inscripción tiene su archivo (paso-*.ts); lo que comparten está en compartido.ts
// y en sesion.ts.

import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { leerFechasDeLaConvocatoriaVigente } from './calendario.ts'

export { cerrarSesion } from './paso-cerrar-sesion.ts'
export { confirmarDatos } from './paso-confirmar-datos.ts'
export { confirmarPreinscripcion } from './paso-confirmar-preinscripcion.ts'
export { aceptarDeclaracion } from './paso-declaracion-jurada.ts'
export { descargarDeclaracion } from './paso-descargar-declaracion.ts'
export { ingresarALaApp } from './paso-ingreso.ts'
export { abrirPanelDePagos, subirRecibo } from './paso-panel-de-pagos.ts'
export { subirDocumento } from './paso-subir-documentos.ts'

const PAGINA_DE_INGRESO = 'ingreso'
const TITULO_DE_LA_PAGINA = 'Inscripción | Taller Trabajo de Investigación'
// La landing pide las fechas con ?datos=calendario.
const PEDIDO_DE_FECHAS = 'calendario'

export function doGet(
  evento?: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.HTML.HtmlOutput | GoogleAppsScript.Content.TextOutput {
  if (evento?.parameter?.datos === PEDIDO_DE_FECHAS) return fechasDeLaConvocatoriaVigente()
  return pagina(PAGINA_DE_INGRESO, TITULO_DE_LA_PAGINA)
}

function pagina(archivo: string, titulo: string): GoogleAppsScript.HTML.HtmlOutput {
  return HtmlService.createHtmlOutputFromFile(archivo)
    .setTitle(titulo)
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
    return leerFechasDeLaConvocatoriaVigente() ?? SIN_CONVOCATORIA
  } catch (error) {
    // Por ejemplo, falta la propiedad ID_BD_CALENDARIO o una columna de la hoja.
    console.error('No se pudieron leer las fechas de BD_Calendario.', String(error))
    return {}
  }
}
