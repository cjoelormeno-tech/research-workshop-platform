// Puntos de entrada de la app en Apps Script. Son las únicas funciones que el
// paquete deja a la vista (ver src/empaquetado/empaquetar.ts).

const PAGINA_DE_INGRESO = 'ingreso'
const TITULO_DE_LA_PAGINA = 'Inscripción | Taller Trabajo de Investigación'

export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
  return HtmlService.createHtmlOutputFromFile(PAGINA_DE_INGRESO)
    .setTitle(TITULO_DE_LA_PAGINA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

export function ingresarALaApp(): void {}
