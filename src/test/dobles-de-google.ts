// Dobles en memoria de los servicios de Google: solo lo que el sistema usa.
import type { Hoja } from '../ingreso/bd-egresados.ts'

export function hojaEnMemoria(filas: unknown[][], zonaHoraria = 'America/Lima'): Hoja {
  return {
    getDataRange: () => ({ getValues: () => filas }),
    getParent: () => ({ getSpreadsheetTimeZone: () => zonaHoraria }),
  }
}

// Anota cómo se arma la página que devuelve doGet.
export function htmlServiceEnMemoria() {
  const pagina = { archivo: '', titulo: '', metaEtiquetas: {} as Record<string, string> }
  const salida = {
    setTitle(titulo: string) {
      pagina.titulo = titulo
      return salida
    },
    addMetaTag(nombre: string, contenido: string) {
      pagina.metaEtiquetas[nombre] = contenido
      return salida
    },
  }
  const HtmlService = {
    createHtmlOutputFromFile(archivo: string) {
      pagina.archivo = archivo
      return salida
    },
  }
  return { pagina, HtmlService }
}
