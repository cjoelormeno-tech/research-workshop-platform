// Lo que comparten las pruebas del panel de pagos (H9 y H9b): tres preinscritos ficticios,
// la cuenta de Pagos y lo que necesita el correo del recibo.
import { FILAS_DE_PRUEBA_BD_EGRESADOS, googleEnMemoria } from './dobles-de-google.ts'

export const SIN_ACCESO = { autorizado: false, mensaje: 'Sin acceso' }
// Lo que dicen los avisos a Pagos junto al botón al panel (H20).
export const AYUDA_PARA_ABRIR_EL_PANEL =
  'Si el panel no abre o no te da acceso, suele ser porque hay varias cuentas de Google ' +
  'abiertas en el navegador: ábrelo en una ventana de incógnito e inicia sesión solo con la ' +
  'cuenta de Pagos.'
// Un archivo ficticio en PDF, como lo sube el panel: en base64.
export const PDF_DEL_RECIBO = Buffer.from('%PDF-1.4 recibo ficticio').toString('base64')
export const GUIA_FICTICIA = [...Buffer.from('%PDF-1.4 guia de pagos ficticia')]
const [TITULOS_DE_BD_EGRESADOS = [], EGRESADA_DE_PRUEBA = []] = FILAS_DE_PRUEBA_BD_EGRESADOS

// Otro egresado ficticio de la MSC, como la egresada de prueba con otro documento y nombre.
function egresadoFicticio(documento: string, nombres: string): unknown[] {
  return [documento, EGRESADA_DE_PRUEBA[1], nombres, ...EGRESADA_DE_PRUEBA.slice(3)]
}

// Tres egresados ficticios preinscritos: 00000000, 00000001 y 00000002.
export function googleConTresPreinscritos() {
  const google = googleEnMemoria([
    TITULOS_DE_BD_EGRESADOS,
    EGRESADA_DE_PRUEBA,
    egresadoFicticio('00000001', 'Egresado Uno'),
    egresadoFicticio('00000002', 'Egresada Dos'),
  ])
  google.filasDePreinscripciones.push(
    ['00000001', new Date('2026-12-22T14:00:00Z'), 'Boleta', '', '', ''],
    ['00000000', new Date('2026-12-21T15:00:00Z'), 'Boleta', '', '', ''],
    ['00000002', new Date('2026-12-21T16:00:00Z'), 'Boleta', '', '', ''],
  )
  // Sus accesos a Canvas, que Joel sube a la pestaña "Accesos" (H11).
  google.filasDeAccesos.push(
    accesosFicticios('00000000', 'Egresada de Prueba'),
    accesosFicticios('00000001', 'Egresado Uno'),
    accesosFicticios('00000002', 'Egresada Dos'),
  )
  google.cuentaQueEntra.correo = 'pagos@example.com'
  prepararElCorreoDelRecibo(google)
  return google
}

export function accesosFicticios(documento: string, nombres: string, contrasena = `Clave-Ficticia-${documento}`) {
  return [documento, 'Ficticia', 'Inventada', nombres, 'febrero', 2027, `usuario-ficticio-${documento}`, contrasena]
}

// La guía de pagos en el Drive de la cuenta dueña, y la dirección de la app para el botón
// "Subir mi comprobante".
export function prepararElCorreoDelRecibo(google: ReturnType<typeof googleEnMemoria>): void {
  google.archivosEnDrive.push({
    id: 'id-de-prueba-de-la-guia',
    carpeta: 'id-de-prueba-de-otra-carpeta',
    nombre: 'guia-de-pagos-usmp-virtual.pdf',
    tipo: 'application/pdf',
    bytes: GUIA_FICTICIA,
  })
  google.propiedades.setProperty('ID_GUIA_DE_PAGOS', 'id-de-prueba-de-la-guia')
  google.propiedades.setProperty('URL_DE_LA_APP', 'https://example.com/inscripcion')
}

// Lo que responde abrirPanelDePagos a una cuenta de Pagos: las listas dadas, y vacías las
// demás.
export function panelCon<Listas extends Record<string, unknown[]>>(listas: Listas) {
  const vacia: unknown[] = []
  return {
    autorizado: true,
    pendientes: vacia,
    conRecibo: vacia,
    enRevision: vacia,
    conDeuda: vacia,
    inscritos: vacia,
    ...listas,
  }
}

export const PANEL_CON_UNA_CAPTURA_EN_REVISION = panelCon({
  enRevision: [
    {
      documento: '00000005',
      nombre: 'Egresada Cinco Ficticia',
      preinscritoEl: '21 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
      numeroDeRecibo: 'B001-0000005',
      subidoEl: '22 de diciembre de 2026',
      idDelArchivo: 'id-de-la-captura-ficticia',
    },
  ],
})

export const VALIDADO = 'El pago quedó validado: el egresado ya está inscrito.'
