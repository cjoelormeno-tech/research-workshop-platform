// La DJ completa que el egresado descarga en PDF (H7): el Anexo 3 con sus datos, la
// fecha y su firma.
import { fechaEnPalabras } from '../calendario/fecha-en-palabras.ts'

// La ciudad del Anexo 3, donde está USMP Virtual.
const LUGAR = 'San Isidro'
const ZONA_HORARIA_DE_LIMA = 'America/Lima'

// "San Isidro, 21 de diciembre de 2026": el día en Lima, sin el día de la semana.
export function lugarYFecha(fecha: Date): string {
  const sinDiaDeLaSemana = fechaEnPalabras(fecha, ZONA_HORARIA_DE_LIMA).replace(/^\S+ /, '')
  return `${LUGAR}, ${sinDiaDeLaSemana}`
}
