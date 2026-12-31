import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CONTACTO_DE_PRUEBA, MSC } from '../test/dobles-de-google.ts'
import { estaVencido, ingresar } from './ingresar.ts'
import type { IntentosFallidos, RegistroDeIntentos } from './ingresar.ts'

const EGRESADOS = [
  {
    documento: '00000000',
    fechaNacimiento: '15/03/1990',
    nombres: 'Egresada de Prueba',
    programa: MSC,
    ...CONTACTO_DE_PRUEBA,
  },
]
const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }
const FECHA_EQUIVOCADA = { documento: '00000000', fechaNacimiento: '16/03/1990' }
const MENSAJE_BLOQUEO =
  'Por tu seguridad, bloqueamos el ingreso con este documento durante 15 minutos. ' +
  'Vuelve a intentarlo más tarde o escríbenos por WhatsApp.'
const MENSAJE_BLOQUEO_LARGO =
  'Por tu seguridad, bloqueamos el ingreso con este documento durante 6 horas. ' +
  'Vuelve a intentarlo más tarde o escríbenos por WhatsApp.'

function registroEnMemoria(): RegistroDeIntentos {
  const porDocumento = new Map<string, IntentosFallidos>()
  return {
    leer: (documento) => porDocumento.get(documento),
    guardar: (documento, intentos) => {
      porDocumento.set(documento, intentos)
    },
  }
}

type Dependencias = Parameters<typeof ingresar>[1]

// La convocatoria del piloto, como la entrega BD_Calendario.
const PILOTO = {
  inicioDeInscripciones: new Date('2026-12-21T00:00:00-05:00'),
  cierreDeInscripciones: new Date('2027-02-03T00:00:00-05:00'),
  anulacionDeRecibos: new Date('2027-02-04T00:00:00-05:00'),
  inicioDelTaller: new Date('2027-02-08T00:00:00-05:00'),
}

function dependenciasALas(ahora: Date): Dependencias {
  return {
    egresados: EGRESADOS,
    intentos: registroEnMemoria(),
    calendario: { convocatorias: [PILOTO], zonaHoraria: 'America/Lima' },
    ahora,
    conDeuda: new Set(),
  }
}

function minutosDespues(dependencias: Dependencias, minutos: number): Dependencias {
  return { ...dependencias, ahora: new Date(dependencias.ahora.getTime() + minutos * 60_000) }
}

function fallarConLaFecha(veces: number, dependencias: Dependencias): void {
  for (let fallo = 1; fallo <= veces; fallo++) ingresar(FECHA_EQUIVOCADA, dependencias)
}

test('cuenta el intento antes de mirar la fecha: si no puede guardarlo, no responde', () => {
  // Como un almacén lleno: borrar funciona, pero guardar un fallo no.
  const sinEspacioParaFallos: RegistroDeIntentos = {
    leer: () => undefined,
    guardar: (_documento, intentos) => {
      if (intentos.cantidad > 0) throw new Error('almacén lleno')
    },
  }
  const dependencias = {
    ...dependenciasALas(new Date('2026-12-21T15:00:00Z')),
    intentos: sinEspacioParaFallos,
  }

  assert.throws(() => ingresar(DATOS_CORRECTOS, dependencias), { message: 'almacén lleno' })
})

test('bloquea el documento 15 minutos después de 5 intentos fallidos seguidos', () => {
  const alFallar = dependenciasALas(new Date('2026-12-21T15:00:00Z'))
  fallarConLaFecha(5, alFallar)

  const alMinuto14 = ingresar(DATOS_CORRECTOS, minutosDespues(alFallar, 14))
  const alMinuto15 = ingresar(DATOS_CORRECTOS, minutosDespues(alFallar, 15))

  assert.deepEqual(alMinuto14, { reconocido: false, mensaje: MENSAJE_BLOQUEO })
  assert.equal(alMinuto15.reconocido, true)
})

test('cuenta como un solo documento los intentos escritos con espacios, puntos, guiones o minúsculas', () => {
  const dependencias = {
    ...dependenciasALas(new Date('2026-12-21T15:00:00Z')),
    egresados: [{ ...EGRESADOS[0]!, documento: 'XX000000' }],
  }
  for (const variante of ['XX000000', ' XX000000', 'XX.000.000', 'XX-000-000', 'xx000000']) {
    ingresar({ documento: variante, fechaNacimiento: '16/03/1990' }, dependencias)
  }

  const resultado = ingresar({ documento: 'XX000000', fechaNacimiento: '15/03/1990' }, dependencias)

  assert.deepEqual(resultado, { reconocido: false, mensaje: MENSAJE_BLOQUEO })
})

test('los errores de formato no cuentan como intentos fallidos', () => {
  const dependencias = dependenciasALas(new Date('2026-12-21T15:00:00Z'))
  for (let error = 1; error <= 5; error++) {
    ingresar({ documento: '00000000', fechaNacimiento: '15-03-1990' }, dependencias)
  }

  const resultado = ingresar(DATOS_CORRECTOS, dependencias)

  assert.equal(resultado.reconocido, true)
})

test('un ingreso correcto reinicia la cuenta de intentos fallidos', () => {
  const dependencias = dependenciasALas(new Date('2026-12-21T15:00:00Z'))
  fallarConLaFecha(4, dependencias)
  ingresar(DATOS_CORRECTOS, dependencias)
  fallarConLaFecha(4, dependencias)

  const resultado = ingresar(DATOS_CORRECTOS, dependencias)

  assert.equal(resultado.reconocido, true)
})

test('pasado el bloqueo, el documento vuelve a tener 5 intentos', () => {
  const durante = dependenciasALas(new Date('2026-12-21T15:00:00Z'))
  const despues = minutosDespues(durante, 15)
  fallarConLaFecha(5, durante)
  fallarConLaFecha(4, despues)

  const resultado = ingresar(DATOS_CORRECTOS, despues)

  assert.equal(resultado.reconocido, true)
})

test('olvida la cuenta de intentos 24 horas después del último fallo', () => {
  const primerDia = dependenciasALas(new Date('2026-12-21T15:00:00Z'))
  const unDiaDespues = minutosDespues(primerDia, 24 * 60)
  fallarConLaFecha(4, primerDia)
  fallarConLaFecha(1, unDiaDespues)

  const resultado = ingresar(DATOS_CORRECTOS, unDiaDespues)

  assert.equal(resultado.reconocido, true)
})

test('un registro sin hora del último fallo se trata como vencido si no hay un bloqueo vigente', () => {
  const ahora = new Date('2026-12-21T15:00:00Z')
  const enDiezMinutos = ahora.getTime() + 10 * 60_000
  // Formato anterior: sin ultimoFallo.
  const sinBloqueo = { cantidad: 4, bloqueadoHasta: null } as unknown as IntentosFallidos
  const bloqueado = { cantidad: 5, bloqueadoHasta: enDiezMinutos } as unknown as IntentosFallidos

  assert.equal(estaVencido(sinBloqueo, ahora), true)
  assert.equal(estaVencido(bloqueado, ahora), false)
})

test('tras 10 fallos seguidos sin un ingreso correcto, bloquea el documento 6 horas', () => {
  const primeraRonda = dependenciasALas(new Date('2026-12-21T15:00:00Z'))
  const segundaRonda = minutosDespues(primeraRonda, 15)
  fallarConLaFecha(5, primeraRonda)
  fallarConLaFecha(5, segundaRonda)

  const unMinutoAntes = ingresar(DATOS_CORRECTOS, minutosDespues(segundaRonda, 6 * 60 - 1))
  const alCumplirSeisHoras = ingresar(DATOS_CORRECTOS, minutosDespues(segundaRonda, 6 * 60))

  assert.deepEqual(unMinutoAntes, { reconocido: false, mensaje: MENSAJE_BLOQUEO_LARGO })
  assert.equal(alCumplirSeisHoras.reconocido, true)
})

// H2: quién puede inscribirse.

const INSCRIPCIONES_CERRADAS = {
  reconocido: false,
  mensaje:
    'Las inscripciones están cerradas. El periodo de inscripción va del lunes 21 de diciembre ' +
    'de 2026 al miércoles 3 de febrero de 2027, hora de Lima.',
}
// Como la landing entre convocatorias (Joel, 19/12, P42).
const SIN_CONVOCATORIA = {
  reconocido: false,
  mensaje: 'Las inscripciones están cerradas. Pronto anunciaremos las nuevas fechas.',
}

test('antes del 21/12/2026 a las 00:00 de Lima muestra "inscripciones cerradas" a cualquiera, sin revisar sus datos ni contar intentos', () => {
  const dependencias = dependenciasALas(new Date('2026-12-20T23:59:59-05:00'))

  const conDatosCorrectos = ingresar(DATOS_CORRECTOS, dependencias)
  const conFechaEquivocada = ingresar(FECHA_EQUIVOCADA, dependencias)

  assert.deepEqual(conDatosCorrectos, INSCRIPCIONES_CERRADAS)
  assert.deepEqual(conFechaEquivocada, INSCRIPCIONES_CERRADAS)
  assert.equal(dependencias.intentos.leer('00000000'), undefined, 'no cuenta intentos')
})

test('abre el 21/12/2026 a las 00:00, acepta el 03/02/2027 a las 23:59 y cierra el 04/02/2027 a las 00:00, hora de Lima', () => {
  const ingresarALas = (fechaYHora: string) =>
    ingresar(DATOS_CORRECTOS, dependenciasALas(new Date(fechaYHora)))

  const alAbrir = ingresarALas('2026-12-21T00:00:00-05:00')
  const elUltimoMinuto = ingresarALas('2027-02-03T23:59:59-05:00')
  const alCerrar = ingresarALas('2027-02-04T00:00:00-05:00')

  assert.equal(alAbrir.reconocido, true)
  assert.equal(elUltimoMinuto.reconocido, true)
  assert.deepEqual(alCerrar, SIN_CONVOCATORIA)
})

const EN_EL_PERIODO_DE_INSCRIPCION = new Date('2026-12-21T15:00:00Z')

function dependenciasCon(egresados: Dependencias['egresados']): Dependencias {
  return { ...dependenciasALas(EN_EL_PERIODO_DE_INSCRIPCION), egresados }
}

test('no deja continuar a un egresado de otra maestría y le explica que el piloto es solo para la MSC', () => {
  const deOtraMaestria = { ...EGRESADOS[0]!, programa: 'Maestría de Prueba' }

  const resultado = ingresar(DATOS_CORRECTOS, dependenciasCon([deOtraMaestria]))

  assert.deepEqual(resultado, {
    reconocido: true,
    puedeInscribirse: false,
    mensaje:
      'Hola, Egresada de Prueba. Por ahora, la inscripción al Taller Trabajo de Investigación ' +
      'es solo para egresados de la Maestría en Solución de Conflictos. ' +
      'Si tienes dudas, escríbenos por WhatsApp.',
  })
})

test('deja continuar a un egresado de la MSC sin deuda', () => {
  const resultado = ingresar(DATOS_CORRECTOS, dependenciasCon(EGRESADOS))

  assert.deepEqual(resultado, {
    reconocido: true,
    puedeInscribirse: true,
    mensaje: 'Bienvenido(a), Egresada de Prueba',
    datos: {
      nombres: 'Egresada de Prueba',
      apellidoPaterno: 'Ficticia',
      apellidoMaterno: 'Inventada',
      correoPersonal: 'e*****@example.com',
      celular: '******000',
    },
  })
})

test('entrega a quien puede inscribirse sus datos para confirmar, con el correo y el celular ocultos', () => {
  const resultado = ingresar(DATOS_CORRECTOS, dependenciasCon(EGRESADOS))

  assert.equal(resultado.reconocido && resultado.puedeInscribirse, true)
  assert.deepEqual(resultado.reconocido && resultado.puedeInscribirse && resultado.datos, {
    nombres: 'Egresada de Prueba',
    apellidoPaterno: 'Ficticia',
    apellidoMaterno: 'Inventada',
    correoPersonal: 'e*****@example.com',
    celular: '******000',
  })
})

test('deja continuar a quien figura en BD_Egresados en otra maestría y también en la MSC', () => {
  const enOtraMaestria = { ...EGRESADOS[0]!, programa: 'Maestría de Prueba' }
  const enLaMsc = EGRESADOS[0]!

  const resultado = ingresar(DATOS_CORRECTOS, dependenciasCon([enOtraMaestria, enLaMsc]))

  assert.equal(resultado.reconocido && resultado.puedeInscribirse, true)
})

test('no deja continuar a un egresado marcado con deuda y le muestra el correo pagos@usmpvirtual.edu.pe', () => {
  const dependencias = { ...dependenciasCon(EGRESADOS), conDeuda: new Set(['00000000']) }

  const resultado = ingresar(DATOS_CORRECTOS, dependencias)

  assert.deepEqual(resultado, {
    reconocido: true,
    puedeInscribirse: false,
    mensaje:
      'Hola, Egresada de Prueba. Tienes una deuda pendiente con la USMP, así que por ahora no ' +
      'puedes inscribirte. Escribe a pagos@usmpvirtual.edu.pe para conocer el concepto, la mora ' +
      'y otros detalles.',
  })
})