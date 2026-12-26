// Datos de contacto que el egresado confirma o corrige después de entrar (H4):
// nombres, apellidos, correo personal y celular.
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

export type DatosDeContacto = Pick<
  Egresado,
  'nombres' | 'apellidoPaterno' | 'apellidoMaterno' | 'correoPersonal' | 'celular'
>

// Siempre la misma cantidad de asteriscos, para no revelar cuánto mide el dato.
const ASTERISCOS_DEL_CORREO = '*****'
const ASTERISCOS_DEL_CELULAR = '******'
const CIFRAS_VISIBLES_DEL_CELULAR = 3

// Lo que ve el egresado al entrar: el correo y el celular en parte ocultos, para
// que nadie más los vea completos.
export function datosParaConfirmar(egresado: Egresado): DatosDeContacto {
  return {
    nombres: egresado.nombres,
    apellidoPaterno: egresado.apellidoPaterno,
    apellidoMaterno: egresado.apellidoMaterno,
    correoPersonal: ocultarCorreo(egresado.correoPersonal),
    celular: ocultarCelular(egresado.celular),
  }
}

export type RevisionDeCambios =
  | { readonly valido: true; readonly cambios: Partial<DatosDeContacto> }
  | { readonly valido: false; readonly mensaje: string }

type Campo = keyof DatosDeContacto

const CAMPOS: readonly Campo[] = [
  'nombres',
  'apellidoPaterno',
  'apellidoMaterno',
  'correoPersonal',
  'celular',
]
// El egresado solo los vio ocultos, así que los escribe de nuevo: vacíos, no cambian.
const SE_ESCRIBEN_DE_NUEVO: readonly Campo[] = ['correoPersonal', 'celular']
const NOMBRES_Y_APELLIDOS: readonly Campo[] = ['nombres', 'apellidoPaterno', 'apellidoMaterno']
const MENSAJE_NOMBRE_VACIO = 'Escribe tus nombres y tus apellidos: no pueden quedar vacíos.'
// Empieza con una letra (así nunca con "=", que Sheets tomaría como fórmula) y sigue
// con letras de cualquier idioma, con sus tildes, espacios, apóstrofos, guiones o
// puntos: "Ángela Ñusta", "D'Prueba", "Pérez-Ficticia O’Inventada Jr.".
const FORMATO_DE_NOMBRE = /^\p{L}[\p{L}\p{M} '’.-]*$/u
const MENSAJE_NOMBRE_CON_SIMBOLOS =
  'Revisa tus nombres y tus apellidos: usa solo letras, espacios, apóstrofos, guiones o puntos.'

// Empieza con una letra o un número (así nunca empieza con "=", que Sheets tomaría
// como fórmula), tiene una sola @ y un dominio con punto.
export const FORMATO_DE_CORREO =/^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/
const MENSAJE_CORREO_INVALIDO = 'Revisa tu correo personal: debe tener la forma nombre@dominio.com.'
const MENSAJE_CORREO_FALTANTE = 'Escribe tu correo personal: lo necesitamos para tu declaración jurada.'
// 9 dígitos de un celular de Perú, o "+" con el código del país y el número (hasta
// 15 dígitos en total, como permite la numeración internacional).
const FORMATO_DE_CELULAR = /^(\d{9}|\+\d{8,15})$/
const MENSAJE_CELULAR_INVALIDO =
  'Revisa tu celular: escribe sus 9 dígitos o, si es de otro país, el número con "+" ' +
  'y el código del país.'
const MENSAJE_CELULAR_FALTANTE = 'Escribe tu celular: lo necesitamos para tu declaración jurada.'

// Compara lo que manda la página con los datos actuales y da solo los que cambiaron.
// Solo revisa el formato de los datos que cambian.
export function revisarCambios(actuales: DatosDeContacto, escritos: DatosDeContacto): RevisionDeCambios {
  const propuestos = {
    nombres: escritos.nombres.trim(),
    apellidoPaterno: escritos.apellidoPaterno.trim(),
    apellidoMaterno: escritos.apellidoMaterno.trim(),
    correoPersonal: escritos.correoPersonal.trim(),
    celular: sinSeparadores(escritos.celular),
  }
  const cambiados = CAMPOS.filter((campo) => cambio(campo, actuales[campo], propuestos[campo]))
  const cambios: Partial<DatosDeContacto> = Object.fromEntries(
    cambiados.map((campo) => [campo, propuestos[campo]]),
  )
  // Un nombre o un apellido que cambia no puede quedar vacío. Quien ya no tenía
  // apellido materno en BD_Egresados puede seguir sin él: no es un cambio.
  if (NOMBRES_Y_APELLIDOS.some((campo) => cambios[campo] === '')) {
    return { valido: false, mensaje: MENSAJE_NOMBRE_VACIO }
  }
  const nombresCambiados = NOMBRES_Y_APELLIDOS.flatMap((campo) => cambios[campo] ?? [])
  if (nombresCambiados.some((nombre) => !FORMATO_DE_NOMBRE.test(nombre))) {
    return { valido: false, mensaje: MENSAJE_NOMBRE_CON_SIMBOLOS }
  }
  // Joel (13/12): la DJ siempre lleva el correo y el celular, así que quien no
  // tiene uno registrado lo escribe.
  const falta = (campo: Campo) => actuales[campo].trim() === '' && propuestos[campo] === ''
  if (falta('correoPersonal')) return { valido: false, mensaje: MENSAJE_CORREO_FALTANTE }
  if (falta('celular')) return { valido: false, mensaje: MENSAJE_CELULAR_FALTANTE }
  if (cambios.correoPersonal !== undefined && !FORMATO_DE_CORREO.test(cambios.correoPersonal)) {
    return { valido: false, mensaje: MENSAJE_CORREO_INVALIDO }
  }
  if (cambios.celular !== undefined && !FORMATO_DE_CELULAR.test(cambios.celular)) {
    return { valido: false, mensaje: MENSAJE_CELULAR_INVALIDO }
  }
  return { valido: true, cambios }
}

// "+34 (600) 000-000" se guarda como "+34600000000".
function sinSeparadores(celular: string): string {
  return celular.replace(/[\s().-]/g, '')
}

// Lo propuesto ya viene sin espacios alrededor; el dato actual puede traerlos de la
// hoja, y eso no es un cambio.
function cambio(campo: Campo, actual: string, propuesto: string): boolean {
  if (propuesto === '' && SE_ESCRIBEN_DE_NUEVO.includes(campo)) return false
  return propuesto !== actual.trim()
}

// e*****@example.com: la primera letra y el dominio. Sin correo, nada que ocultar.
export function ocultarCorreo(correo: string): string {
  if (correo === '') return ''
  return correo.slice(0, 1) + ASTERISCOS_DEL_CORREO + correo.slice(correo.lastIndexOf('@'))
}

// ******123: las tres últimas cifras. Sin celular, nada que ocultar.
export function ocultarCelular(celular: string): string {
  if (celular === '') return ''
  return ASTERISCOS_DEL_CELULAR + celular.slice(-CIFRAS_VISIBLES_DEL_CELULAR)
}
