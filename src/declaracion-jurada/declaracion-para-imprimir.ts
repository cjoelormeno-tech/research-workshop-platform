// La DJ completa que el egresado descarga en PDF (H7): el Anexo 3 con sus datos, la
// fecha y su firma.
import { diaMesYAnio } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { NOMBRE_DEL_PROGRAMA_DEL_PILOTO } from '../ingreso/requisitos.ts'
import { DECLARACIONES_DEL_ANEXO_3 } from './anexo-3.ts'
import { nombreCompleto } from './declaracion-jurada.ts'

// La ciudad del Anexo 3, donde está USMP Virtual.
const LUGAR = 'San Isidro'
const ZONA_HORARIA_DE_LIMA = 'America/Lima'

export type DeclaracionParaImprimir = {
  // Con lo que corrigió en "Confirma tus datos" (H4).
  readonly egresado: Egresado
  // Cuando se arma el PDF, que es cuando la firma queda puesta en la DJ.
  readonly fecha: Date
  // La imagen de la firma que subió (H6): su tipo (image/png o image/jpeg) y su
  // contenido en base64.
  readonly firma: { readonly tipo: string; readonly base64: string }
}

// Una página web que Apps Script convierte en PDF. A diferencia de la pantalla, lleva
// el documento, el correo y el celular completos. La firma va dentro del documento.
export function declaracionParaImprimir({
  egresado,
  fecha,
  firma,
}: DeclaracionParaImprimir): string {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Declaración jurada</title>
  </head>
  <body>
    <h1>Declaración jurada de participación del taller de investigación</h1>
    <p>
      Yo, ${nombreCompleto(egresado)}, identificado(a) con documento N.º ${egresado.documento},
      egresado(a) de la ${NOMBRE_DEL_PROGRAMA_DEL_PILOTO}, con correo electrónico
      ${egresado.correoPersonal} y teléfono ${egresado.celular}.
    </p>
    ${DECLARACIONES_DEL_ANEXO_3}
    <p>Atentamente,</p>
    <p>${lugarYFecha(fecha)}</p>
    <div id="firma">
      <img src="data:${firma.tipo};base64,${firma.base64}" alt="" />
      <p>Firma</p>
    </div>
  </body>
</html>`
}

// "San Isidro, 21 de diciembre de 2026": el día en Lima.
export function lugarYFecha(fecha: Date): string {
  return `${LUGAR}, ${diaMesYAnio(fecha, ZONA_HORARIA_DE_LIMA)}`
}
