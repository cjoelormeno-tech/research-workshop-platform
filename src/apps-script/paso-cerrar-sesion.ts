// H8: el botón "Terminar" cierra la sesión también en el servidor. En una computadora
// compartida, quien llegue después no puede seguir con el código del egresado anterior.
import { borrarSesion, esCodigoDeSesion } from './sesion.ts'

// Responde lo mismo con un código vencido o inventado: no hay nada que decir de él.
export function cerrarSesion(datos: unknown): { readonly cerrado: true } {
  if (typeof datos === 'object' && datos !== null) {
    const { sesion } = datos as Record<string, unknown>
    if (esCodigoDeSesion(sesion)) borrarSesion(sesion)
  }
  return { cerrado: true }
}
