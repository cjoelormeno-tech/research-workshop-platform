// Elegir un archivo en una página abierta en jsdom y esperar a que la página lo lea. Lo
// usan las pruebas de la página de ingreso y las del panel de pagos.
import type { JSDOM } from 'jsdom'

export const enBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64')

// Como si la persona eligiera un archivo de su computadora en el selector con ese id.
// jsdom no deja elegir archivos: el selector los guarda aquí y, como en el navegador,
// los suelta cuando la página le pone el valor vacío.
export function elegirArchivo(dom: JSDOM, id: string, bytes: number[], nombre: string, tipo: string): void {
  const archivo = new dom.window.File([new Uint8Array(bytes)], nombre, { type: tipo })
  const selector = dom.window.document.querySelector<HTMLInputElement>(`#${id}`)!
  let elegidos = [archivo]
  Object.defineProperty(selector, 'files', { get: () => elegidos, configurable: true })
  Object.defineProperty(selector, 'value', {
    get: () => {
      const [primero] = elegidos
      return primero ? `C:\\fakepath\\${primero.name}` : ''
    },
    set: (valor: string) => {
      if (valor === '') elegidos = []
    },
    configurable: true,
  })
}

// La página lee el archivo antes de enviarlo, y leer toma un momento: espera a que se
// cumpla la condición, o falla a los 2 segundos.
export async function esperarHasta(condicion: () => boolean): Promise<void> {
  const limite = Date.now() + 2000
  while (!condicion()) {
    if (Date.now() > limite) throw new Error('La condición no se cumplió a tiempo.')
    await new Promise((resolver) => setTimeout(resolver, 5))
  }
}
