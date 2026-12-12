// Ayudante de pruebas: ejecuta el paquete de Apps Script como lo haría Google,
// un solo archivo en el ámbito global, con dobles de los servicios de Google.
import vm from 'node:vm'

import { empaquetar } from '../empaquetado/empaquetar.ts'

// La hora que ve el paquete en las pruebas: el lunes 21/12/2026 a las 10:00 de
// Lima, dentro del periodo de inscripción. Con el reloj real, el resultado de
// las pruebas dependería del día en que se corren.
export const AHORA_DE_PRUEBA = new Date('2026-12-21T15:00:00Z')

export async function cargarPaquete(
  globales: Record<string, unknown> = {},
  ahora: Date = AHORA_DE_PRUEBA,
): Promise<vm.Context> {
  const archivos = await empaquetar()
  // En Apps Script, las fechas que entrega la hoja son del mismo entorno que el
  // código. Los dobles se crean fuera del paquete, así que el paquete usa un Date
  // de este entorno (no enumerable, como en un entorno global real).
  const contexto = vm.createContext(
    Object.defineProperty({ ...globales }, 'Date', {
      value: relojDetenidoEn(ahora),
      writable: true,
      configurable: true,
    }),
  )
  vm.runInContext(archivos['Codigo.js'] ?? '', contexto)
  return contexto
}

// El Date de siempre, salvo que la hora actual (new Date() y Date.now()) es
// siempre la misma. Las fechas de los dobles siguen siendo Date para el paquete.
function relojDetenidoEn(ahora: Date): DateConstructor {
  return new Proxy(Date, {
    construct: (FechaReal, argumentos) =>
      Reflect.construct(FechaReal, argumentos.length === 0 ? [ahora.getTime()] : argumentos),
    get: (FechaReal, propiedad) =>
      propiedad === 'now' ? () => ahora.getTime() : Reflect.get(FechaReal, propiedad),
  })
}
