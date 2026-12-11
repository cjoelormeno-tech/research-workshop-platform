import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'

import {
  comoLoRecibeElNavegador,
  googleEnMemoria,
  htmlServiceEnMemoria,
  SECRETO_DE_PRUEBA,
} from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }
const FECHA_EQUIVOCADA = { documento: '00000000', fechaNacimiento: '16/03/1990' }

test('doGet muestra la página de ingreso', async () => {
  const { pagina, HtmlService } = htmlServiceEnMemoria()
  const contexto = await cargarPaquete({ HtmlService })

  contexto.doGet()

  assert.deepEqual(pagina, {
    archivo: 'ingreso',
    titulo: 'Inscripción | Taller Trabajo de Investigación',
    metaEtiquetas: { viewport: 'width=device-width, initial-scale=1' },
  })
})

test('ingresarALaApp reconoce a un egresado de BD_Egresados', async () => {
  const contexto = await cargarPaquete(googleEnMemoria().globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    reconocido: true,
    mensaje: 'Bienvenido(a), Egresada de Prueba',
  })
})

test('ingresarALaApp cuenta los intentos fallidos en las propiedades del script con una clave HMAC, sin el documento', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(FECHA_EQUIVOCADA)
  contexto.ingresarALaApp(FECHA_EQUIVOCADA)

  const clave =
    'intentos_' + createHmac('sha256', SECRETO_DE_PRUEBA).update('00000000').digest('hex')
  assert.deepEqual(JSON.parse(google.propiedades.getProperty(clave) ?? 'null'), {
    cantidad: 2,
    bloqueadoHasta: null,
  })
  const loGuardado = JSON.stringify([...google.propiedades.valores])
  assert.equal(loGuardado.includes('00000000'), false)
})

test('un ingreso correcto borra los intentos guardados en lugar de guardar una cuenta en cero', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(FECHA_EQUIVOCADA)
  contexto.ingresarALaApp(DATOS_CORRECTOS)

  const clavesDeIntentos = [...google.propiedades.valores.keys()].filter((clave) =>
    clave.startsWith('intentos_'),
  )
  assert.deepEqual(clavesDeIntentos, [])
})

test('ingresarALaApp rechaza datos que no son texto o son demasiado largos, sin contarlos como intento', async () => {
  const datosIlegibles = [
    null,
    'texto suelto',
    { documento: 7, fechaNacimiento: '15/03/1990' },
    { documento: '00000000', fechaNacimiento: { dia: 15 } },
    { documento: '0'.repeat(31), fechaNacimiento: '15/03/1990' },
  ]
  for (const datos of datosIlegibles) {
    const google = googleEnMemoria()
    const contexto = await cargarPaquete(google.globales)

    const resultado = contexto.ingresarALaApp(datos)

    assert.deepEqual(
      comoLoRecibeElNavegador(resultado),
      {
        reconocido: false,
        mensaje:
          'Revisa tus datos: escribe solo tu número de documento y tu fecha de nacimiento.',
      },
      JSON.stringify(datos),
    )
    assert.equal(google.propiedades.valores.size, 2, `no cuenta ${JSON.stringify(datos)}`)
  }
})

test('ingresarALaApp lee y guarda los intentos con el candado del script tomado', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(FECHA_EQUIVOCADA)

  assert.deepEqual(google.usosSinCandado, [])
  assert.equal(google.candado.tomado, false, 'suelta el candado al terminar')
})

test('ingresarALaApp suelta el candado del script aunque el ingreso falle', async () => {
  const google = googleEnMemoria()
  google.propiedades.valores.delete('ID_BD_EGRESADOS')
  const contexto = await cargarPaquete(google.globales)

  assert.throws(() => contexto.ingresarALaApp(FECHA_EQUIVOCADA))

  assert.equal(google.candado.tomado, false)
})

test('ingresarALaApp no atiende el ingreso si falta una propiedad del script obligatoria', async () => {
  for (const propiedad of ['SECRETO_INTENTOS', 'ID_BD_EGRESADOS']) {
    const google = googleEnMemoria()
    google.propiedades.valores.delete(propiedad)
    const contexto = await cargarPaquete(google.globales)

    assert.throws(
      () => contexto.ingresarALaApp(FECHA_EQUIVOCADA),
      { message: `Falta la propiedad del script ${propiedad}.` },
      `sin ${propiedad}`,
    )
  }
})
