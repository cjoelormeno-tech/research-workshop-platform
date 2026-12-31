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
| Marca USMP Virtual | Letra Poppins, rojo `#bc1714` como color de la acción principal, naranja `#ff4222` solo como acento secundario (líneas, foco y contacto) y el logo en cabeceras y PDF. |

## Landing (H3 y H19)

Es la primera página que ve el egresado, casi siempre desde el enlace que le llega por
WhatsApp o por correo. Se hizo en H3 (12/12), antes de la guía de diseño, y Joel (24/12)
pidió que siga los mismos principios. La revisión del 24/12 encontró que ya cumplía casi
todo y agregó dos cosas en H19: el aviso al pulsar "Inscríbete" y el cambio de color del
botón de la portada al pasar el ratón. Sus textos e imágenes son los que aprobó Joel.

| Zona | Decisión | Principio | Por qué |
|------|----------|-----------|---------|
| Portada | Una sola acción, "Inscríbete": el único elemento blanco relleno sobre el rojo. | Ley de Hick y Von Restorff | Quien llega desde un enlace ve de inmediato qué hacer. |
| Portada | El cierre de inscripciones y pagos y el inicio de asesoría van junto al botón, con la nota "Inscripción en línea 24/7, ingresando con tu número de documento". | Ley de proximidad y Nielsen 6 (reconocer antes que recordar) | Las fechas y lo que necesita para entrar están donde decide inscribirse. |
| "Inscríbete" | Al pulsarlo, dice "Abriendo la inscripción…" con una ruedita hasta que abre la app, y al volver atrás vuelve a decir "Inscríbete". Si lo abre en otra pestaña, no cambia (H19). | Nielsen 1 (estado visible) y Nielsen 4 (consistencia) | La app puede tardar unos segundos en abrir: así no parece que no pasó nada y no lo pulsa otra vez. Sigue la idea del aviso de "procesando" de la app, dentro del propio botón. Con "menos movimiento", la ruedita queda quieta. |
| Botones | Píldoras de 52 px de alto o más, a todo el ancho en el celular (hasta 352 px en escritorio). Todos cambian de color al pasar el ratón; el blanco de la portada pasa a gris claro (H19). | Ley de Fitts y Nielsen 4 (consistencia) | Son fáciles de tocar con el pulgar, y todos responden igual al ratón. |
| "Inscríbete en línea" | Repite el botón "Inscríbete" después de los pasos. | Ley de Fitts | No hace falta volver arriba para inscribirse después de leer. |
| "Inscríbete en línea" | Lo que hay que tener a la mano (DNI e imagen de la firma) y los cinco pasos numerados, con el plazo de pago en un recuadro negro. | Ley de Tesler y Nielsen 10 (ayuda breve) | El egresado llega a la app con todo listo y no descubre a la mitad que le falta su firma. |
| Franja negra | Seis datos clave (duración, modalidad, grupos, dedicación, sustentación e inversión) en pares de título y valor. | Ley de proximidad y Nielsen 8 (diseño minimalista) | Lo que decide la inscripción se lee de un vistazo, antes del detalle. |
| Preguntas frecuentes | Se abren y se cierran con "+" y "−", sin programas. | Ley de Jakob y Nielsen 8 | Es la forma conocida de las preguntas frecuentes, y la página no se alarga con respuestas que no busca. |
| Contáctanos y WhatsApp flotante | WhatsApp, el único canal de atención (Joel, 12/12): el botón naranja "Más información" al final y el logo flotante, que abren el chat con un mensaje ya escrito sobre el taller. | Nielsen 10 (ayuda) y Ley de Tesler | La ayuda está siempre a mano y no hay que escribir desde cero. El naranja viene del arte del diseñador y va en la sección de contacto, lejos de "Inscríbete". |
| Fechas | Llegan de BD_Calendario. Si la app no responde, quedan las escritas en la página; entre convocatorias, dice "Pronto anunciaremos las nuevas fechas" y no muestra "Inscríbete". | Estados de carga, error y vacío (guía de diseño) | Nunca se ve una fecha vacía ni un botón hacia una inscripción cerrada. |
| Toda la página | Logo blanco de USMP Virtual arriba y en el pie, letra Poppins servida por el propio sitio, rojo y rojo oscuro, naranja `#ff4222` solo como acento secundario, negro y gris claro. | Marca USMP Virtual | Es la paleta de los recursos del diseñador (12/12), la misma que siguen la app y el panel. |
| Toda la página | Contraste AA: blanco sobre rojo 6,4:1 y naranja sobre negro 6:1. El blanco sobre naranja va solo en letra grande y negrita (3,5:1; AA pide 3:1 en letra grande). Foco visible en naranja, y en blanco sobre el rojo y el negro. | Accesibilidad | Se lee bien y se puede recorrer con el teclado. |
| Toda la página | Pensada primero para el celular (revisada a 360 px el 24/12), con el texto en un ancho de hasta 44rem en escritorio. Las listas sin viñetas se siguen anunciando como listas. | Mobile first y accesibilidad | El enlace circula por WhatsApp y por correo, que se abren sobre todo en el celular. |

## Página de inscripción del sitio (H20)

`/inscripcion` muestra la app dentro del sitio de la landing. Joel (31/12) encontró que, con
varias cuentas de Google abiertas, la app no abría y se veía un error de Google Drive.

| Decisión | Principio | Por qué |
|----------|-----------|---------|
| La app se abre sin las cuentas de Google del navegador. | Ley de Tesler | El problema lo resuelve el sistema: el egresado no tiene que cerrar cuentas ni saber qué es una ventana de incógnito. |
| "Abriendo la inscripción…" con una ruedita hasta que la app avisa que abrió. | Nielsen 1 (estado visible) y Nielsen 4 (consistencia) | Sigue el aviso del botón "Inscríbete" de la landing: no se ve una página en blanco. Con "menos movimiento", la ruedita queda quieta. |
| Si en 10 segundos la app no abrió, un aviso dice qué pasa, sugiere la ventana de incógnito y ofrece el WhatsApp. | Nielsen 9 (errores claros) y Nielsen 10 (ayuda) | La pantalla de error de Google no dice cómo seguir. Diez segundos es lo que una persona espera sin novedades (Nielsen). |
| El aviso va encima de la app, sin taparla, y se quita si la app abre después. | Nielsen 5 (prevención de errores) | Con un internet lento, la app puede abrir tarde y el egresado la usa igual. |
| La misma letra, colores y foco visible de la landing y la app. | Marca USMP Virtual y accesibilidad | No parece otro sitio. Los lectores de pantalla anuncian los dos avisos. |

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

## App del egresado (H17 y H22)

La usa el egresado, casi siempre desde el celular, para ingresar, confirmar sus datos,
aceptar la DJ, subir sus documentos y su comprobante de pago. Joel (24/12) pidió "Terminar"
solo al final, el aviso de "procesando" y el cambio de contacto como enlace pequeño. Tras el
repaso del 31/12 pidió pedir el recibo en otra pantalla y un icono en los avisos de que algo
falta (H22).

| Pantalla | Decisión | Principio | Por qué |
|----------|----------|-----------|---------|
| Todas | Un solo botón principal en rojo por pantalla; los demás, en blanco con borde rojo. | Ley de Hick y Von Restorff | Si todo resalta, nada resalta: el egresado ve de inmediato qué sigue. |
| Todas | Botones de 44 px o más, a todo el ancho en el celular. | Ley de Fitts y mobile first | Son fáciles de tocar con el pulgar. |
| Todas | Aviso de "procesando" (ruedita en una tarjeta blanca) en cada botón, hasta que responde el servidor o falla la conexión. | Nielsen 1 (estado visible) | Evita que pulse dos veces o que crea que no pasó nada. Con "menos movimiento" la ruedita queda quieta. |
| Todas | Logo blanco de USMP Virtual en una franja roja, letra Poppins dentro de la página y la paleta de la landing. | Ley de Jakob y Nielsen 4 (consistencia) | La app se reconoce como parte del mismo sitio que la landing. |
| Ya preinscrito | "¿Cambió tu correo o tu celular? Actualízalo" como enlace pequeño arriba; el formulario aparece solo si lo pulsa. | Ley de Hick y Nielsen 8 (diseño minimalista) | Lo principal es su estado o subir su comprobante. |
| Final | "Terminar" solo cuando no queda nada que hacer en la visita, y luego "¡Gracias!" con "Volver al inicio". | Nielsen 3 (control y libertad) | Cierra la visita con claridad y deja la página lista para otra persona: no queda a la vista nada del egresado. |
| Todas | WhatsApp como enlace pequeño al pie. | Ley de Hick | Sigue a mano, pero no compite con la acción principal. |
| Datos | Quien escribe un correo nuevo ve "Vuelve a escribir tu correo nuevo"; si no coinciden, la app no sigue y lo dice con el icono de alerta. Mayúsculas y espacios de más no cuentan. Quien no cambia su correo no ve ese campo. | Nielsen 5 (prevenir errores) y ley de Tesler | El correo registrado se ve en parte oculto, así que un error de tipeo no se notaría: la DJ, el recibo y los accesos le llegarían a otra persona (Joel, 31/12, pregunta 56). Pegar sigue permitido, por accesibilidad. |
| Documentos | Solo los dos selectores con sus botones "Subir" (secundarios) y "Continuar" (principal). La descarga de la DJ y el recibo pasan a la pantalla siguiente. | Ley de Hick y Nielsen 8 (diseño minimalista) | En el repaso, tres botones en una pantalla confundieron: Joel eligió sus archivos sin subirlos y pidió el recibo. |
| Documentos | "Continuar" sin los dos subidos dice cuál falta ("Antes de pedir tu recibo, sube tu firma.") y no avanza. | Nielsen 5 y 9 (prevenir errores, mensajes claros) | Elegir un archivo no es subirlo: el aviso dice qué hacer para seguir. |
| Pide tu recibo de pago | "Cambiar mi documento o mi firma" como enlace pequeño arriba. | Nielsen 3 (control y libertad) | Antes de pedir el recibo todavía puede reemplazar un archivo, sin que compita con "Documentación lista, emitir recibo". |
| Todas | Los avisos de que algo falta o falló llevan un icono de alerta (triángulo rojo con signo de exclamación) a la izquierda; las confirmaciones, no. | Von Restorff y Nielsen 9 | Se distinguen del resto del texto cuando el proceso no avanza (Joel, 31/12). El icono es decorativo: el texto dice qué falta. |
| Todas | Foco visible en naranja `#ff4222` y contraste AA (blanco sobre rojo, unos 6,4:1). | Accesibilidad | Se puede usar con el teclado y se lee bien. |

## Panel de pagos (H18 y H23)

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
| "Marcar válido" abre "¿Validar el pago de …?" con el aviso de que quedará inscrito y recibirá sus accesos a Canvas: "Sí, validar el pago" (rojo) o "Cancelar". Escape cancela; el foco va a "Cancelar" y vuelve a "Marcar válido" al cerrar (H23). | Nielsen 5 (prevenir errores) | Validar no se puede deshacer: inscribe al egresado y le envía sus accesos. En el repaso del 31/12, Joel lo marcó por accidente. Con el foco en "Cancelar", un Enter apurado no valida. |
| "Con recibo emitido" muestra "Comprobante rechazado el …" con el motivo, o "Aún no la sube". | Nielsen 9 (errores claros) y ley de proximidad | El estado de la captura y su motivo van en la fila del egresado, hasta que suba otra. |
| "Validado el" con la fecha en Inscritos, en lugar de la columna "Aviso". | Nielsen 1 y diseño minimalista | La columna "Aviso" salía vacía al recargar; la fecha siempre dice algo útil. |
| Cada lista vacía dice "No hay egresados en esta lista.". | Estados vacíos (guía de diseño) | Antes quedaba solo la fila de títulos de la tabla. |
| Botones de 44 px de alto y foco visible en naranja (`#ff4222`). | Ley de Fitts y accesibilidad | Botones fáciles de pulsar y de seguir con el teclado. |
| En celular, cada tabla se desplaza de lado dentro de su lista. | Mobile first | La página entra en 360 px de ancho; en escritorio, a 1280 px, caben los seis filtros y las tablas. |
| Texto `#1f1f1f` sobre fondo `#f6f3f2` y blanco, sin los azules de antes. | Marca USMP Virtual y accesibilidad | Los colores del proyecto, los mismos de la app del egresado, con contraste alto. |
| "Sin acceso" dice qué cuenta usar y sugiere la ventana de incógnito; los correos a Pagos lo dicen junto al botón (H20). | Nielsen 9 (errores claros) | Con varias cuentas de Google abiertas, Google puede entregar otra cuenta o no abrir el panel, y ahí no hay cómo evitarlo. |
| Letra Poppins dentro de la página y el logo blanco de USMP Virtual en la franja roja de la cabecera (H18b). | Nielsen 4 (consistencia) y marca USMP Virtual | El panel se reconoce como parte del mismo sistema que la app del egresado y la landing. |
