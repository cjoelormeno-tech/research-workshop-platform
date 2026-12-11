// Ayudante de pruebas: ejecuta el paquete de Apps Script como lo haría Google,
// un solo archivo en el ámbito global, con dobles de los servicios de Google.
import vm from 'node:vm'

import { empaquetar } from '../empaquetado/empaquetar.ts'

export async function cargarPaquete(globales: Record<string, unknown> = {}): Promise<vm.Context> {
  const archivos = await empaquetar()
  const contexto = vm.createContext(globales)
  vm.runInContext(archivos['Codigo.js'] ?? '', contexto)
  return contexto
}
