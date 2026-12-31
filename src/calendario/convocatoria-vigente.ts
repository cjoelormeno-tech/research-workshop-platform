// La convocatoria que rige en la app, la landing y los correos, entre las filas de
// BD_Calendario.

export type Convocatoria = {
  inicioDeInscripciones: Date
  cierreDeInscripciones: Date
  anulacionDeRecibos: Date
  inicioDelTaller: Date
}

// El cierre llega como la medianoche con que empieza ese día, y el día entero cuenta.
// Lima no cambia de hora en el año, así que un día son siempre 24 horas.
const UN_DIA_MS = 24 * 60 * 60 * 1000

// La más próxima cuyo cierre aún no pasó. Si no hay ninguna, no hay convocatoria vigente.
export function convocatoriaVigente(
  convocatorias: readonly Convocatoria[],
  ahora: Date,
): Convocatoria | undefined {
  const finDelCierre = (convocatoria: Convocatoria) =>
    convocatoria.cierreDeInscripciones.getTime() + UN_DIA_MS
  return convocatorias
    .filter((convocatoria) => ahora.getTime() < finDelCierre(convocatoria))
    .sort((una, otra) => finDelCierre(una) - finDelCierre(otra))[0]
}
