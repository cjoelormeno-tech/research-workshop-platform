// La pestaña "Accesos" de Egresados | USMP Virtual (H11; Joel, 20/12, pregunta 38): Joel
// sube ahí el usuario y la contraseña de Canvas de cada inscrito. La app solo la lee, y
// solo usa estas tres columnas.
import { columnaConTitulo, documentoDeLaCelda } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Accesos'

export type AccesosACanvas = { readonly usuario: string; readonly contrasena: string }

export function accesosDelEgresado(hoja: Hoja, documento: string): AccesosACanvas | undefined {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDelDocumento = columnaConTitulo(titulos, 'ID', NOMBRE_DE_LA_HOJA)
  const columnaDelUsuario = columnaConTitulo(titulos, 'Usuario', NOMBRE_DE_LA_HOJA)
  const columnaDeLaContrasena = columnaConTitulo(titulos, 'Contraseña', NOMBRE_DE_LA_HOJA)
  // Un ID escrito como número pierde los ceros (001234567 queda 1234567) y podría coincidir con
  // otro documento: le llegaría a alguien la contraseña de otra persona. El error no dice cuál.
  if (filas.some((fila) => typeof fila[columnaDelDocumento] === 'number')) {
    throw new Error(`La columna "ID" de ${NOMBRE_DE_LA_HOJA} debe estar en texto sin formato.`)
  }
  // Si Joel corrige un acceso, agrega otra fila abajo: vale la última.
  const fila = [...filas]
    .reverse()
    .find((candidata) => documentoDeLaCelda(candidata[columnaDelDocumento]) === documento)
  if (!fila) return undefined
  const celdaDelUsuario = fila[columnaDelUsuario]
  const celdaDeLaContrasena = fila[columnaDeLaContrasena]
  // Sheets deforma un número (pierde los ceros) o una fecha: el T3 llevaría accesos que no
  // sirven. Una celda vacía llega como texto vacío.
  if (typeof celdaDelUsuario !== 'string' || typeof celdaDeLaContrasena !== 'string') {
    throw new Error(
      `Las columnas "Usuario" y "Contraseña" de ${NOMBRE_DE_LA_HOJA} deben estar en texto sin formato.`,
    )
  }
  const usuario = celdaDelUsuario.trim()
  const contrasena = celdaDeLaContrasena
  // Una fila a medio llenar no son accesos: el T3 saldría vacío y no se reenvía.
  if (usuario === '' || contrasena.trim() === '') return undefined
  return { usuario, contrasena }
}
