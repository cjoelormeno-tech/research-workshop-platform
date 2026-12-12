// Ayudante de pruebas: ejecuta el paquete de Apps Script como lo haría Google,
// un solo archivo en el ámbito global, con dobles de los servicios de Google.
import vm from 'node:vm'

import { empaquetar } from '../empaquetado/empaquetar.ts'

export async function cargarPaquete(globales: Record<string, unknown> = {}): Promise<vm.Context> {
  const archivos = await empaquetar()
  // En Apps Script, las fechas que entrega la hoja son del mismo entorno que el
  // código. Los dobles se crean fuera del paquete, así que el paquete usa su Date
  // (no enumerable, como en un entorno global real).
  const contexto = vm.createContext(
    Object.defineProperty({ ...globales }, 'Date', { value: Date, writable: true, configurable: true }),
  )
  vm.runInContext(archivos['Codigo.js'] ?? '', contexto)
  return contexto
}
