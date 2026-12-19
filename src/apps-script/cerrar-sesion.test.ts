// El botón "Terminar" (H8): en una computadora compartida, quien llegue después no puede
// seguir con la sesión del egresado anterior.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador, googleEnMemoria } from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }
const SIN_CAMBIOS = {
  nombres: 'Egresada de Prueba',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  correoPersonal: '',
  celular: '',
}

test('cerrarSesion borra del servidor la sesión y sus marcas (DJ y firma)', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS })
  contexto.aceptarDeclaracion({ sesion, acepto: true })

  const respuesta = contexto.cerrarSesion({ sesion })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { cerrado: true })
  assert.deepEqual(
    [...google.cache.valores.keys()].filter((clave) => clave.endsWith(sesion)),
    [],
  )
  const despues = comoLoRecibeElNavegador(contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS }))
  assert.equal((despues as { sesionVencida?: boolean }).sesionVencida, true)
})
