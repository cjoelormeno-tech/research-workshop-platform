// H8: el botón "Terminar" cierra la sesión también en el servidor. En una computadora
// compartida, quien llegue después no puede seguir con el código del egresado anterior.
import { esTextoCorto, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO } from './compartido.ts'
import { borrarSesion } from './sesion.ts'

// Responde lo mismo con un código vencido o inventado: no hay nada que decir de él.
export function cerrarSesion(datos: unknown): { readonly cerrado: true } {
  if (typeof datos === 'object' && datos !== null) {
    const { sesion } = datos as Record<string, unknown>
    if (esTextoCorto(sesion, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO)) borrarSesion(sesion)
  }
  return { cerrado: true }
}
