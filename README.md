# research-workshop-platform

Sistema de inscripción de egresados al **Taller Trabajo de Investigación** de USMP Virtual.

El objetivo es agilizar la inscripción, que hoy depende de correos y trámites
administrativos. El recibo de pago lo emite manualmente un asistente de pagos; el sistema
registra lo que el asistente confirma.

## Cómo se trabaja

El código se desarrolla con Claude siguiendo augmented coding y Extreme Programming de
Kent Beck: desarrollo guiado por pruebas, commits pequeños y diseño simple.

- `plan.md`: la historia actual y su lista de pruebas. Decir "go" implementa la siguiente.
- `CLAUDE.md` y `.claude/`: las instrucciones, reglas, agentes y skills que guían a Claude.
- `probity.config.ts`: el hook que bloquea código sin prueba previa y otras trampas.
- `docs/harness.md`: qué hay en el harness, de dónde salió y cómo comprobarlo.

## Requisitos para desarrollar

- Node.js 22.22.2 o superior (lo pide jsdom, que simula el navegador en las pruebas).
- `npm ci` instala las herramientas; `npm test` ejecuta las pruebas.
- `npm run empaquetar` deja en `dist/` lo que se sube a Apps Script con clasp.

## Propiedades del script (Apps Script)

La app lee su configuración de las propiedades del script (Configuración del proyecto en
Apps Script). Sus valores nunca se escriben en este repositorio:

- `ID_BD_EGRESADOS`: el ID del Google Sheet que tiene la pestaña BD_Egresados.
- `SECRETO_INTENTOS`: un valor al azar de 32 bytes o más (por ejemplo, 64 caracteres
  hexadecimales). Firma los documentos que fallan al entrar. Cambiarlo reinicia la cuenta
  de intentos; las entradas viejas que empiezan con `intentos_` se pueden borrar.

Quien edite el proyecto puede ver estas propiedades: la lista de editores debe ser mínima.

## Datos personales

Este repositorio es público. Nunca se suben datos reales de egresados: las pruebas y los
ejemplos usan datos ficticios.
