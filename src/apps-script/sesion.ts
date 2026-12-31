// La sesión del egresado en la caché del script: el código que reciben los pasos
// siguientes al ingreso y la marca de la DJ que se mostró o se aceptó.
import type { ResultadoDeIngreso } from '../ingreso/reconocer-egresado.ts'
import { esTextoCorto, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO } from './compartido.ts'

const PREFIJO_DE_SESION = 'sesion_'
export const SEGUNDOS_DE_SESION = 60 * 60
// En la caché, por sesión: la DJ que confirmarDatos mostró (H5).
export const PREFIJO_DE_DECLARACION = 'declaracion_'
export const DECLARACION_MOSTRADA = 'mostrada'
export const DECLARACION_ACEPTADA = 'aceptada'
// En la caché, por sesión: el ID en Drive de la firma que el egresado subió en esa misma
// sesión (H7, pregunta 34). H22: la DJ sale solo si esa sigue siendo la firma vigente.
export const PREFIJO_DE_FIRMA = 'firma_'

// Un código vencido (la caché lo borra a la hora, o antes) y uno inventado se tratan igual.
export const MENSAJE_SESION_VENCIDA =
  'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.'

// Lo que llega del navegador puede venir manipulado: un código de sesión es un texto de largo
// razonable (Utilities.getUuid da 36 caracteres). Lo demás se trata como un código inventado.
export function esCodigoDeSesion(valor: unknown): valor is string {
  return esTextoCorto(valor, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO)
}

// Quien puede inscribirse recibe además un código de sesión para los pasos siguientes.
export type RespuestaDeIngreso =
  | ResultadoDeIngreso
  | (ResultadoDeIngreso & { readonly sesion: string })

// Los pasos siguientes (H4 en adelante) mandan este código y nunca el documento:
// así nadie puede actuar sobre los datos de otra persona escribiendo su documento.
// La caché del script guarda a qué documento corresponde. Puede borrarlo antes de
// tiempo: entonces el egresado vuelve a entrar.
export function abrirSesion(resultado: ResultadoDeIngreso, documento: string): RespuestaDeIngreso {
  if (!resultado.reconocido || !resultado.puedeInscribirse) return resultado
  const sesion = Utilities.getUuid()
  CacheService.getScriptCache().put(PREFIJO_DE_SESION + sesion, documento, SEGUNDOS_DE_SESION)
  return { ...resultado, sesion }
}

// Borra la sesión y sus marcas: desde ese momento, el código no sirve para nada (H8).
export function borrarSesion(sesion: string): void {
  const cache = CacheService.getScriptCache()
  for (const prefijo of [PREFIJO_DE_SESION, PREFIJO_DE_DECLARACION, PREFIJO_DE_FIRMA]) {
    cache.remove(prefijo + sesion)
  }
}

// El documento del egresado que abrió la sesión, o null si el código venció o es inventado.
export function documentoDeLaSesion(sesion: string): string | null {
  return CacheService.getScriptCache().get(PREFIJO_DE_SESION + sesion)
}
