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
  // Si Joel corrige un acceso, agrega otra fila abajo: vale la última.
  const fila = [...filas]
    .reverse()
    .find((candidata) => documentoDeLaCelda(candidata[columnaDelDocumento]) === documento)
  if (!fila) return undefined
  const usuario = String(fila[columnaDelUsuario]).trim()
  const contrasena = String(fila[columnaDeLaContrasena])
  // Una fila a medio llenar no son accesos: el T3 saldría vacío y no se reenvía.
  if (usuario === '' || contrasena.trim() === '') return undefined
  return { usuario, contrasena }
}
