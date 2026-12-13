# IA generativa en el sistema de inscripción

Cómo y con qué límites usa IA generativa el sistema. El cliente aprobó la propuesta de
funciones con IA el 12/12/2026; este documento fija las reglas que todas cumplen. Las
historias y sus pruebas están en `plan.md`, en "Funciones con IA generativa".

## Reglas

1. **La IA sugiere; una persona decide.** La IA no aprueba requisitos, no marca deudas, no
   emite recibos, no valida pagos ni anula preinscripciones. El recibo lo sigue emitiendo a
   mano el asistente de pagos.
2. **Solo los datos necesarios.** A la IA le llega lo mínimo para su tarea: preguntas sin
   documento, correo ni celular, o cifras sumadas. Nunca filas de BD_Egresados.
3. **Se avisa cuando responde una IA.** El egresado sabe que conversa con un asistente
   automático y siempre tiene a un paso el WhatsApp de Ventas, atendido por personas.
4. **Nada real en el repositorio.** Pruebas y evaluaciones usan datos ficticios. La clave
   de la API va en las propiedades del script, nunca en el código.
5. **Cada función se mide.** Antes de construirla se fija un indicador para mostrar un
   antes y un después.
6. **Más datos, primero nuevas reglas.** Una función que envíe datos personales a la IA
   (comprobantes, fotos, celulares) cambia primero este documento, con el visto bueno de
   protección de datos de la USMP.

## Qué recibe la IA en cada función

| Historia | Función | Qué recibe la IA | Quién decide |
| --- | --- | --- | --- |
| IA1 | Asistente del taller, enlazado desde la landing | La pregunta sin número de documento, correo ni celular; el documento del taller, las preguntas frecuentes aprobadas y las fechas de la convocatoria | El egresado; lo que el asistente no sabe pasa a Ventas por WhatsApp |
| IA2 | Informe semanal narrado | Cifras sumadas de la convocatoria | El sistema calcula las cifras; si el párrafo no coincide con ellas, sale solo la tabla |
| IA3 | Mensajes de rescate por paso | Nada en vivo: los textos se redactan una vez con ayuda de IA | El cliente aprueba los textos y el asesor decide si los envía |

## Qué herramientas se usan

- **Diciembre de 2026, sin programar:** la app Gemini y Gemini Notebook que trae Google
  Workspace for Education, sin costo, para que Ventas y Marketing redacten borradores. Esos
  datos no se usan para entrenar modelos.
- **Desde enero de 2027:** la API de Claude (Anthropic), llamada desde Apps Script. No se
  usa Google Cloud. Modelo por defecto: `claude-opus-5-5`; cambiar a otro lo decide el
  cliente después de comparar con las evaluaciones. Por defecto, Anthropic no usa los datos
  de la API para entrenar y los borra de sus servidores en 30 días.
- **Nunca** cuentas personales ni planes gratuitos de consumo con datos de egresados.

## Dónde no se usa IA

Deudas, emisión de recibos, validación de pagos, anulaciones y el reporte de inscritos para
Registros Académicos. Esas decisiones las toman personas o reglas fijas probadas.

## Marco legal

- Ley N.° 29733 de Protección de Datos Personales y su reglamento (D.S. N.° 016-2024-JUS).
- Reglamento de la Ley N.° 31814, que promueve el uso de la IA (D.S. N.° 115-2025-PCM):
  pide supervisión humana y avisar a las personas cuando interactúan con un sistema de IA.

## Cómo se prueba

- Las reglas (limpiar la pregunta, armar las instrucciones, revisar la respuesta) son
  funciones puras en `src/ia/`, probadas con `node --test` como el resto del sistema. El
  modelo se reemplaza por un doble en memoria.
- Las evaluaciones, con preguntas de prueba y lo que se espera de cada respuesta, van aparte
  de `npm test` porque llaman al servicio real y cuestan. Se corren antes de cambiar las
  instrucciones o el modelo.
