// Lo que comparten las funciones que llama un activador diario de Apps Script (H12 y H13).
import { horaDeLima } from '../calendario/dias-de-lima.ts'
import { sinDirecciones } from './correo.ts'

// Joel (19/12, P37): a las 8 de la mañana, hora de Lima. El activador corre entre las 8 y las
// 9; hasta el mediodía queda margen si se atrasa o si hay que ejecutarlo a mano.
const HORA_DE_INICIO = 8
const HORA_DE_FIN = 12

// Apps Script deja que el navegador llame a cualquier función visible, y Google no documenta
// que un activador pueda llamar a una que no lo es. Por eso estas funciones no reciben ni
// devuelven nada y solo trabajan en la mañana: quien las llame por su cuenta solo consigue que
// salga, una vez, lo que tocaba esa misma mañana.
export function cadaManana(siFalla: string, enviar: (ahora: Date) => void): void {
  const ahora = new Date()
  const hora = horaDeLima(ahora)
  if (hora < HORA_DE_INICIO || hora >= HORA_DE_FIN) return
  try {
    enviar(ahora)
  } catch (error) {
    // Google le avisa a la cuenta dueña solo si la ejecución termina con error. El detalle va
    // al registro: los errores de Google pueden llevar el ID de un archivo o la dirección de
    // alguien, y los vería quien llame a la función desde el navegador.
    console.error(siFalla, sinDirecciones(String(error)))
    throw new Error(`${siFalla} Revisa el registro de ejecuciones.`)
  }
}
