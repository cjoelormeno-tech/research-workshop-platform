// Por qué Pagos no pudo validar una captura (H11): un motivo de la lista de Joel (19/12,
// P21) o, con "otro", el que escribe el asistente.
import { EMPIEZA_CON_LETRA_O_NUMERO } from '../preinscripcion/comprobante.ts'

const MOTIVOS_DE_LA_LISTA: readonly unknown[] = [
  'monto incompleto',
  'pago no encontrado en SAP',
  'archivo ilegible',
  'no corresponde al recibo',
]
const OTRO = 'otro'
// La página limita el texto de "otro" a este largo.
const LONGITUD_MAXIMA_DEL_DETALLE = 200

export type MotivoLeido = {
  // Lo que se anota en la pestaña: con "otro", también lo que escribió el asistente.
  readonly enLaHoja: string
  // Lo que lee el egresado en el correo.
  readonly enElCorreo: string
}

// Lo que lee el egresado a partir de lo anotado en la pestaña (al volver a entrar a la app).
export function motivoParaElEgresado(enLaHoja: string): string {
  const prefijoDeOtro = `${OTRO}: `
  return enLaHoja.startsWith(prefijoDeOtro) ? enLaHoja.slice(prefijoDeOtro.length) : enLaHoja
}

// null si llegó algo que la página no envía (datos manipulados); { mensaje } si al asistente
// le falta elegir o escribir el motivo.
export function leerMotivo(
  motivo: unknown,
  detalle: unknown,
): MotivoLeido | { readonly mensaje: string } | null {
  if (motivo === '') return { mensaje: 'Elige el motivo.' }
  if (MOTIVOS_DE_LA_LISTA.includes(motivo)) {
    return { enLaHoja: motivo as string, enElCorreo: motivo as string }
  }
  if (motivo !== OTRO) return null
  if (typeof detalle !== 'string' || detalle.length > LONGITUD_MAXIMA_DEL_DETALLE) return null
  const texto = detalle.trim()
  if (texto === '') return { mensaje: 'Escribe el motivo.' }
  // La misma regla que la razón social de H8. La hoja guarda "otro: ...", que nunca empieza
  // con "=", así que aquí no es lo que evita fórmulas (revisión de código; quitarla es
  // decisión de Joel).
  if (!EMPIEZA_CON_LETRA_O_NUMERO.test(texto)) {
    return { mensaje: 'El motivo debe empezar con una letra o un número.' }
  }
  return { enLaHoja: `${OTRO}: ${texto}`, enElCorreo: texto }
}
