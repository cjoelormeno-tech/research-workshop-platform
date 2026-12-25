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
| La firma se achica sola a un recuadro de unos 5 × 2 cm, sin deformarla. Una foto de celular girada va solo con un ancho que entra de pie o acostada. | Ley de Tesler | El egresado sube la foto de su firma como le salga (vertical, horizontal, girada o muy grande) y el sistema se encarga de que entre; no tiene que recortarla ni cambiarle el tamaño. |
| Todo cabe en una sola hoja, con margen de sobra. | Nielsen 8 (diseño minimalista) y Nielsen 5 (prevención de errores) | En la prueba del 24/12 la firma quedó sola en la hoja 2. Probado en Chromium: cabe en carta y en A4 incluso con márgenes de una pulgada. Falta verlo con el conversor de Google en la copia de prueba. |
| Letra Poppins de 8,5 puntos, con Arial de respaldo. | Marca USMP Virtual y legibilidad | Poppins es la letra de la marca y tiene letras minúsculas altas, así que se lee bien en tamaño pequeño. Va dentro del PDF; si el conversor de Google no la acepta, sale en Arial sin romper nada. |
| Texto negro sobre fondo blanco. | Accesibilidad | Es el contraste más alto posible (21:1), también al imprimirla. |

## App del egresado (H17)

La usa el egresado, casi siempre desde el celular, para ingresar, confirmar sus datos,
aceptar la DJ, subir sus documentos y su comprobante de pago. Joel (24/12) pidió "Terminar"
solo al final, el aviso de "procesando" y el cambio de contacto como enlace pequeño.

| Pantalla | Decisión | Principio | Por qué |
|----------|----------|-----------|---------|
| Todas | Un solo botón principal en rojo por pantalla; los demás, en blanco con borde rojo. | Ley de Hick y Von Restorff | Si todo resalta, nada resalta: el egresado ve de inmediato qué sigue. |
| Todas | Botones de 44 px o más, a todo el ancho en el celular. | Ley de Fitts y mobile first | Son fáciles de tocar con el pulgar. |
| Todas | Aviso de "procesando" (ruedita en una tarjeta blanca) en cada botón, hasta que responde el servidor o falla la conexión. | Nielsen 1 (estado visible) | Evita que pulse dos veces o que crea que no pasó nada. Con "menos movimiento" la ruedita queda quieta. |
| Todas | Logo blanco de USMP Virtual en una franja roja, letra Poppins dentro de la página y la paleta de la landing. | Ley de Jakob y Nielsen 4 (consistencia) | La app se reconoce como parte del mismo sitio que la landing. |
| Ya preinscrito | "¿Cambió tu correo o tu celular? Actualízalo" como enlace pequeño arriba; el formulario aparece solo si lo pulsa. | Ley de Hick y Nielsen 8 (diseño minimalista) | Lo principal es su estado o subir su comprobante. |
| Final | "Terminar" solo cuando no queda nada que hacer en la visita, y luego "¡Gracias!" con "Volver al inicio". | Nielsen 3 (control y libertad) | Cierra la visita con claridad y deja la página lista para otra persona: no queda a la vista nada del egresado. |
| Todas | WhatsApp como enlace pequeño al pie. | Ley de Hick | Sigue a mano, pero no compite con la acción principal. |
| Todas | Foco visible en rojo claro y contraste AA (blanco sobre rojo, unos 6,4:1). | Accesibilidad | Se puede usar con el teclado y se lee bien. |

## Panel de pagos (H18)

Lo usa el asistente de pagos en escritorio para emitir recibos, marcar deudas y validar
capturas. Joel (24/12) pidió filtros, "Actualizar", el aviso de "procesando", la captura en
grande, el comprobante rechazado a la vista y "Validado el" en Inscritos.

| Decisión | Principio | Por qué |
|----------|-----------|---------|
| Solo "Subir recibo" y "Marcar válido" van rellenos de rojo; las demás acciones, en blanco con borde rojo. | Efecto Von Restorff | Resalta lo que avanza la inscripción. Si todo resalta, nada resalta. |
| El filtro elegido va en oscuro (`#1f1f1f`), no en rojo. | Nielsen 1 (estado visible) y Von Restorff | Se ve qué lista está a la vista sin competir con las acciones principales. |
| Un filtro por lista, con los mismos nombres de las listas y cuántos egresados tiene cada una. | Nielsen 6 (reconocer antes que recordar) y Nielsen 7 (flexibilidad) | Pagos ve de un vistazo cuánto le queda por hacer y va directo a lo suyo. La guía pide filtros en todos los paneles internos. |
| "Actualizar" trae lo nuevo sin perder el filtro elegido. | Nielsen 7 (flexibilidad) y Nielsen 3 (control) | Pagos ve las capturas nuevas o lo que hizo otro asistente sin recargar la página. |
| Los filtros, "Actualizar" y el mensaje de cada acción van en una barra fija arriba, en una sola fila que se desplaza de lado. | Nielsen 1 y diseño minimalista | El resultado de cada acción sigue a la vista aunque el egresado cambie de lista. En varias filas, la barra tapaba hasta el 71 % de la pantalla. |
| El mensaje de cada acción lleva el nombre del egresado: "Egresada …: Listo: …". | Nielsen 1 y Nielsen 2 (lenguaje del usuario) | La fila desaparece de la lista al cambiar de estado; el nombre dice a quién se refiere el mensaje. |
| Cada llamada al servidor muestra la tarjeta de "Procesando…" con la ruedita roja, hasta que responde o falla. | Nielsen 1 (estado visible) | Todo clic muestra que el sistema trabaja. Es la misma tarjeta de la app del egresado (Nielsen 4, consistencia). |
| La ruedita queda quieta si el equipo pide menos movimiento. | Accesibilidad | Respeta `prefers-reduced-motion`. |
| Tras "Ver captura", una miniatura con cursor de lupa; al hacer clic, la captura en grande en una ventana centrada. | Ley de Jakob | Es el patrón conocido de las galerías de fotos. |
| La ventana se cierra con "Cerrar" o con Escape; el foco va a "Cerrar" al abrirla y vuelve a la miniatura al cerrarla. | Nielsen 3 (control y libertad) y accesibilidad | Quien usa el teclado no pierde su lugar en la lista. |
| "Con recibo emitido" muestra "Comprobante rechazado el …" con el motivo, o "Aún no la sube". | Nielsen 9 (errores claros) y ley de proximidad | El estado de la captura y su motivo van en la fila del egresado, hasta que suba otra. |
| "Validado el" con la fecha en Inscritos, en lugar de la columna "Aviso". | Nielsen 1 y diseño minimalista | La columna "Aviso" salía vacía al recargar; la fecha siempre dice algo útil. |
| Cada lista vacía dice "No hay egresados en esta lista.". | Estados vacíos (guía de diseño) | Antes quedaba solo la fila de títulos de la tabla. |
| Botones de 44 px de alto y foco visible en rojo claro (`#ff4222`). | Ley de Fitts y accesibilidad | Botones fáciles de pulsar y de seguir con el teclado. |
| En celular, cada tabla se desplaza de lado dentro de su lista. | Mobile first | La página entra en 360 px de ancho; en escritorio, a 1280 px, caben los seis filtros y las tablas. |
| Texto `#1f1f1f` sobre fondo `#f6f3f2` y blanco, sin los azules de antes. | Marca USMP Virtual y accesibilidad | Los colores del proyecto, los mismos de la app del egresado, con contraste alto. |
| Letra Poppins dentro de la página y el logo blanco de USMP Virtual en la franja roja de la cabecera (H18b). | Nielsen 4 (consistencia) y marca USMP Virtual | El panel se reconoce como parte del mismo sistema que la app del egresado y la landing. |
