# Estilo de código

Adaptado de `rules/common/coding-style.md` de ECC (MIT) y del CLAUDE.md de Kent Beck (MIT).

## Diseño simple (las cuatro reglas de Kent Beck, en orden)

1. Pasa todas las pruebas.
2. Expresa la intención.
3. No tiene duplicación.
4. Tiene el menor número de elementos posible.

De ahí salen KISS y YAGNI: no construyas abstracciones ni funcionalidad antes de que una
prueba las pida. Elimina la duplicación cuando es real, no especulativa.

## Nombres

- Usa el vocabulario del cliente para el dominio: `egresado`, `inscripcion`, `taller`,
  `pago`, `asistenteDePagos`. Así el código se puede conversar con Joel.
- Variables y funciones en `camelCase`; tipos y componentes en `PascalCase`; constantes en
  `MAYUSCULAS_CON_GUIONES`.
- Booleanos con prefijo que se lea como pregunta: `estaValidado`, `tieneCupo`.

## Forma

- Funciones pequeñas con una sola responsabilidad (orientativo: menos de 50 líneas).
- Archivos enfocados (orientativo: 200 a 400 líneas; más de 800 es señal de dividir).
- Organiza por funcionalidad del dominio, no por tipo de archivo.
- Retornos tempranos en lugar de anidamiento profundo.
- Constantes con nombre para umbrales y límites (cupos, plazos).
- Minimiza el estado y los efectos secundarios: prefiere devolver valores nuevos a mutar.
- Dependencias explícitas: pásalas como parámetros en lugar de importarlas a escondidas.

## Errores y entradas

- Valida toda entrada externa en el borde del sistema (formularios, archivos, APIs).
- Falla rápido con mensajes claros; en la interfaz, mensajes amables y en español.
- Nunca silencies un error. Registra el contexto técnico en el servidor, sin datos personales.
- No dejes `console.log` de depuración en el código que se integra.
