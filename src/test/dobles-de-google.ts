// Dobles en memoria de los servicios de Google: solo lo que el sistema usa.
import { createHmac } from 'node:crypto'

import type { Hoja } from '../hojas/hoja.ts'

export function hojaEnMemoria(filas: unknown[][], zonaHoraria = 'America/Lima'): Hoja {
  return {
    getDataRange: () => ({ getValues: () => filas }),
    getParent: () => ({ getSpreadsheetTimeZone: () => zonaHoraria }),
  }
}

// En marzo de 1990 Lima tenía horario de verano: la medianoche era 04:00 UTC.
const QUINCE_DE_MARZO_DE_1990_EN_LIMA = new Date('1990-03-15T04:00:00Z')

// Como aparece la maestría en la columna Programa de BD_Egresados (Joel, 12/12).
export const MSC = 'MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)'

// Datos de contacto ficticios, en el orden de las últimas columnas de FILAS_DE_PRUEBA_BD_EGRESADOS.
export const CONTACTO_EN_LA_HOJA = ['Ficticia', 'Inventada', '900000000', 'egresada@example.com']
// Los mismos datos, como los lee la app.
export const CONTACTO_DE_PRUEBA = {
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  celular: '900000000',
  correoPersonal: 'egresada@example.com',
}

export const FILAS_DE_PRUEBA_BD_EGRESADOS: unknown[][] = [
  [
    'ID',
    'Fecha de nacimiento',
    'Nombres',
    'Programa',
    'Apellido Paterno',
    'Apellido Materno',
    'Teléfono',
    'Correo personal',
  ],
  ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba', MSC, ...CONTACTO_EN_LA_HOJA],
]

// La pestaña "Datos actualizados" de BD_Inscripciones (H4).
export const TITULOS_DE_DATOS_ACTUALIZADOS = [
  'ID',
  'Fecha',
  'Nombres',
  'Apellido Paterno',
  'Apellido Materno',
  'Correo personal',
  'Teléfono',
]

// La pestaña "Ingresos" de BD_Inscripciones (H13).
export const TITULOS_DE_INGRESOS = ['ID', 'Fecha']

// La pestaña "Declaraciones juradas" de BD_Inscripciones (H5).
export const TITULOS_DE_DECLARACIONES_JURADAS = ['ID', 'Fecha de aceptación']

// La pestaña "Documentos subidos" de BD_Inscripciones (H6).
export const TITULOS_DE_DOCUMENTOS_SUBIDOS = ['ID', 'Documento', 'ID del archivo', 'Fecha de subida']

// La pestaña "Preinscripciones" de BD_Inscripciones (H8).
export const TITULOS_DE_PREINSCRIPCIONES = [
  'ID',
  'Fecha de preinscripción',
  'Comprobante',
  'RUC',
  'Razón social',
  'Dirección fiscal',
]

// La pestaña "Recibos" de BD_Inscripciones (H9): una fila por recibo que sube Pagos.
export const TITULOS_DE_RECIBOS = ['ID', 'Número de recibo', 'ID del archivo', 'Fecha de emisión', 'Cuenta']

// La pestaña "Comprobantes de pago" de BD_Inscripciones (H10): una fila por captura del pago
// que sube el egresado.
export const TITULOS_DE_COMPROBANTES_DE_PAGO = ['ID', 'Número de recibo', 'ID del archivo', 'Fecha de subida']

// La pestaña "Validaciones de pago" de BD_Inscripciones (H11): una fila por captura que
// revisa Pagos.
export const TITULOS_DE_VALIDACIONES_DE_PAGO = ['ID', 'ID del archivo', 'Resultado', 'Motivo', 'Fecha', 'Cuenta']

// La pestaña "Recordatorios" de BD_Inscripciones (H12): una fila por recordatorio enviado.
export const TITULOS_DE_RECORDATORIOS = ['ID', 'Recordatorio', 'Fecha']

// La pestaña "Accesos", que llena Joel (H11, 20/12, preguntas 38 y 50): el usuario y la
// contraseña de Canvas de cada egresado.
export const TITULOS_DE_ACCESOS = [
  'ID',
  'Apellido Paterno',
  'Apellido Materno',
  'Nombres',
  'Mes',
  'Año',
  'Usuario',
  'Contraseña',
]

// La pestaña "Abandonos avisados" de BD_Inscripciones (H13): una fila por egresado y paso.
export const TITULOS_DE_ABANDONOS_AVISADOS = ['ID', 'Paso', 'Fecha']

// La pestaña "Asesores de ventas" del archivo de BD_Egresados, que llena Joel (H13, P37).
export const TITULOS_DE_ASESORES = ['Nombre', 'Correo institucional']

// La pestaña "Deudas" de BD_Inscripciones: H2 lee ID y Deuda; H9b agrega una fila por marca.
export const TITULOS_DE_DEUDAS = ['ID', 'Deuda', 'ID de la captura', 'Fecha', 'Cuenta']

// Como appendRow en Sheets: toma cada texto como si se escribiera a mano, aunque la columna
// tenga formato de texto (prueba completa del 24/12: 00000001 quedó como el número 1). Un
// texto que parece número se guarda como número, salvo que empiece con apóstrofo, que
// obliga a guardarlo como texto y no queda en el valor. Solo emula enteros y decimales:
// Sheets también convierte fechas, TRUE/FALSE, 1e5 y fórmulas, que aquí no hacen falta
// porque agregarFilaComoTexto protege todo texto.
function comoLoGuardaAppendRow(valor: unknown): unknown {
  if (typeof valor !== 'string') return valor
  if (valor.startsWith("'")) return valor.slice(1)
  return /^[+-]?\d+(\.\d+)?$/.test(valor) ? Number(valor) : valor
}

// Medianoche en Lima, como entrega Sheets las fechas de una hoja en America/Lima.
function enLima(dia: string): Date {
  return new Date(`${dia}T00:00:00-05:00`)
}

// BD_Calendario con la estructura que aprobó Joel (12/12): una fila por convocatoria.
export const FILAS_DE_PRUEBA_BD_CALENDARIO: unknown[][] = [
  [
    'Convocatoria',
    'Inicio de inscripciones y pagos',
    'Cierre de inscripciones y pagos',
    'Anulación de recibos',
    'Inicio del taller',
  ],
  ['Ficticia de abril', enLima('2027-04-05'), enLima('2027-04-30'), enLima('2027-05-01'), enLima('2027-05-10')],
  ['Piloto', enLima('2026-12-21'), enLima('2027-02-03'), enLima('2027-02-04'), enLima('2027-02-08')],
]

// Anota las respuestas de texto que devuelve doGet (por ejemplo, el JSON de las fechas).
export function contentServiceEnMemoria() {
  const respuestas: { tipo: string; texto: string }[] = []
  const ContentService = {
    MimeType: { JSON: 'JSON' },
    createTextOutput(texto: string) {
      const respuesta = { tipo: 'texto', texto }
      respuestas.push(respuesta)
      const salida = {
        setMimeType(tipo: string) {
          respuesta.tipo = tipo
          return salida
        },
      }
      return salida
    },
  }
  return { respuestas, ContentService }
}

// alUsarlas se llama con cada lectura, escritura o borrado, para vigilar cuándo se usan.
export function propiedadesEnMemoria(
  iniciales: Record<string, string> = {},
  alUsarlas: (uso: string, clave: string) => void = () => {},
) {
  const valores = new Map(Object.entries(iniciales))
  const propiedades = {
    valores,
    // Con el almacén lleno (500 KB en Apps Script), guardar lanza un error.
    lleno: false,
    getProperty(clave: string) {
      alUsarlas('leer una propiedad', clave)
      return valores.get(clave) ?? null
    },
    getProperties() {
      for (const clave of valores.keys()) alUsarlas('leer todas las propiedades', clave)
      return Object.fromEntries(valores)
    },
    setProperty(clave: string, valor: string) {
      alUsarlas('guardar una propiedad', clave)
      if (propiedades.lleno) throw new Error('Se superó el tamaño máximo de las propiedades.')
      valores.set(clave, valor)
      return propiedades
    },
    deleteProperty(clave: string) {
      alUsarlas('borrar una propiedad', clave)
      valores.delete(clave)
      return propiedades
    },
  }
  return propiedades
}

export function candadoEnMemoria() {
  const candado = {
    tomado: false,
    waitLock(_esperaMaximaEnMilisegundos: number) {
      candado.tomado = true
    },
    releaseLock() {
      candado.tomado = false
    },
  }
  return candado
}

// Como la caché del script de Apps Script: guarda textos con un vencimiento en
// segundos, que aquí solo se anota.
export function cacheEnMemoria() {
  const valores = new Map<string, { valor: string; segundos: number }>()
  return {
    valores,
    put(clave: string, valor: string, segundos: number) {
      valores.set(clave, { valor, segundos })
    },
    get(clave: string) {
      return valores.get(clave)?.valor ?? null
    },
    remove(clave: string) {
      valores.delete(clave)
    },
  }
}

// Como Utilities.getUuid: un código distinto en cada llamada (aquí, predecible).
function codigosFicticios(): () => string {
  let siguiente = 1
  return () => `sesion-ficticia-${siguiente++}`
}

export const SECRETO_DE_PRUEBA = 'secreto-ficticio-solo-para-pruebas'

// Apps Script entrega los bytes con signo (de -128 a 127).
function conSigno(byte: number): number {
  return byte > 127 ? byte - 256 : byte
}

// Como Utilities.computeHmacSha256Signature: bytes con signo.
function firmaHmacSha256(valor: string, clave: string): number[] {
  return [...createHmac('sha256', clave).update(valor, 'utf8').digest()].map(conSigno)
}

// Como Utilities.base64Decode: bytes con signo.
function decodificarBase64(texto: string): number[] {
  return [...Buffer.from(texto, 'base64')].map(conSigno)
}

// Como Utilities.base64Encode: recibe bytes con signo.
function codificarBase64(bytes: number[]): string {
  return Buffer.from(bytes.map((byte) => byte & 0xff)).toString('base64')
}

// Como Utilities.newBlob: los bytes de un archivo, con su tipo y su nombre. Apps Script
// trabaja con bytes con signo (Byte[] de Java, de -128 a 127): el doble no acepta otros,
// como los de pdf-lib (de 0 a 255, en un Uint8Array).
function blobEnMemoria(bytes: number[], tipo: string, nombre: string) {
  if (!Array.isArray(bytes) || bytes.some((byte) => !Number.isInteger(byte) || byte < -128 || byte > 127)) {
    throw new Error('Utilities.newBlob espera bytes con signo, de -128 a 127.')
  }
  return { getBytes: () => bytes, getContentType: () => tipo, getName: () => nombre }
}

// El PDF que arma el doble de HtmlService es un PDF de verdad, de una hoja A4 en blanco,
// para que se pueda unir con el documento de identidad (H7b). El HTML de la DJ va en
// base64 en un comentario de las órdenes de dibujo de la hoja, tras esta marca: así las
// pruebas pueden leer lo que lleva (ver htmlDelPdf), también después de unirlo.
const MARCA_DEL_HTML = '% HTML de la DJ: '

function pdfFicticioCon(html: string): string {
  const ordenes = `${MARCA_DEL_HTML}${Buffer.from(html, 'utf8').toString('base64')}\n`
  return [
    '%PDF-1.4',
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >> endobj',
    `4 0 obj << /Length ${ordenes.length} >>`,
    'stream',
    `${ordenes}endstream`,
    'endobj',
    'trailer << /Root 1 0 R /Size 5 >>',
    '%%EOF',
  ].join('\n')
}

// Como HtmlService.createHtmlOutput(html).getAs('application/pdf') (H7).
function htmlServiceQueArmaPdf() {
  return {
    createHtmlOutput: (html: string) => ({
      getAs(tipo: string) {
        if (tipo !== 'application/pdf') throw new Error(`Conversión no prevista a ${tipo}.`)
        const bytes = [...Buffer.from(pdfFicticioCon(html), 'latin1')].map(conSigno)
        return blobEnMemoria(bytes, tipo, 'documento.pdf')
      },
    }),
  }
}

// El HTML de la DJ que lleva un PDF del doble de HtmlService, solo o ya unido.
export function htmlDelPdf(bytes: readonly number[]): string {
  const texto = Buffer.from(bytes.map((byte) => byte & 0xff)).toString('latin1')
  const inicio = texto.indexOf(MARCA_DEL_HTML)
  if (inicio === -1) throw new Error('No es un PDF del doble.')
  const base64 = texto.slice(inicio + MARCA_DEL_HTML.length, texto.indexOf('\n', inicio))
  return Buffer.from(base64, 'base64').toString('utf8')
}

type BlobEnMemoria = ReturnType<typeof blobEnMemoria>

// Un archivo que la app guardó en Drive (H6).
export type ArchivoEnDrive = {
  readonly id: string
  readonly carpeta: string
  readonly nombre: string
  readonly tipo: string
  readonly bytes: number[]
}

// Como DriveApp, con una sola carpeta: la carpeta privada de los documentos (H6).
// carpeta.acceso es quién más puede abrirla (DriveApp.Access): una prueba puede cambiarlo.
export function driveEnMemoria(idDeLaCarpeta: string) {
  const archivos: ArchivoEnDrive[] = []
  const carpeta = { acceso: 'PRIVATE' }
  // Los ID de los archivos que la app mandó a la papelera.
  const enLaPapelera: string[] = []
  // Como un File de Drive: solo lo que la app usa.
  const archivoDeDrive = (id: string) => ({
    getId: () => id,
    getName: () => archivos.find((guardado) => guardado.id === id)?.nombre ?? '',
    // Como un FolderIterator: en el doble, cada archivo está en una sola carpeta.
    getParents() {
      const carpetas = archivos
        .filter((guardado) => guardado.id === id)
        .map((guardado) => ({ getId: () => guardado.carpeta }))
      return { hasNext: () => carpetas.length > 0, next: () => carpetas.shift() }
    },
    getBlob() {
      const archivo = archivos.find((guardado) => guardado.id === id)
      if (!archivo) throw new Error('No se encontró el archivo.')
      return blobEnMemoria(archivo.bytes, archivo.tipo, archivo.nombre)
    },
    setTrashed(enviar: boolean) {
      if (enviar) enLaPapelera.push(id)
    },
  })
  const DriveApp = {
    Access: {
      ANYONE: 'ANYONE',
      ANYONE_WITH_LINK: 'ANYONE_WITH_LINK',
      DOMAIN: 'DOMAIN',
      DOMAIN_WITH_LINK: 'DOMAIN_WITH_LINK',
      PRIVATE: 'PRIVATE',
    },
    getFileById(id: string) {
      if (!archivos.some((archivo) => archivo.id === id)) throw new Error('No se encontró el archivo.')
      return archivoDeDrive(id)
    },
    getFolderById(id: string) {
      if (id !== idDeLaCarpeta) throw new Error('No se encontró la carpeta.')
      return {
        getId: () => id,
        getSharingAccess: () => carpeta.acceso,
        createFile(blob: BlobEnMemoria) {
          const archivo = {
            id: `archivo-ficticio-${archivos.length + 1}`,
            carpeta: id,
            nombre: blob.getName(),
            tipo: blob.getContentType(),
            bytes: blob.getBytes(),
          }
          archivos.push(archivo)
          return archivoDeDrive(archivo.id)
        },
      }
    },
  }
  return { archivos, enLaPapelera, carpeta, DriveApp }
}

// Un correo como lo recibe MailApp.sendEmail(mensaje): solo los campos que la app usa.
export type CorreoEnMemoria = {
  readonly to: string
  readonly subject: string
  readonly htmlBody: string
  readonly body: string
  readonly name: string
  // Las imágenes que van dentro del correo: la clave es la del src="cid:clave" del HTML.
  readonly inlineImages?: Readonly<Record<string, { getBytes(): number[] }>>
  // Los archivos adjuntos (H9: el recibo y la guía de pagos).
  readonly attachments?: readonly { getBytes(): number[]; getName(): string }[]
}

// Los servicios de Google que usa ingresarALaApp, con BD_Egresados en memoria.
// usosSinCandado anota cada uso de los intentos guardados sin el candado del script
// tomado, y lecturasDeLaHojaConCandado, cada lectura de BD_Egresados o de la
// pestaña Deudas con el candado.
// errores y avisos anotan lo que el código registra con console.error y
// console.warn (en Apps Script va al registro de ejecuciones).
export function googleEnMemoria(
  filas: unknown[][] = FILAS_DE_PRUEBA_BD_EGRESADOS,
  filasDeDeudas: unknown[][] = [[...TITULOS_DE_DEUDAS]],
  filasDeCalendario: unknown[][] = FILAS_DE_PRUEBA_BD_CALENDARIO,
  zonaHorariaDelCalendario = 'America/Lima',
  zonaHorariaDeBdInscripciones = 'America/Lima',
) {
  const ID_DE_BD_EGRESADOS = 'id-de-prueba-de-bd-egresados'
  const ID_DE_BD_INSCRIPCIONES = 'id-de-prueba-de-bd-inscripciones'
  const ID_DE_BD_CALENDARIO = 'id-de-prueba-de-bd-calendario'
  // Un ID distinto del de BD_Egresados, para probar que "Accesos" se lee de su propiedad.
  const ID_DE_ACCESOS_A_CANVAS = 'id-de-prueba-de-accesos-a-canvas'
  const ID_DE_LA_CARPETA_DE_DOCUMENTOS = 'id-de-prueba-de-la-carpeta-de-documentos'
  const drive = driveEnMemoria(ID_DE_LA_CARPETA_DE_DOCUMENTOS)
  const candado = candadoEnMemoria()
  const cache = cacheEnMemoria()
  const usosSinCandado: string[] = []
  const lecturasDeLaHojaConCandado: string[] = []
  const errores: string[] = []
  const avisos: string[] = []
  const unirPartes = (partes: unknown[]) => partes.map(String).join(' ')
  const propiedades = propiedadesEnMemoria(
    {
      ID_BD_EGRESADOS: ID_DE_BD_EGRESADOS,
      ID_BD_INSCRIPCIONES: ID_DE_BD_INSCRIPCIONES,
      ID_BD_CALENDARIO: ID_DE_BD_CALENDARIO,
      ID_CARPETA_DOCUMENTOS: ID_DE_LA_CARPETA_DE_DOCUMENTOS,
      SECRETO_INTENTOS: SECRETO_DE_PRUEBA,
      CORREO_PAGOS: 'pagos@example.com',
      // H18: el aviso "Recibo por emitir" lleva el botón al panel.
      URL_DEL_PANEL_DE_PAGOS: 'https://example.com/exec?vista=pagos',
      CUENTAS_DE_PAGOS: 'pagos@example.com,supervision@example.com',
      ID_ACCESOS_A_CANVAS: ID_DE_ACCESOS_A_CANVAS,
    },
    (uso, clave) => {
      if (clave.startsWith('intentos_') && !candado.tomado) usosSinCandado.push(uso)
    },
  )
  const hojaVigilada = (
    nombre: string,
    filasDeLaHoja: unknown[][],
    zonaHoraria = 'America/Lima',
  ): Hoja => {
    const hojaSinVigilar = hojaEnMemoria(filasDeLaHoja, zonaHoraria)
    return {
      ...hojaSinVigilar,
      getDataRange() {
        if (candado.tomado) lecturasDeLaHojaConCandado.push(`leer ${nombre}`)
        return hojaSinVigilar.getDataRange()
      },
    }
  }
  // La zona horaria de BD_Inscripciones, que comparten sus pestañas. Una prueba puede
  // cambiarla a mitad de camino, como quien cambia la configuración del archivo.
  const bdInscripciones = { zonaHoraria: zonaHorariaDeBdInscripciones }
  const pestanaDeBdInscripciones = (nombre: string, filasDeLaHoja: unknown[][]): Hoja => ({
    ...hojaVigilada(nombre, filasDeLaHoja),
    getParent: () => ({ getSpreadsheetTimeZone: () => bdInscripciones.zonaHoraria }),
  })
  // Las pestañas en las que escribe la app: cada fila agregada queda en su arreglo.
  const filasDeDatosActualizados: unknown[][] = [[...TITULOS_DE_DATOS_ACTUALIZADOS]]
  const filasDeIngresos: unknown[][] = [[...TITULOS_DE_INGRESOS]]
  const filasDeDeclaraciones: unknown[][] = [[...TITULOS_DE_DECLARACIONES_JURADAS]]
  const filasDeDocumentosSubidos: unknown[][] = [[...TITULOS_DE_DOCUMENTOS_SUBIDOS]]
  const filasDePreinscripciones: unknown[][] = [[...TITULOS_DE_PREINSCRIPCIONES]]
  const filasDeRecibos: unknown[][] = [[...TITULOS_DE_RECIBOS]]
  const filasDeComprobantesDePago: unknown[][] = [[...TITULOS_DE_COMPROBANTES_DE_PAGO]]
  const filasDeValidacionesDePago: unknown[][] = [[...TITULOS_DE_VALIDACIONES_DE_PAGO]]
  const filasDeRecordatorios: unknown[][] = [[...TITULOS_DE_RECORDATORIOS]]
  const filasDeAbandonosAvisados: unknown[][] = [[...TITULOS_DE_ABANDONOS_AVISADOS]]
  // Las llena Joel a mano: la app solo las lee.
  const filasDeAccesos: unknown[][] = [[...TITULOS_DE_ACCESOS]]
  const filasDeAsesores: unknown[][] = [[...TITULOS_DE_ASESORES]]
  // Como en Apps Script, una fila agregada puede quedar sin aplicar a la hoja hasta un
  // SpreadsheetApp.flush. Al soltar el candado se anota cuántas quedaban sin aplicar.
  const hojaAlDia = { filasSinAplicar: 0 }
  const filasSinAplicarAlSoltarElCandado: number[] = []
  const agregarA = (filasDeLaHoja: unknown[][]) => (fila: unknown[]) => {
    filasDeLaHoja.push(fila.map(comoLoGuardaAppendRow))
    hojaAlDia.filasSinAplicar += 1
  }
  const { releaseLock } = candado
  candado.releaseLock = () => {
    filasSinAplicarAlSoltarElCandado.push(hojaAlDia.filasSinAplicar)
    releaseLock()
  }
  type HojaEnMemoria = Hoja & {
    getName?: () => string
    appendRow?: (fila: unknown[]) => unknown
    getLastRow?: () => number
    deleteRows?: (primera: number, cuantas: number) => unknown
  }
  // Las pestañas en las que la app borra lo que anotó si el correo no sale (H12 y H13).
  // Como en Sheets, las filas se cuentan desde 1.
  const pestanaQueSeCorrige = (nombre: string, filasDeLaHoja: unknown[][]): HojaEnMemoria => ({
    ...pestanaDeBdInscripciones(nombre, filasDeLaHoja),
    getName: () => nombre,
    appendRow: agregarA(filasDeLaHoja),
    getLastRow: () => filasDeLaHoja.length,
    deleteRows: (primera, cuantas) => filasDeLaHoja.splice(primera - 1, cuantas),
  })
  const hojas: Record<string, HojaEnMemoria> = {
    [`${ID_DE_BD_EGRESADOS}/BD_Egresados`]: hojaVigilada('BD_Egresados', filas),
    [`${ID_DE_BD_EGRESADOS}/Asesores de ventas`]: hojaVigilada('Asesores de ventas', filasDeAsesores),
    [`${ID_DE_ACCESOS_A_CANVAS}/Accesos`]: hojaVigilada('Accesos', filasDeAccesos),
    [`${ID_DE_BD_INSCRIPCIONES}/Deudas`]: {
      ...pestanaDeBdInscripciones('Deudas', filasDeDeudas),
      appendRow: agregarA(filasDeDeudas),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Datos actualizados`]: {
      ...pestanaDeBdInscripciones('Datos actualizados', filasDeDatosActualizados),
      appendRow: agregarA(filasDeDatosActualizados),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Ingresos`]: {
      ...pestanaDeBdInscripciones('Ingresos', filasDeIngresos),
      appendRow: agregarA(filasDeIngresos),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Declaraciones juradas`]: {
      ...pestanaDeBdInscripciones('Declaraciones juradas', filasDeDeclaraciones),
      appendRow: agregarA(filasDeDeclaraciones),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Documentos subidos`]: {
      ...pestanaDeBdInscripciones('Documentos subidos', filasDeDocumentosSubidos),
      appendRow: agregarA(filasDeDocumentosSubidos),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Preinscripciones`]: {
      ...pestanaDeBdInscripciones('Preinscripciones', filasDePreinscripciones),
      appendRow: agregarA(filasDePreinscripciones),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Recibos`]: {
      ...pestanaDeBdInscripciones('Recibos', filasDeRecibos),
      appendRow: agregarA(filasDeRecibos),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Comprobantes de pago`]: {
      ...pestanaDeBdInscripciones('Comprobantes de pago', filasDeComprobantesDePago),
      appendRow: agregarA(filasDeComprobantesDePago),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Validaciones de pago`]: {
      ...pestanaDeBdInscripciones('Validaciones de pago', filasDeValidacionesDePago),
      appendRow: agregarA(filasDeValidacionesDePago),
    },
    [`${ID_DE_BD_INSCRIPCIONES}/Recordatorios`]: pestanaQueSeCorrige(
      'Recordatorios',
      filasDeRecordatorios,
    ),
    [`${ID_DE_BD_INSCRIPCIONES}/Abandonos avisados`]: pestanaQueSeCorrige(
      'Abandonos avisados',
      filasDeAbandonosAvisados,
    ),
    [`${ID_DE_BD_CALENDARIO}/BD_Calendario`]: hojaVigilada(
      'BD_Calendario',
      filasDeCalendario,
      zonaHorariaDelCalendario,
    ),
  }
  // Los correos que la app manda con MailApp.sendEmail(mensaje): aquí no sale ninguno.
  const correosEnviados: CorreoEnMemoria[] = []
  // La cuenta de Google con que entra la persona (Session.getActiveUser). Un egresado entra
  // sin cuenta del dominio: Apps Script la entrega vacía.
  const cuentaQueEntra = { correo: '' }
  const globales = {
    console: {
      error: (...partes: unknown[]) => errores.push(unirPartes(partes)),
      warn: (...partes: unknown[]) => avisos.push(unirPartes(partes)),
    },
    CacheService: { getScriptCache: () => cache },
    DriveApp: drive.DriveApp,
    HtmlService: htmlServiceQueArmaPdf(),
    LockService: { getScriptLock: () => candado },
    MailApp: { sendEmail: (correo: CorreoEnMemoria) => correosEnviados.push(correo) },
    PropertiesService: { getScriptProperties: () => propiedades },
    Session: { getActiveUser: () => ({ getEmail: () => cuentaQueEntra.correo }) },
    SpreadsheetApp: {
      openById: (id: string) => ({
        getSheetByName: (nombre: string) => hojas[`${id}/${nombre}`] ?? null,
      }),
      flush: () => {
        hojaAlDia.filasSinAplicar = 0
      },
    },
    Utilities: {
      base64Decode: decodificarBase64,
      base64Encode: codificarBase64,
      computeHmacSha256Signature: firmaHmacSha256,
      getUuid: codigosFicticios(),
      newBlob: blobEnMemoria,
    },
  }
  return {
    propiedades,
    cache,
    archivosEnDrive: drive.archivos,
    archivosEnLaPapelera: drive.enLaPapelera,
    carpetaDeDocumentos: drive.carpeta,
    filasDeDatosActualizados,
    filasDeIngresos,
    filasDeDeclaraciones,
    filasDeDocumentosSubidos,
    filasDePreinscripciones,
    filasDeRecibos,
    filasDeComprobantesDePago,
    filasDeValidacionesDePago,
    filasDeRecordatorios,
    filasDeAbandonosAvisados,
    filasDeAccesos,
    filasDeAsesores,
    filasDeDeudas,
    correosEnviados,
    cuentaQueEntra,
    bdInscripciones,
    candado,
    filasSinAplicarAlSoltarElCandado,
    usosSinCandado,
    lecturasDeLaHojaConCandado,
    errores,
    avisos,
    globales,
  }
}

// google.script.run entrega al navegador una copia en JSON de lo que devuelve el servidor.
export function comoLoRecibeElNavegador(valor: unknown): unknown {
  return JSON.parse(JSON.stringify(valor))
}

// Anota cómo se arma la página que devuelve doGet.
export function htmlServiceEnMemoria() {
  // dentroDeOtrosSitios: sin setXFrameOptionsMode, Apps Script usa DEFAULT, que lo impide.
  const pagina = {
    archivo: '',
    titulo: '',
    metaEtiquetas: {} as Record<string, string>,
    dentroDeOtrosSitios: 'DEFAULT',
  }
  const salida = {
    setXFrameOptionsMode(modo: string) {
      pagina.dentroDeOtrosSitios = modo
      return salida
    },
    setTitle(titulo: string) {
      pagina.titulo = titulo
      return salida
    },
    addMetaTag(nombre: string, contenido: string) {
      pagina.metaEtiquetas[nombre] = contenido
      return salida
    },
  }
  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    createHtmlOutputFromFile(archivo: string) {
      pagina.archivo = archivo
      return salida
    },
  }
  return { pagina, HtmlService }
}
