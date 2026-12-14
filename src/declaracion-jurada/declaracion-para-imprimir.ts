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
// Unos 6 cm en la hoja. Va como atributo y no como estilo: el conversor de Apps Script
// entiende pocos estilos. Sin alto, la firma conserva su proporción.
const ANCHO_DE_LA_FIRMA_EN_PIXELES = 240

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
      Yo, ${comoTexto(nombreCompleto(egresado))}, identificado(a) con documento N.º
      ${comoTexto(egresado.documento)}, egresado(a) de la ${NOMBRE_DEL_PROGRAMA_DEL_PILOTO}, con
      correo electrónico ${comoTexto(egresado.correoPersonal)} y teléfono
      ${comoTexto(egresado.celular)}.
    </p>
    ${DECLARACIONES_DEL_ANEXO_3}
    <p>Atentamente,</p>
    <p>${lugarYFecha(fecha)}</p>
    <div id="firma">
      <img
        src="data:${comoTexto(firma.tipo)};base64,${comoTexto(firma.base64)}"
        width="${ANCHO_DE_LA_FIRMA_EN_PIXELES}"
        alt=""
      />
      <p>Firma</p>
    </div>
  </body>
</html>`
}

const CARACTERES_DE_HTML: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// Lo que viene de las hojas o de Drive se escribe como texto: un nombre con "<" o
// comillas no puede agregar nada al documento.
function comoTexto(valor: string): string {
  return valor.replace(/[&<>"']/g, (caracter) => CARACTERES_DE_HTML[caracter] ?? caracter)
}

// "San Isidro, 21 de diciembre de 2026": el día en Lima.
export function lugarYFecha(fecha: Date): string {
  return `${LUGAR}, ${diaMesYAnio(fecha, ZONA_HORARIA_DE_LIMA)}`
}
