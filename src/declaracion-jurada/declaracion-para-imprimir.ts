// La DJ completa que el egresado descarga en PDF (H7): el Anexo 3 con sus datos, la
// fecha y su firma.
import { diaMesYAnio } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { NOMBRE_DEL_PROGRAMA_DEL_PILOTO } from '../ingreso/requisitos.ts'
import { nombreCompleto } from './declaracion-jurada.ts'

// La ciudad del Anexo 3, donde está USMP Virtual.
const LUGAR = 'San Isidro'
const ZONA_HORARIA_DE_LIMA = 'America/Lima'

export type DeclaracionParaImprimir = {
  // Con lo que corrigió en "Confirma tus datos" (H4).
  readonly egresado: Egresado
}

// Una página web que Apps Script convierte en PDF. A diferencia de la pantalla, lleva
// el documento, el correo y el celular completos.
export function declaracionParaImprimir({ egresado }: DeclaracionParaImprimir): string {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Declaración jurada</title>
  </head>
  <body>
    <p>
      Yo, ${nombreCompleto(egresado)}, identificado(a) con documento N.º ${egresado.documento},
      egresado(a) de la ${NOMBRE_DEL_PROGRAMA_DEL_PILOTO}, con correo electrónico
      ${egresado.correoPersonal} y teléfono ${egresado.celular}.
    </p>
  </body>
</html>`
}

// "San Isidro, 21 de diciembre de 2026": el día en Lima.
export function lugarYFecha(fecha: Date): string {
  return `${LUGAR}, ${diaMesYAnio(fecha, ZONA_HORARIA_DE_LIMA)}`
}
