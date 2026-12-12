// Dobles en memoria de los servicios de Google: solo lo que el sistema usa.
import { createHmac } from 'node:crypto'

import type { Hoja } from '../ingreso/hoja.ts'

export function hojaEnMemoria(filas: unknown[][], zonaHoraria = 'America/Lima'): Hoja {
  return {
    getDataRange: () => ({ getValues: () => filas }),
    getParent: () => ({ getSpreadsheetTimeZone: () => zonaHoraria }),
  }
}

// En marzo de 1990 Lima tenía horario de verano: la medianoche era 04:00 UTC.
const QUINCE_DE_MARZO_DE_1990_EN_LIMA = new Date('1990-03-15T04:00:00Z')

// Como aparece la maestría en la columna Programa de BD_Egresados (Joel, 12/12).
export const MSC = 'MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)'

export const FILAS_DE_PRUEBA_BD_EGRESADOS: unknown[][] = [
  ['ID', 'Fecha de nacimiento', 'Nombres', 'Programa'],
  ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC],
]

// alUsarlas se llama con cada lectura, escritura o borrado, para vigilar cuándo se usan.
export function propiedadesEnMemoria(
  iniciales: Record<string, string> = {},
  alUsarlas: (uso: string, clave: string) => void = () => {},
) {
  const valores = new Map(Object.entries(iniciales))
  const propiedades = {
    valores,
    // Con el almacén lleno (500 KB en Apps Script), guardar lanza un error.
    lleno: false,
    getProperty(clave: string) {
      alUsarlas('leer una propiedad', clave)
      return valores.get(clave) ?? null
    },
    getProperties() {
      for (const clave of valores.keys()) alUsarlas('leer todas las propiedades', clave)
      return Object.fromEntries(valores)
    },
    setProperty(clave: string, valor: string) {
      alUsarlas('guardar una propiedad', clave)
      if (propiedades.lleno) throw new Error('Se superó el tamaño máximo de las propiedades.')
      valores.set(clave, valor)
      return propiedades
    },
    deleteProperty(clave: string) {
      alUsarlas('borrar una propiedad', clave)
      valores.delete(clave)
      return propiedades
    },
  }
  return propiedades
}

export function candadoEnMemoria() {
  const candado = {
    tomado: false,
    waitLock(_esperaMaximaEnMilisegundos: number) {
      candado.tomado = true
    },
    releaseLock() {
      candado.tomado = false
    },
  }
  return candado
}

export const SECRETO_DE_PRUEBA = 'secreto-ficticio-solo-para-pruebas'

// Como Utilities.computeHmacSha256Signature: bytes con signo (de -128 a 127).
function firmaHmacSha256(valor: string, clave: string): number[] {
  return [...createHmac('sha256', clave).update(valor, 'utf8').digest()].map((byte) =>
    byte > 127 ? byte - 256 : byte,
  )
}

// Los servicios de Google que usa ingresarALaApp, con BD_Egresados en memoria.
// usosSinCandado anota cada uso de los intentos guardados sin el candado del script
// tomado, y lecturasDeLaHojaConCandado, cada lectura de BD_Egresados o de la
// pestaña Deudas con el candado.
// errores y avisos anotan lo que el código registra con console.error y
// console.warn (en Apps Script va al registro de ejecuciones).
export function googleEnMemoria(
  filas: unknown[][] = FILAS_DE_PRUEBA_BD_EGRESADOS,
  filasDeDeudas: unknown[][] = [['ID', 'Deuda']],
) {
  const ID_DE_BD_EGRESADOS = 'id-de-prueba-de-bd-egresados'
  const ID_DE_BD_INSCRIPCIONES = 'id-de-prueba-de-bd-inscripciones'
  const candado = candadoEnMemoria()
  const usosSinCandado: string[] = []
  const lecturasDeLaHojaConCandado: string[] = []
  const errores: string[] = []
  const avisos: string[] = []
  const unirPartes = (partes: unknown[]) => partes.map(String).join(' ')
  const propiedades = propiedadesEnMemoria(
    {
      ID_BD_EGRESADOS: ID_DE_BD_EGRESADOS,
      ID_BD_INSCRIPCIONES: ID_DE_BD_INSCRIPCIONES,
      SECRETO_INTENTOS: SECRETO_DE_PRUEBA,
    },
    (uso, clave) => {
      if (clave.startsWith('intentos_') && !candado.tomado) usosSinCandado.push(uso)
    },
  )
  const hojaVigilada = (nombre: string, filasDeLaHoja: unknown[][]): Hoja => {
    const hojaSinVigilar = hojaEnMemoria(filasDeLaHoja)
    return {
      ...hojaSinVigilar,
      getDataRange() {
        if (candado.tomado) lecturasDeLaHojaConCandado.push(`leer ${nombre}`)
        return hojaSinVigilar.getDataRange()
      },
    }
  }
  const hojas: Record<string, Hoja> = {
    [`${ID_DE_BD_EGRESADOS}/BD_Egresados`]: hojaVigilada('BD_Egresados', filas),
    [`${ID_DE_BD_INSCRIPCIONES}/Deudas`]: hojaVigilada('Deudas', filasDeDeudas),
  }
  const globales = {
    console: {
      error: (...partes: unknown[]) => errores.push(unirPartes(partes)),
      warn: (...partes: unknown[]) => avisos.push(unirPartes(partes)),
    },
    LockService: { getScriptLock: () => candado },
    PropertiesService: { getScriptProperties: () => propiedades },
    SpreadsheetApp: {
      openById: (id: string) => ({
        getSheetByName: (nombre: string) => hojas[`${id}/${nombre}`] ?? null,
      }),
    },
    Utilities: { computeHmacSha256Signature: firmaHmacSha256 },
  }
  return {
    propiedades,
    candado,
    usosSinCandado,
    lecturasDeLaHojaConCandado,
    errores,
    avisos,
    globales,
  }
}

// google.script.run entrega al navegador una copia en JSON de lo que devuelve el servidor.
export function comoLoRecibeElNavegador(valor: unknown): unknown {
  return JSON.parse(JSON.stringify(valor))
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
