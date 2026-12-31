// La convocatoria que rige en la app, la landing y los correos, entre las filas de
// BD_Calendario.
import { diasEntre } from './dias-de-lima.ts'

export type Convocatoria = {
  inicioDeInscripciones: Date
  cierreDeInscripciones: Date
  anulacionDeRecibos: Date
  inicioDelTaller: Date
}

// La más próxima cuyo cierre aún no pasó. Si no hay ninguna, no hay convocatoria vigente.
export function convocatoriaVigente(
  convocatorias: readonly Convocatoria[],
  ahora: Date,
): Convocatoria | undefined {
  return convocatorias
    .filter(({ cierreDeInscripciones }) => !yaPasoElCierre(cierreDeInscripciones, ahora))
    .sort((una, otra) => diasEntre(otra.cierreDeInscripciones, una.cierreDeInscripciones))[0]
}

// El día del cierre cuenta entero, hasta la medianoche de Lima, aunque la celda lleve hora.
export function yaPasoElCierre(cierre: Date, ahora: Date): boolean {
  return diasEntre(cierre, ahora) > 0
}
