import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { DECLARACIONES_DEL_ANEXO_3 } from '../declaracion-jurada/anexo-3.ts'
import { cargarPaquete } from '../test/paquete.ts'
import { empaquetar, escribirPaquete } from './empaquetar.ts'

test('el paquete para Apps Script solo deja a la vista doGet, los pasos del egresado (de ingresarALaApp a cerrarSesion), los del panel de pagos y lo que llaman los activadores diarios (enviarRecordatorios y enviarResumenDeAbandonos)', async () => {
  const contexto = await cargarPaquete()

  const funcionesVisibles = Object.keys(contexto).filter(
    (nombre) => typeof contexto[nombre] === 'function',
  )

  assert.deepEqual(funcionesVisibles.sort(), [
    'abrirPanelDePagos',
    'aceptarDeclaracion',
    'cerrarSesion',
    'confirmarDatos',
    'confirmarPreinscripcion',
    'descargarDeclaracion',
    'doGet',
    'enviarRecordatorios',
    'enviarResumenDeAbandonos',
    'ingresarALaApp',
    'marcarComprobanteNoValido',
    'marcarComprobanteValido',
    'marcarDeuda',
    'marcarSinDeuda',
    'subirComprobanteDePago',
    'subirDocumento',
    'subirRecibo',
    'verComprobanteDePago',
  ])
})

test('el paquete incluye la página de ingreso, con el texto del Anexo 3 en la DJ, y un manifiesto de app web en hora de Lima', async () => {
  const archivos = await empaquetar()

  const pagina = readFileSync(new URL('../apps-script/ingreso.html', import.meta.url), 'utf8')
  const paquete = archivos['ingreso.html'] ?? ''
  // Las tres marcas se reemplazan: el Anexo 3 (H7), y la letra Poppins y el logo (H17, que
  // revisa ingreso-diseno.test.ts). Lo demás queda como en ingreso.html: deshaciendo lo
  // incrustado vuelve a ser la misma página.
  const rutaDelLogo = new URL('../landing/imagenes/logo-usmp-virtual-blanco.png', import.meta.url)
  const logo = (await readFile(rutaDelLogo)).toString('base64')
  assert.equal(paquete.match(/@font-face \{/g)?.length, 2)
  const sinLoIncrustado = paquete
    .replace(DECLARACIONES_DEL_ANEXO_3, () => '<!-- ANEXO_3 -->')
    .replace(/@font-face \{[^}]*\}\s*@font-face \{[^}]*\}/, () => '/* POPPINS */')
    .replace(logo, () => 'LOGO_USMP_VIRTUAL')
  assert.equal(sinLoIncrustado, pagina)
  assert.ok(!paquete.includes('<!-- ANEXO_3 -->') && !paquete.includes('/* POPPINS */'))
  assert.ok(!paquete.includes('LOGO_USMP_VIRTUAL'))
  assert.deepEqual(JSON.parse(archivos['appsscript.json'] ?? 'null'), {
    timeZone: 'America/Lima',
    runtimeVersion: 'V8',
    exceptionLogging: 'STACKDRIVER',
    webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' },
  })
})

test('escribirPaquete deja en la carpeta exactamente los archivos del paquete', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'paquete-'))
  await writeFile(join(carpeta, 'archivo-de-un-paquete-anterior.js'), '')

  await escribirPaquete(carpeta)

  const archivos = await empaquetar()
  assert.deepEqual((await readdir(carpeta)).sort(), Object.keys(archivos).sort())
  for (const [nombre, contenido] of Object.entries(archivos)) {
    assert.equal(await readFile(join(carpeta, nombre), 'utf8'), contenido, nombre)
  }
  await rm(carpeta, { recursive: true })
})
