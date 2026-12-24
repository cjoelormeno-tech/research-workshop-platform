# Principios de diseño aplicados, pantalla por pantalla

Este documento explica, para cada pantalla del sistema de inscripción, qué decisión de
diseño se tomó y qué principio la respalda. Sigue la guía de diseño UX/UI de USMP Virtual
(Joel, 24/12/2026): cada decisión se defiende con un principio con nombre, no con "quedó
bonito". Se actualiza con cada cambio de interfaz.

## Los principios, en una línea

| Principio | Qué dice |
|-----------|----------|
| Ley de Hick | Menos opciones, decisión más rápida: una sola acción principal por pantalla. |
| Efecto Von Restorff | Lo distinto se recuerda: solo el botón principal resalta. |
| Ley de proximidad | Lo que va junto se muestra junto. |
| Ley de Fitts | Lo importante es grande y fácil de alcanzar (botones de 44 px o más; a todo el ancho en el celular). |
| Ley de Tesler | La complejidad la absorbe el sistema, no la persona. |
| Ley de Jakob | Usar formas que la persona ya conoce. |
| Heurísticas de Nielsen | Diez reglas de usabilidad: estado visible, lenguaje del usuario, control, consistencia, prevención de errores, reconocer antes que recordar, flexibilidad, diseño minimalista, errores claros y ayuda breve. |
| Accesibilidad (WCAG AA) | Contraste suficiente (4,5:1 en el texto), foco visible, teclado y etiquetas. |
| Marca USMP Virtual | Letra Poppins, rojo `#bc1714` como único color de acento y el logo en cabeceras y PDF. |

## Declaración jurada en PDF (H16)

El egresado la descarga y queda guardada junto con su documento de identidad. Joel (24/12)
pidió que siga el Anexo 3: su texto y su orden, con el aspecto de los anexos y en una sola
hoja con la firma.

| Decisión | Principio | Por qué |
|----------|-----------|---------|
| El texto y el orden del Anexo 3 no cambian. | Nielsen 4 (consistencia y estándares) | Es el documento que la universidad ya usa: la DJ debe poder compararse línea por línea con el anexo. |
| Logo de USMP Virtual arriba a la derecha, de unos 4 cm, y título centrado en mayúsculas y negrita. | Ley de Jakob y marca | Es el aspecto de los anexos del documento del taller, que el equipo ya reconoce. El logo tiene un ancho fijo para que, aunque el archivo del Drive sea grande, no ocupe la hoja. |
| Los cinco datos del egresado (nombre, documento, maestría, correo y teléfono) van en líneas, juntos y separados del texto del anexo. | Ley de proximidad | Se leen como un bloque: quien revisa encuentra de un vistazo de quién es la DJ. |
| "Atentamente," a la izquierda y el lugar y la fecha a la derecha, en la misma línea. | Ley de Jakob | Es la forma de cierre de una carta formal y la del Anexo 3. |
| La firma se achica sola a un recuadro de unos 5 × 2 cm, sin deformarla. | Ley de Tesler | El egresado sube la foto de su firma como le salga (vertical, horizontal o muy grande) y el sistema se encarga de que entre; no tiene que recortarla ni cambiarle el tamaño. |
| Todo cabe en una sola hoja, con margen de sobra. | Nielsen 8 (diseño minimalista) y Nielsen 5 (prevención de errores) | En la prueba del 24/12 la firma quedó sola en la hoja 2. Ahora cabe incluso si el conversor de Google deja márgenes de una pulgada. |
| Letra Poppins de 8,5 puntos, con Arial de respaldo. | Marca USMP Virtual y legibilidad | Poppins es la letra de la marca y tiene letras minúsculas altas, así que se lee bien en tamaño pequeño. Va dentro del PDF; si el conversor de Google no la acepta, sale en Arial sin romper nada. |
| Texto negro sobre fondo blanco. | Accesibilidad | Es el contraste más alto posible (21:1), también al imprimirla. |

## App del egresado (H17)

Llega con la historia H17: "Terminar" solo al final, aviso de "procesando" en cada botón,
cambio de correo o celular como enlace pequeño y el diseño con la marca.

## Panel de pagos (H18)

Llega con la historia H18: botón al panel en todos los correos a Pagos, comprobante
rechazado visible, "Validado el", filtros por estado, "Actualizar", captura en grande y
aviso de "procesando".
