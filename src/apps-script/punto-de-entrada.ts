// Puntos de entrada de la app en Apps Script. Son las únicas funciones que el
// paquete deja a la vista (ver src/empaquetado/empaquetar.ts).

import { leerEgresados } from '../ingreso/bd-egresados.ts'
import { ingresar } from '../ingreso/ingresar.ts'
import type { ResultadoDeIngreso, SolicitudDeIngreso } from '../ingreso/reconocer-egresado.ts'

const PAGINA_DE_INGRESO = 'ingreso'
const TITULO_DE_LA_PAGINA = 'Inscripción | Taller Trabajo de Investigación'
const PROPIEDAD_ID_BD_EGRESADOS = 'ID_BD_EGRESADOS'
const PESTANA_BD_EGRESADOS = 'BD_Egresados'

export function doGet(): GoogleAppsScript.HTML.HtmlOutput {
  return HtmlService.createHtmlOutputFromFile(PAGINA_DE_INGRESO)
    .setTitle(TITULO_DE_LA_PAGINA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

export function ingresarALaApp(solicitud: SolicitudDeIngreso): ResultadoDeIngreso {
  return ingresar(solicitud, {
    egresados: leerEgresados(abrirBdEgresados()),
    intentos: { leer: () => undefined, guardar: () => {} },
    ahora: new Date(),
  })
}

function abrirBdEgresados(): GoogleAppsScript.Spreadsheet.Sheet {
  const id = PropertiesService.getScriptProperties().getProperty(PROPIEDAD_ID_BD_EGRESADOS) ?? ''
  const hoja = SpreadsheetApp.openById(id).getSheetByName(PESTANA_BD_EGRESADOS)
  if (!hoja) throw new Error(`No se encontró la pestaña ${PESTANA_BD_EGRESADOS}`)
  return hoja
}
