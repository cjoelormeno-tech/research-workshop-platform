# plan.md: Sistema de inscripción del Taller Trabajo de Investigación

Plan del lanzamiento piloto con la Maestría en Solución de Conflictos (MSC). Lo arma el
equipo técnico (Claude) con lo que Joel, el cliente, decidió en el levantamiento. Joel puede
cambiar el orden, las reglas o los textos: el plan es suyo.

Cómo se usa: cada vez que Joel dice "go", se implementa la primera prueba sin marcar de la
historia actual (rojo, verde, refactor, commit). Al terminar una historia se muestra
funcionando y se pasa a la siguiente.

## Fechas y reglas del piloto

- Inscripciones: lunes 21/12/2026 al miércoles 03/02/2027, hora de Lima.
- La mañana del jueves 04/02/2027 se anulan las preinscripciones sin pago.
- Inicio del taller: lunes 08/02/2027. Precio: S/ 4,600.
- Requisitos: ser egresado de la MSC, no tener deudas con la USMP, subir el DNI y aceptar la
  declaración jurada (DJ, Anexo 3 del documento del taller).
- Se entra con el número de documento (DNI, carné de extranjería o pasaporte) y, como
  pregunta de seguridad, la fecha de nacimiento en formato dd/mm/aaaa. No hay formulario:
  la app usa los datos que la USMP ya tiene en BD_Egresados.
- Las deudas solo se ven en SAP y solo las consulta el asistente de pagos. El sistema no se
  conecta a SAP: el asistente marca en el sistema "con deuda" o "sin deuda".
- Quien aún no tiene la deuda revisada puede avanzar: el asistente la revisa antes de
  emitir el recibo. Si encuentra una deuda, el egresado recibe un correo con la captura de
  la deuda y el correo pagos@usmpvirtual.edu.pe para consultar el concepto, la mora y otros
  detalles.
- El recibo lo emite a mano el asistente de pagos. El sistema no emite recibos ni valida
  pagos por su cuenta: registra lo que el asistente confirma.
- Los correos salen de la cuenta dueña de la app (la del área de investigación), con el
  nombre "Taller Trabajo de Investigación – USMP Virtual": Sistemas no habilitará
  no-reply (Joel, 19/12, P4). Joel configura en esa cuenta una respuesta automática que
  remite a WhatsApp, el único canal de atención.
- Todos los correos al egresado terminan con "Atentamente," y, debajo, el logo de USMP
  Virtual en rojo con fondo transparente (Joel, 19/12).
- Recordatorios de pago aprobados: T2.1 a los 3 días de la preinscripción, T2.2 el
  02/02/2027 y T2.3 la mañana del 03/02/2027.

## Decisión técnica

**Google Apps Script con Google Sheets**, porque la USMP ya trabaja en Google Workspace, los
datos ya están en BD_Egresados y, con unos 100 egresados al año, no hace falta un servidor,
una base de datos ni un costo extra.

En lenguaje llano:

- La app de inscripción y el panel de pagos son páginas web de Apps Script que leen y
  escriben en BD_Egresados y en una hoja nueva, BD_Inscripciones.
- Los archivos (DNI, firma, DJ, recibos y comprobantes) van a una carpeta privada de Google
  Drive, no a la hoja.
- Los correos salen de la cuenta dueña de la app, con el servicio de correo de Apps Script
  (Joel, 19/12: no habrá no-reply ni servicio externo).
- Los recordatorios, los avisos a Ventas y la anulación del 04/02 los ejecuta un
  activador diario de Apps Script, sin que nadie tenga que acordarse.
- El panel de pagos solo lo abren las cuentas institucionales autorizadas, con el inicio de
  sesión de Google: no hay contraseñas nuevas.
- La landing es una página estática de este repositorio, publicada gratis con GitHub Pages.
  Publicarla requiere la aprobación de Joel. Más adelante puede usar un dominio de la USMP.

Para el equipo técnico:

- Las reglas de negocio se escriben en TypeScript, en `src/`, como funciones puras probadas
  con `node --test` (Node 22.18 o superior ejecuta TypeScript sin compilar; las pruebas de
  la página usan jsdom, que pide 22.22.2 o superior).
- Lo que toca Google (SpreadsheetApp, DriveApp, correo, activadores) va en adaptadores
  delgados. En las pruebas se reemplazan por dobles en memoria.
- Se empaqueta con esbuild y se sube con clasp 3, que ya no compila TypeScript y recomienda
  un empaquetador. (Primero se pensó en Rollup, pero su complemento de TypeScript necesita
  una interfaz que TypeScript 7 ya no ofrece; esbuild entiende TypeScript por sí solo.)
- Apps Script no tiene módulos: todo el código va en un solo archivo. El paquete encierra
  el código en una función y solo deja a la vista los puntos de entrada (`doGet` y las
  funciones que llama la página), para que el navegador no pueda llamar a nada más.
- `probity.config.ts` ya vigila `src/**` y reconoce `npm test`: no hace falta tocar el
  harness. Antes del primer "go", un commit `[estructural]` amplía el script `test` de
  `package.json` a `src/**/*.test.ts` y actualiza la línea del stack en `CLAUDE.md`.
- Todas las fechas se calculan en hora de Lima (America/Lima). Las fechas, el precio y los
  límites son constantes con nombre.
- Las pruebas solo usan datos ficticios (DNI `00000000`, correos `@example.com`). Los ID de
  las hojas y los correos del equipo van en las propiedades del script, nunca en el
  repositorio. Para desarrollar se usa una copia de BD_Egresados con datos inventados.
- Si nombres, correo o celular de BD_Egresados llegan por IMPORTRANGE, escribir encima
  rompe la importación. En ese caso, los datos actualizados van en columnas propias de
  BD_Egresados. Se decide al ver la fila de títulos.

## Riesgos que hay que despejar primero (con Joel o Sistemas)

1. Una cuenta institucional dueña del proyecto, con acceso a BD_Egresados y, si se puede,
   permiso para enviar correos (Joel, 19/12: sin no-reply).
2. Que Workspace permita publicar la app para personas de fuera de la USMP: los egresados
   entran con su correo personal o sin cuenta.
3. Una copia de prueba de BD_Egresados con datos ficticios y las mismas columnas.
4. Subir el código a Apps Script exige iniciar sesión en Google con esa cuenta. Se hará
   desde la computadora de Joel, con su aprobación, la primera vez que haya algo que mostrar.

## Meta para el lunes 21/12/2026

H1 a H11, con H9b, terminadas y probadas de punta a punta con datos ficticios el domingo 20/12, y
publicadas con la aprobación de Joel. H7 es la holgura: si el tiempo no alcanza, el 21/12
se guardan la aceptación y la firma, y el PDF de la DJ llega unos días después para todos.
Después del 21/12 siguen H12 a H15, cada una antes de la fecha en que hace falta.

Decisión de Joel (14/12): si el 21/12 no están H1 a H11, con H9b, terminadas y probadas,
el lanzamiento pasa al lunes siguiente (28/12), y así cada lunes hasta que estén listas.
Lectura del equipo técnico, por confirmar con Joel: se mueve solo el inicio de las
inscripciones; el cierre del 03/02/2027 y el inicio del taller el 08/02/2027 no cambian.

## Historia terminada: H1 Reconocer al egresado por su documento y su fecha de nacimiento

Como egresado de la MSC, quiero entrar con mi número de documento y mi fecha de nacimiento
y que el sistema me reconozca, para no llenar un formulario con datos que la USMP ya tiene
y para que nadie más pueda entrar con mi documento.

Criterios de aceptación:
- Dado un egresado de la MSC en BD_Egresados, cuando escribe su número de documento y su
  fecha de nacimiento (dd/mm/aaaa) y ambos coinciden, entonces ve "Bienvenido(a), [nombre]".
- Dado un documento que no existe o una fecha de nacimiento que no coincide, cuando los
  envía, entonces ve el mismo mensaje en los dos casos: "No encontramos tus datos. Revisa tu
  documento y tu fecha de nacimiento, o escríbenos por WhatsApp". Así nadie puede averiguar
  si un documento está registrado.
- Dado un documento escrito con espacios, puntos o guiones, cuando lo envía, entonces el
  sistema lo reconoce igual.
- Dado un carné de extranjería o un pasaporte con letras, cuando lo escribe en minúsculas,
  entonces el sistema lo reconoce igual.
- Dado un documento vacío, una fecha con otro formato o una fecha que no existe (por
  ejemplo, 31/02/1990), cuando los envía, entonces ve un mensaje amable que explica qué
  corregir.
- Dado que alguien falla 5 veces seguidas con el mismo documento, entonces ese documento
  queda bloqueado 15 minutos, para que nadie pruebe fechas hasta acertar (decisión técnica).
  Si sigue fallando sin un ingreso correcto, desde el décimo fallo el bloqueo es de 6 horas
  (decisión técnica tras la revisión de seguridad: con solo 15 minutos se podían probar
  unas 480 fechas al día por documento).

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] no reconoce a nadie cuando la lista de egresados está vacía
- [x] reconoce a un egresado de la MSC por su documento y su fecha de nacimiento
- [x] no reconoce al egresado si la fecha de nacimiento no coincide
- [x] muestra el mismo mensaje cuando el documento no existe y cuando la fecha no coincide
- [x] reconoce el documento aunque se escriba con espacios, puntos o guiones
- [x] reconoce carnés de extranjería y pasaportes sin importar mayúsculas o minúsculas
- [x] pide escribir el documento cuando llega vacío
- [x] pide la fecha en formato dd/mm/aaaa cuando llega con otro formato
- [x] rechaza fechas que no existen, como 31/02/1990
- [x] el saludo muestra el nombre con tildes, ñ y apóstrofos intactos
- [x] bloquea el documento 15 minutos después de 5 intentos fallidos seguidos
- [x] un ingreso correcto reinicia la cuenta de intentos fallidos
- [x] pasado el bloqueo, el documento vuelve a tener 5 intentos
- [x] lee los egresados y su fecha de nacimiento desde BD_Egresados (hoja en memoria)
- [x] encuentra las columnas de BD_Egresados por su título aunque cambien de lugar
- [x] reconoce un DNI que empieza con cero aunque BD_Egresados lo guarde como número
- [x] no falla si una fila de BD_Egresados no tiene fecha de nacimiento
- [x] avisa con un error claro si a BD_Egresados le falta una columna

Pruebas que salieron de la revisión de código y de seguridad:
- [x] cuenta como un solo documento los intentos escritos con espacios, puntos, guiones o minúsculas
- [x] los errores de formato no cuentan como intentos fallidos
- [x] reconoce un documento guardado en BD_Egresados con espacios o en minúsculas
- [x] lee la fecha de nacimiento en la zona horaria de la hoja
- [x] tras 10 fallos seguidos sin un ingreso correcto, bloquea el documento 6 horas

Demostración: en la copia de prueba, entrar con un documento y una fecha ficticios y ver el
saludo.

### Pendiente para la demostración de H1: la página y los adaptadores de Apps Script

Las reglas de H1 están listas y probadas en `src/ingreso/`. Para verlas funcionando falta la
página de ingreso y las piezas que tocan Google, más el empaquetado con esbuild y clasp.
La cuenta dueña de la app ya está definida (pregunta 1, respondida).
Pruebas, en orden (salieron de la revisión de seguridad). Las de Apps Script corren el
paquete real con dobles en memoria de los servicios de Google:
- [x] el paquete para Apps Script solo deja al navegador llamar a doGet y a ingresarALaApp
      (nunca a `reconocerEgresado`, que se salta el bloqueo, ni a `leerEgresados`)
- [x] doGet muestra la página de ingreso
- [x] ingresarALaApp reconoce a un egresado de BD_Egresados
- [x] guarda los intentos en las propiedades del script (no en la caché, que borra a las 6
      horas o antes) con una clave firmada con HMAC, nunca con el documento
- [x] si faltan SECRETO_INTENTOS o ID_BD_EGRESADOS en las propiedades del script, no atiende
      el ingreso (sin el secreto, la firma HMAC no protege nada)
- [x] un ingreso correcto borra los intentos guardados en lugar de guardar una cuenta en
      cero, para no llenar las propiedades del script
- [x] hace cada ingreso dentro del candado del script, para que las solicitudes simultáneas
      no se salten la cuenta
- [x] suelta el candado aunque el ingreso falle
- [x] rechaza datos que no son texto o son demasiado largos con un mensaje amable
- [x] ante un error inesperado registra el contexto sin documento ni fecha y muestra un
      mensaje genérico
- [x] la página muestra el mensaje como texto, sin interpretar HTML
- [x] la página envía al servidor el documento y la fecha que escribió el egresado
- [x] si la llamada al servidor falla (por ejemplo, sin conexión), la página muestra un
      mensaje amable
- [x] el paquete incluye la página y un manifiesto en hora de Lima, publicado como app web
      (sin iniciar sesión, porque los egresados entran sin cuenta institucional; corre con
      la cuenta que la publica, que es la que puede leer BD_Egresados)
- [x] `npm run empaquetar` escribe el paquete en `dist/`, la carpeta que sube clasp
- [x] registra cuántas filas de BD_Egresados se omitieron por no tener fecha, sin datos
      personales

Salieron de la revisión de código y de seguridad de la demostración:
- [x] si no se puede guardar el intento (por ejemplo, con las propiedades del script
      llenas), ingresarALaApp no revela si la fecha era correcta
- [x] ingresar cuenta el intento antes de mirar la fecha, y lo borra si la fecha es correcta
- [x] ingresarALaApp lee BD_Egresados antes de tomar el candado: con el candado solo se leen
      y guardan los intentos, para no atender de a uno la parte lenta
- [x] mientras espera la respuesta, la página no vuelve a enviar y avisa que está revisando
      los datos (un doble clic gastaba dos intentos)
- [x] cuando el servidor responde o falla, la página permite volver a intentar
- [x] el aviso de filas sin fecha dice "1 fila" en singular

Caducidad de los intentos (pregunta 12, Joel 12/12: se borran 24 horas después del último
fallo). Antes solo se borraban cuando esa persona entraba bien, así que el almacén (500 KB)
se llenaba con el tiempo y entonces nadie nuevo podía entrar. El bloqueo más largo (6
horas) empieza con el último fallo, así que a las 24 horas nunca queda un bloqueo vigente.
La caducidad no debilita el bloqueo: quien espera 24 horas para recuperar intentos prueba
menos fechas por día que quien insiste:
- [x] la cuenta de intentos se olvida 24 horas después del último fallo (tras 4 fallos y
      24 horas, un fallo más no bloquea)
- [x] ingresarALaApp borra del almacén los intentos de cualquier documento con 24 horas o
      más desde su último fallo
- [x] la limpieza del almacén se hace como mucho una vez por hora, para no leerlo entero en
      cada ingreso

Salieron de la revisión de la caducidad:
- [x] después de limpiar, ingresarALaApp anota la hora, y el ingreso siguiente no vuelve a
      limpiar
- [x] un registro de intentos ilegible de otro documento no impide entrar a nadie: se borra
- [x] un registro sin hora del último fallo (formato anterior) se trata como vencido si no
      hay un bloqueo vigente
- [x] la limpieza se hace con el candado tomado

Antes de publicar la app con la BD_Egresados real (no entra en esta demostración):
- Declarar en el manifiesto los permisos exactos (oauthScopes) y publicar desde una cuenta
  que solo vea lo necesario.
- Registrar los bloqueos y el uso del almacén, sin datos personales, con una alerta.
- Llenado deliberado del almacén: la caducidad libera el espacio a las 24 horas, pero unas
  3.500 solicitudes anónimas con documentos inventados lo vuelven a llenar, y mientras tanto
  nadie nuevo puede entrar (la app falla cerrada, sin filtrar datos). Opciones: un tope de
  documentos nuevos fallidos por hora con alerta, o guardar los intentos en una hoja oculta
  en lugar de las propiedades del script.
- Una limpieza con miles de registros vencidos los borra de a uno con el candado tomado, y
  los demás ingresos esperan. Limitarla a unos cientos por pasada o pasarla a un activador
  horario inofensivo.
- Casos límite: un dato de exactamente 30 caracteres se acepta; una fecha de 31 se rechaza;
  si el candado no llega, se muestra el mensaje genérico.
- (H2) Confirmar que la app con datos reales no tiene la propiedad ABRIR_ANTES_PARA_PRUEBAS
  y que la copia de prueba no apunta a la BD_Egresados real.
- (H2) Compartir BD_Inscripciones solo con la cuenta dueña de la app y con cuentas
  personales de Pagos (sin enlace público ni cuentas compartidas, para que el historial
  diga quién marcó cada deuda). Proteger la pestaña Deudas y configurar su lista
  desplegable con "Rechazar la entrada".

Antes de H4: decidir cómo se identifica al egresado después de entrar. Propuesta técnica:
un código de sesión al azar con vencimiento, guardado en el servidor. Nunca confiar en un
documento que manda el navegador. (H2 decide todo en el mismo momento del ingreso, así que
aún no la necesita; H4 es el primer paso que vuelve a llamar al servidor.) La hoja real
está en la zona horaria America/Indianapolis, no en la de Lima, y el código ya lee las
fechas en la zona de la hoja. En la copia de prueba, revisar si alguna fecha está guardada
como texto y cuántos dígitos tienen los carnés de extranjería guardados como número.
(Resuelto en H4: la sesión se decidió allí, y en la hoja real todas las fechas de
nacimiento llegan como texto.)

## Historia terminada: H2 Avisar a quien no puede inscribirse

Como egresado que no cumple los requisitos, quiero saberlo al entrar y saber a quién
consultar, para no perder tiempo.

Criterios de aceptación (el egresado ya se identificó con su documento y su fecha de
nacimiento en H1, así que el mensaje puede decir el motivo):
- Dado un egresado de otra maestría, cuando entra, entonces ve que el piloto es solo para
  egresados de la Maestría en Solución de Conflictos, con el botón de WhatsApp.
- Dado un egresado que el asistente ya marcó "con deuda", cuando entra, entonces ve que
  tiene una deuda pendiente con la USMP y que puede escribir a pagos@usmpvirtual.edu.pe para
  conocer el concepto, la mora y otros detalles.
- Dado un egresado de la MSC marcado "sin deuda", cuando entra, entonces sigue al paso
  siguiente.
- Dado un egresado de la MSC que el asistente aún no revisó, cuando entra, entonces sigue,
  y el asistente revisa la deuda antes de emitir el recibo (H9). Joel lo confirmó el 11/12.
- Dado que hoy es antes del 21/12/2026 o después del 03/02/2027, cuando alguien entra,
  entonces ve "Las inscripciones están cerradas" con las fechas.
- El asistente marca la deuda por adelantado en una pestaña "Deudas" que solo Pagos puede
  editar. Google Sheets guarda quién cambió cada celda y cuándo.

Decisiones técnicas (en lenguaje llano):
- Las fechas se revisan antes que el documento: fuera de fechas, cualquiera ve
  "inscripciones cerradas" sin gastar intentos y sin saber si sus datos eran correctos.
- La pestaña "Deudas" va en una hoja nueva, BD_Inscripciones, de la cuenta dueña de la app
  (la misma hoja que usará H4), y no en el archivo de egresados: así Pagos no necesita ver
  los datos de todos los egresados. Tiene las columnas "ID" (número de documento) y "Deuda",
  con una lista desplegable "con deuda" / "sin deuda". El ID de la hoja va en la propiedad
  del script ID_BD_INSCRIPCIONES.
- Para la demostración con datos ficticios antes del 21/12, una propiedad del script de la
  copia de prueba abre las inscripciones antes de tiempo. (Desde H21 abre antes de su fecha la
  convocatoria que siga en BD_Calendario; si no hay ninguna, no abre nada.)
- La página de ingreso tiene siempre a la vista un botón de WhatsApp que abre un chat con
  Ventas (+51 963 896 895): sirve para el aviso de H2 y para los demás mensajes que dicen
  "escríbenos por WhatsApp".

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] antes del 21/12/2026 a las 00:00 de Lima muestra "inscripciones cerradas" a
      cualquiera, sin revisar sus datos ni contar intentos
- [x] abre el 21/12/2026 a las 00:00, acepta el 03/02/2027 a las 23:59 y cierra el
      04/02/2027 a las 00:00, hora de Lima
- [x] lee el programa de cada egresado desde la columna Programa de BD_Egresados
- [x] no deja continuar a un egresado de otra maestría y le explica que el piloto es solo para la MSC
- [x] deja continuar a un egresado de la MSC sin deuda
- [x] deja continuar a quien figura en BD_Egresados en otra maestría y también en la MSC
- [x] no deja continuar a un egresado marcado con deuda y le muestra el correo pagos@usmpvirtual.edu.pe
- [x] lee los documentos marcados "con deuda" desde la pestaña Deudas (hoja en memoria)
- [x] una fila marcada "sin deuda" o sin marca no cuenta como deuda
- [x] reconoce la marca aunque el documento en Deudas tenga espacios o minúsculas, o haya
      perdido los ceros iniciales
- [x] avisa con un error claro si a la pestaña Deudas le falta una columna (sin la columna
      "Deuda", nadie quedaría marcado y las deudas se ignorarían sin aviso)
- [x] ingresarALaApp no deja continuar a un egresado marcado con deuda en BD_Inscripciones
      (y no atiende si falta ID_BD_INSCRIPCIONES)
- [x] con ABRIR_ANTES_PARA_PRUEBAS en "si", deja entrar antes del 21/12, pero no después
      del 03/02

Salieron de la revisión de código y de seguridad de H2:
- [x] reconoce la marca "con deuda" aunque tenga mayúsculas o espacios
- [x] avisa en el registro cuántas filas de Deudas tienen una marca desconocida, sin datos
      personales
- [x] ingresarALaApp lleva ese aviso al registro de ejecuciones
- [x] fuera de fechas, ingresarALaApp responde "inscripciones cerradas" sin abrir las hojas
- [x] cuando ABRIR_ANTES_PARA_PRUEBAS abre antes de tiempo, lo anota en el registro

Con las respuestas de Joel (12/12):
- [x] reconoce la MSC como aparece en BD_Egresados: "MAESTRÍA EN SOLUCIÓN DE CONFLICTOS
      (A DISTANCIA)"
- [x] la página de ingreso muestra un botón de WhatsApp que abre un chat con Ventas

Demostración: en la copia de prueba, entrar con un egresado ficticio de otra maestría, con
uno marcado "con deuda" y con uno sin deuda, y ver los tres mensajes.

## Historia terminada: H3 Landing del taller

Como egresado que recibe el enlace, quiero ver en una página qué es el taller y tener
botones para inscribirme o escribir por WhatsApp, para decidir e inscribirme en el momento.

Criterios de aceptación:
- Muestra, a partir del documento del taller: qué es, a quién va dirigido, duración (4
  meses en 4 etapas), modalidad virtual, trabajo en grupos de 2 a 5 integrantes, las cuatro
  líneas de investigación de la MSC, el inicio (08/02/2027), las fechas de inscripción y
  el precio (S/ 4,600).
- El botón "Inscríbete" lleva a la app de inscripción.
- Un botón flotante de WhatsApp está siempre visible.
- Se lee bien en el celular. No pide ni muestra datos personales.

Decisiones técnicas (en lenguaje llano):
- La landing es una sola página, `src/landing/index.html`, sin formularios: solo texto,
  estilos y enlaces. Así no puede pedir ni guardar datos. Desde las mejoras de Joel del
  12/12 lleva un único programa propio, que solo pide las fechas a la app (ver más abajo).
- La dirección de la app se conoce recién cuando la app se publica por primera vez. Por eso
  el botón "Inscríbete" tiene un marcador que se reemplaza por la dirección real al preparar
  la página para publicarla. Si la dirección falta o no es de una app de Apps Script, no se
  prepara: así nunca se publica un botón roto.
- Las fechas se escriben con palabras ("lunes 8 de febrero de 2027") para que nadie confunda
  el día con el mes.
- Los textos salen del documento del taller. Joel puede cambiarlos, pero las pruebas vigilan
  los datos clave (nombre, fechas, precio, duración, modalidad), los títulos de las
  secciones, las 4 etapas, las 4 líneas, los requisitos, las frases de grupos, horas,
  sustentación, recibo y pago, y los botones. Cambiar uno de esos textos es cambiar también
  su prueba, en el mismo commit.
- El número de WhatsApp de Ventas está en dos páginas: la de ingreso y la landing. Si
  cambia, hay que cambiarlo en las dos y en sus pruebas.

Pruebas (las de nombre, precio, qué es y duración se reemplazaron por las de "Con el diseño
y los textos de Joel", más abajo):
- [x] muestra el nombre del taller y el inicio el 08/02/2027
- [x] muestra el precio S/ 4,600 y las fechas de inscripción
- [x] explica qué es el taller y que el piloto es para egresados de la MSC
- [x] muestra la duración (4 meses en 4 etapas), la modalidad virtual y los grupos de 2 a 5
      integrantes
- [x] muestra las cuatro líneas de investigación de la MSC
- [x] el botón "Inscríbete" apunta a la dirección de la app
- [x] no prepara la página para publicar sin una dirección de app de Apps Script
- [x] el botón flotante de WhatsApp abre un chat con el número de Ventas
- [x] la página está en español y se adapta al ancho del celular

Salió de ver la página en el celular (mide casi tres pantallas):
- [x] repite el botón "Inscríbete" en la sección "Inscríbete en línea", para no tener que
      volver arriba

Salieron de la revisión de código de H3:
- [x] explica que el recibo llega por correo después de confirmar la preinscripción y que
      el pago vence el 03/02/2027 (antes decía que llegaba al completar los documentos)
- [x] la landing no tiene formularios, campos ni programas (vigila el criterio "no pide ni
      muestra datos personales"; pasa desde el inicio porque vigila una decisión, y se
      comprobó que falla si se agrega un formulario o un programa)

Demostración: capturas de la página en un celular y en una computadora, con una dirección
de app ficticia. Publicarla en GitHub Pages requiere la aprobación de Joel y la dirección de
la app ya publicada.

Con el diseño y los textos de Joel (12/12). Joel entregó la paleta (#FF4222, #BC1714,
#8C1714 y negro), la tipografía Poppins, los botones en forma de píldora, el logo de USMP
Virtual en blanco y en rojo, un ícono de certificado, y la estructura y los textos que quiere.
A pedido suyo, un especialista en gestión comercial y experiencia de usuario de productos
educativos virtuales propuso el orden de las secciones y algunos ajustes de texto: el
subtítulo no promete el grado (la página aclara que aprobar el taller no lo otorga),
"matrícula" pasa a "inscripción", "Aplica TyC" pasa a las condiciones de la declaración
jurada, se agregan los pasos de inscripción y unas preguntas frecuentes, y se mantienen las
líneas de investigación. Joel puede volver a sus textos.

Decisiones técnicas (en lenguaje llano):
- Poppins y el logo van junto a la página, no se piden a Google ni a otro sitio: así nadie
  de afuera se entera de quién visita la página. La licencia de Poppins (OFL) lo permite.
- Las preguntas frecuentes se abren y se cierran con un elemento propio del navegador, sin
  programas.
- El botón de WhatsApp abre el chat con un mensaje ya escrito sobre el taller, para que
  Ventas sepa de dónde viene el contacto. El mensaje no lleva datos personales.

Pruebas:
- [x] el título y el subtítulo nuevos, con el cierre de inscripciones y pagos y el inicio
      de asesoría
- [x] muestra la inversión S/ 4,600.00 y las fechas de inscripción
- [x] la franja de datos clave muestra la duración, la modalidad a distancia, los grupos,
      la dedicación y que no requiere sustentación
- [x] explica a quién está dirigido y qué incluye el taller
- [x] muestra los cinco beneficios del documento de Joel
- [x] muestra las 4 etapas con sus semanas y las notas sobre la sustentación y el grado
- [x] la inversión explica el desglose, que es por participante, lo que no incluye y las
      condiciones de la declaración jurada
- [x] la sección "Inscríbete en línea" muestra lo que hay que tener a la mano, los pasos,
      el plazo de pago y el botón
- [x] las preguntas frecuentes se abren y se cierran sin programas
- [x] el contacto tiene el botón "Más información" al WhatsApp de Ventas y el correo del área
- [x] el WhatsApp abre el chat con un mensaje ya escrito sobre el taller
- [x] muestra el logo de USMP Virtual con un texto alternativo, arriba y en el pie
- [x] usa Poppins, el logo y el ícono desde la propia página, sin pedir nada a otros sitios

Salió de ver la página nueva en el celular:
- [x] el pie deja espacio para que el botón flotante de WhatsApp no tape su texto (antes
      quedaba una franja blanca bajo el pie; de paso, el logo se agrandó para leerse mejor)

Salieron de la revisión de código del rediseño:
- [x] la Unidad de Virtualización Académica se nombra igual en toda la página, y las
      preguntas frecuentes repiten las mismas fechas de pago que "Inscríbete en línea"
- [x] las listas sin viñetas se siguen anunciando como listas en los lectores de pantalla
- [x] el correo de contacto se puede cortar para no salirse de la pantalla en celulares
      angostos (a 320 px se salía; medido con Chromium antes y después). Se quitó junto con
      el correo en las mejoras de Joel.
- [x] el foco del botón flotante de WhatsApp se ve sobre la portada roja

Mejoras de Joel (12/12, noche). Pidió: no mencionar la fecha de nacimiento (el egresado la
descubre al entrar a la app, como pregunta de seguridad); modalidad "Virtual"; bajo el botón
de la portada, "Inscripción en línea 24/7, ingresando con tu número de documento"; su texto
para "¿Qué incluye el taller?"; los pasos hablan de la "plataforma de inscripción"; el
contacto solo con WhatsApp, sin correo; el pie solo con "© 2026 Universidad de San Martín de
Porres | Todos los derechos reservados"; un botón flotante que sea solo el logo de WhatsApp,
con el mensaje "Hola, solicito más información del Taller de Trabajo de Investigación."; y
que las fechas cambien solas según BD_Calendario. Lo mismo en celular y computadora.

Decisiones técnicas (en lenguaje llano):
- Las fechas salen de BD_Calendario. Al abrirse, la página se las pide a la app de Apps
  Script, que lee BD_Calendario con la cuenta dueña de la app, y las pone en su lugar. Mientras
  tanto, o si la app no responde, se ven las fechas escritas en la página. Es el único
  programa de la landing: solo recibe fechas, no pide ni envía datos de nadie.
- La app entrega las fechas ya escritas en palabras, en la zona horaria de la hoja, y la
  página solo las coloca como texto. Si falta alguna, la página deja todas las suyas, para no
  mezclar fechas de dos convocatorias.
- La landing muestra la convocatoria más próxima cuyo cierre aún no pasó. Si no hay ninguna,
  quedan las fechas de la página. Cambia con la pregunta 19: ver "Respuestas de Joel del
  19/12", más abajo.
- (Hecho en H21) La página de ingreso (H1 y H2) también abre y cierra con las fechas de
  BD_Calendario.
- Al pedir las fechas, Google (donde corre la app) se entera de la visita, como ya ocurre al
  entrar a la app. El pedido va sin cookies y sin la dirección de origen.

Pruebas:
- [x] la nota de la portada dice "Inscripción en línea 24/7, ingresando con tu número de
      documento"
- [x] los pasos y el plazo llevan a la "plataforma de inscripción"
- [x] la página no menciona la fecha de nacimiento (vigila una decisión: pasa desde el
      inicio y se comprobó que falla si vuelve a aparecer)
- [x] la modalidad es "Virtual" en la franja y en "¿Qué incluye el taller?"
- [x] "¿Qué incluye el taller?" lleva el texto de Joel y su lista empieza con mayúscula
- [x] el contacto solo da el WhatsApp de Ventas, sin correo (se quitan la prueba del corte
      del correo y la lista de contacto, que ya no existen)
- [x] el pie dice solo "© 2026 Universidad de San Martín de Porres | Todos los derechos
      reservados"
- [x] el botón flotante de WhatsApp es solo el logo, con un nombre para lectores de pantalla
      (la imagen que envió Joel es de Vecteezy, cuya licencia gratuita obliga a citar a
      Vecteezy en la página; se usa el mismo diseño con el glifo de Simple Icons, CC0)
- [x] los dos enlaces de WhatsApp abren el chat con "Hola, solicito más información del
      Taller de Trabajo de Investigación."
- [x] al abrirse, la página pone en todos sus lugares las fechas que entrega la app (la
      prueba "no tiene formularios, campos ni programas" pasa a permitir solo este programa,
      escrito en la misma página)
- [x] si la app no responde, o falta una fecha, la página deja todas sus fechas
- [x] escribe una fecha de BD_Calendario en palabras ("miércoles 3 de febrero de 2027"),
      en la zona horaria de la hoja
- [x] elige la convocatoria más próxima cuyo cierre aún no pasó
- [x] lee las convocatorias de BD_Calendario por los títulos de sus columnas: "Inicio de
      inscripciones y pagos", "Cierre de inscripciones y pagos", "Anulación de recibos" e
      "Inicio del taller" (estructura que Joel aprobó el 12/12: una fila por convocatoria)
- [x] la app entrega las fechas de la convocatoria vigente cuando la landing se las pide
- [x] sin convocatoria vigente, la app responde sin fechas (la landing deja las suyas)
- [x] si BD_Calendario no se puede leer, la app responde sin fechas y registra el error

Salieron de la revisión de código y de seguridad de las mejoras:
- [x] la landing no usa una respuesta con error aunque traiga fechas (la prueba pasaba
      aunque se quitara esa comprobación)
- [x] al pedir las fechas, la página no envía a Google sus cookies ni la dirección desde la
      que viene
- [x] doGet escribe las fechas en la zona horaria de BD_Calendario (vigila que no se fije
      la de Lima en el código); el README pide la hoja en "(GMT-05:00) Lima", porque el
      cierre cuenta hasta la medianoche de la zona de la hoja
- [x] avisa en el registro de cada fila de BD_Calendario que tiene alguna fecha pero no
      las cuatro (por ejemplo, una fecha escrita como texto), sin avisar de filas vacías

Imágenes de Joel (13/12). Envió la foto de asesoría virtual y el fondo de la vista previa al
compartir el enlace; la foto de Ventas no va. Se aplican según las medidas que recomendó el
especialista (documento de prompts del 12/12).

Decisiones técnicas (en lenguaje llano):
- La foto va al final de "¿A quién está dirigido este taller?", antes de "Tus beneficios",
  en dos recortes de la misma imagen: el celular descarga el de 700×525 (máximo 60 KB) y la
  computadora el de 1408×792 (máximo 120 KB), en formato WebP. Lleva carga diferida: el
  navegador la pide después de armar la portada, y si la foto queda lejos de la pantalla,
  recién cuando el egresado se acerca a ella.
- La vista previa (1200×630, máximo 300 KB) lleva el fondo de Joel con el logo y el nombre
  del taller, sin fechas ni precio, para que sirva en todas las convocatorias. WhatsApp
  pide la imagen con su dirección completa, así que se usa la dirección que Joel eligió para
  la landing: la vista previa se verá cuando esa dirección esté configurada.

Pruebas:
- [x] "¿A quién está dirigido este taller?" termina con la foto de asesoría virtual, en su
      recorte de celular y de computadora, con texto alternativo y dentro del peso acordado
- [x] al compartir el enlace, se ve la vista previa con el título, la descripción y la
      imagen del taller

Salieron de la revisión de código de las imágenes:
- [x] los pesos se miden en kB de 1000 bytes, como los muestran las computadoras, y la
      prueba dice cuánto pesa la imagen que se pasa (la foto de computadora pesaba 122,7 kB)
- [x] la foto ocupa el ancho del texto, para que en el celular no se salga de la pantalla
      (vigila una decisión: pasa desde el inicio y se comprobó que falla sin esa regla)

Respuestas de Joel del 19/12 (documento "Preguntas para avanzar": P25 a P28 y P42, que son
las preguntas 17, 18, 19 y 33 de este plan). Ajustan textos de la landing y de la DJ:
- P25: la landing mantiene las condiciones de la DJ en lugar de "Aplica TyC" (retiro solo
  en la primera semana y sin devolución, desaprobación con más del 30 % de inasistencias y
  el costo del grado aparte). Ya estaban: no cambia nada.
- P26: si una convocatoria no llega al mínimo de 10 grupos, sin importar cuántos
  integrantes tenga cada grupo, se extiende la fecha de inicio. La landing lo dice en una
  línea.
- P27: las etapas siguen el cronograma del documento del taller: I = semanas 1 a 6 y
  II = semanas 7 a 12.
- P28: el punto 5 de la DJ dice "evaluaciones del avance del trabajo de investigación", en
  la página y en el PDF.
- P42: entre convocatorias, la landing dice "Pronto anunciaremos las nuevas fechas", sin
  fechas y sin botones "Inscríbete", y mantiene el botón de "Contáctanos" y el botón
  flotante de WhatsApp.

Decisiones técnicas (en lenguaje llano):
- La app distingue "no hay convocatoria" (BD_Calendario no tiene ninguna cuyo cierre no haya
  pasado) de "no pude leer BD_Calendario". Solo en el primer caso la landing pasa a "Pronto
  anunciaremos las nuevas fechas". Si la app falla, la página sigue con sus fechas, como
  hasta ahora.
- Las partes de la página que tienen fechas o el botón "Inscríbete" llevan una marca, y
  entre convocatorias se ocultan juntas: las fechas y la nota "Inscripción en línea 24/7" de
  la portada, las fechas, el plazo y el botón de "Inscríbete en línea", y la pregunta
  frecuente sobre el plazo de pago. Los pasos de inscripción se siguen viendo.
- Al abrirse, la página muestra sus fechas mientras llega la respuesta de la app (suele
  tardar menos de un segundo); entre convocatorias, cambian a "Pronto anunciaremos las
  nuevas fechas" al llegar la respuesta.
- El pendiente de la revisión de seguridad de H5 ("si el texto de la DJ cambia, guardar qué
  versión aceptó cada egresado") no hace falta para este cambio: la app aún no se publicó y
  nadie aceptó la DJ anterior.

Pruebas:
- [x] el punto 5 de la DJ habla de las evaluaciones del avance del trabajo de investigación,
      no de la tesis (también cambia el fragmento que vigila la DJ de la página de ingreso)
- [x] las etapas I y II siguen el cronograma del documento del taller: semanas 1 a 6 y 7 a 12
- [x] avisa que, si la convocatoria no llega al mínimo de 10 grupos, se extiende la fecha de
      inicio (al final de "Antes de inscribirte, ten en cuenta", después de la línea que
      remite a la DJ, porque no es una condición de la DJ)
- [x] sin convocatoria vigente en BD_Calendario, la app responde que no hay convocatoria (si
      no puede leer BD_Calendario, sigue respondiendo sin fechas)
- [x] si la app responde que no hay convocatoria, la portada y "Inscríbete en línea" dicen
      "Pronto anunciaremos las nuevas fechas" y no se ve ninguna fecha (se comprobó que
      falla si se quita la regla que oculta de verdad lo marcado como oculto)
- [x] sin convocatoria, no se ve ningún botón "Inscríbete" ni la nota de inscripción 24/7, y
      siguen a la vista el botón de "Contáctanos" y el botón flotante de WhatsApp

Salieron de la revisión de código:
- [x] con convocatoria, o si la app falla (también si responde vacío, como cuando no puede
      leer BD_Calendario), se ven las fechas y los botones "Inscríbete", y no el aviso
      "Pronto anunciaremos las nuevas fechas" (vigila una decisión: pasa desde el inicio y
      se comprobó que falla si un error de la app oculta los botones)
- [x] la línea del mínimo de 10 grupos va después de la que remite a la DJ, para que no
      parezca una condición de la DJ (se comprobó que falla si se invierten)

Notas de la revisión para más adelante (con E5, cuando haya otra convocatoria):
- Después del 03/02/2027, si la app no responde, la landing muestra las fechas escritas en
  la página, ya vencidas, con los botones "Inscríbete" (ya era así antes de este cambio).
  La app de ingreso igual dice "inscripciones cerradas".
- "Esta primera edición es exclusiva para la Maestría en Solución de Conflictos" quedará
  desactualizado después del piloto: preguntarle a Joel el texto para la siguiente.

Antes de publicar la landing (con la aprobación de Joel, junto con la app):
- Joel decidió (12/12) que la landing irá en taller-trabajo-investigacion.usmpvirtual.edu.pe
  y la app en esa misma dirección, terminada en /inscripcion. Los registros los configura
  Sistemas más adelante. (Decidido en H20: /inscripcion muestra la app en un marco y los
  botones "Inscríbete" apuntan a /inscripcion.)
- Comprobar en la copia de prueba que la página, abierta desde GitHub Pages, recibe las
  fechas de la app (Apps Script responde desde otra dirección y el navegador debe aceptarlo).
- [ ] antes de difundir la landing de forma masiva: la app guarda las fechas un rato (por
      ejemplo, 30 minutos) para no abrir BD_Calendario en cada visita, que comparte la cuota
      de Apps Script con el ingreso; la respuesta vacía por error no se guarda (revisión de
      seguridad). La entrada a la app (H21) también lee BD_Calendario en cada intento: si usa
      esas fechas guardadas, que sea por pocos minutos, para no atrasar el cierre
- Opcional (revisión de seguridad): una política de seguridad de contenido en la página
  que solo permita su propio programa y pedir a Apps Script.
- [ ] deja la landing preparada en una carpeta propia (no en `dist/`, que sube clasp) con
      la dirección de la app en la landing y en `inscripcion/index.html` (H20), y copia
      también `fuentes/` (con `OFL.txt`) e `imagenes/`; falla si la dirección falta o no es
      válida
- Publicar esa carpeta en GitHub Pages y comprobar en un celular que los dos botones
  "Inscríbete" abren la app y que los de WhatsApp abren el chat de Ventas.
- Ya publicada en su dirección, compartir el enlace por WhatsApp y comprobar que aparece la
  vista previa (título, descripción e imagen). WhatsApp y Facebook guardan la primera vista
  previa que arman: no compartir el enlace antes de que la dirección responda, y si se
  compartió, renovarla con el depurador de Facebook (Sharing Debugger). Si la landing se
  publica antes en otra dirección, cambiar a la vez og:url y og:image en la página; si no,
  la vista previa puede fallar entera.

## Historia terminada: H4 Confirmar o actualizar mis datos de contacto

Como egresado reconocido, quiero confirmar o corregir mis nombres, apellidos, correo
personal y celular, para que la USMP me escriba al lugar correcto.

Criterios de aceptación:
- Dado que entra, cuando ve sus datos, entonces el correo y el celular aparecen en parte
  ocultos (por ejemplo, `e*****@example.com`), para que nadie más los vea completos.
- Dado que confirma sin cambios, entonces sigue al paso siguiente y no se escribe nada.
- Dado que cambia un dato, entonces BD_Inscripciones guarda solo los datos que cambiaron,
  con la fecha, y desde entonces la app usa el dato nuevo. (Antes decía "se actualiza en
  BD_Egresados": ver "Lo que se encontró en BD_Egresados".)
- Dado un correo o un celular con formato inválido, entonces ve un mensaje amable.
  El celular acepta 9 dígitos de Perú o un número con código de país.

Lo que se encontró en BD_Egresados (13/12, revisando solo sus fórmulas y títulos, sin leer
datos de nadie):
- BD_Egresados no tiene datos escritos a mano. Programa, ID, Año y Periodo_SAP salen de una
  fórmula que calcula y ordena a los egresados desde BD_Historial Académico. Nombres,
  apellidos, teléfono, correos y fecha de nacimiento se buscan por ID en BD_Admisión, que a
  su vez los importa del archivo de Admisión.
- Escribir encima en BD_Egresados borraría la fórmula de esa celda y, como la lista se
  reordena cuando aparece un egresado nuevo, el dato escrito quedaría en la fila de otra
  persona. Escribir en BD_Admisión rompería la importación.
- Por eso, los datos corregidos se guardan en la pestaña "Datos actualizados" de
  BD_Inscripciones y la app usa siempre el dato más reciente. Joel eligió (13/12) que
  además BD_Egresados muestre el dato corregido: cuando exista la BD_Inscripciones de la
  app publicada, se ajustan las fórmulas de BD_Egresados para que busquen primero en
  "Datos actualizados" (probado antes en la copia, y avisando a Joel antes de tocar su
  hoja). El código de la app no cambia por eso.
- La fecha de nacimiento llega a BD_Egresados como texto "dd/mm/aaaa" (BD_Admisión la
  convierte con TEXT), no como fecha. La lectura de H1 solo aceptaba fechas: con la hoja
  real, nadie podía entrar. Se corrige primero, empezando por una prueba a nivel de la app.

Decisiones técnicas (en lenguaje llano):
- Sesión: al entrar, la app entrega al navegador un código al azar y guarda en la caché
  del script, por 1 hora, a qué documento corresponde. Los pasos siguientes mandan ese
  código, nunca el documento: así nadie puede cambiar los datos de otra persona
  escribiendo su documento. Si la caché lo borra antes (puede pasar), el egresado vuelve a
  entrar. Solo recibe código quien puede inscribirse.
- Al navegador nunca llegan el documento, la fecha de nacimiento ni el correo o el celular
  completos.
- El correo y el celular se muestran ocultos y los nuevos se escriben en campos vacíos:
  dejarlos vacíos es "no cambia". Nombres y apellidos aparecen completos para corregirlos.
- La pestaña "Datos actualizados" tiene las columnas ID, Fecha, Nombres, Apellido Paterno,
  Apellido Materno, Correo personal y Teléfono. Cada confirmación con cambios agrega una
  fila; las celdas de los datos que no cambiaron quedan vacías.
- Un dato que cambia no puede quedar vacío. Quien no tiene apellido materno en
  BD_Egresados puede seguir sin él.
- Nombres y apellidos solo admiten letras (con tildes y ñ), espacios, apóstrofos, guiones y
  puntos, y el correo debe empezar con una letra o un número. Así ningún dato empieza con
  "=" y Sheets nunca lo toma como fórmula.
- El celular se guarda sin espacios ni guiones: 9 dígitos, o "+" con el código de país.
- Quien figura en dos filas (dos maestrías) tiene los mismos datos de contacto en ambas,
  porque BD_Egresados los busca por ID.
- Con el documento y la fecha de nacimiento basta para cambiar el correo y el celular:
  Joel decidió el 13/12 no pedir un código enviado al correo ya registrado (pregunta 10).

### Pruebas (en orden; "go" implementa la primera sin marcar)

Defecto de H1: la fecha de nacimiento llega como texto.
- [x] ingresarALaApp reconoce a un egresado cuya fecha de nacimiento llega como texto
      dd/mm/aaaa, como la entrega BD_Admisión
- [x] lee la fecha de nacimiento escrita como texto dd/mm/aaaa
- [x] una fecha escrita como texto con otro formato cuenta como fila sin fecha válida
      (la prueba de H1 que contaba filas sin fecha usaba "15/03/1990" en texto como fecha
      inválida; ahora usa "1990-03-15")
- [x] ingresarALaApp no deja entrar con 30/12/1899, que es como TEXT escribe una fecha de
      nacimiento vacía (hallazgo de revisor-codigo)
- [x] una fecha 30/12/1899 cuenta como fila sin fecha válida

Reglas (`src/confirmar-datos/`):
- [x] lee de BD_Egresados los apellidos, el teléfono y el correo personal de cada egresado
- [x] oculta en parte el correo y el celular al mostrarlos
- [x] si BD_Egresados no tiene su correo o su celular, los muestra vacíos, sin asteriscos
- [x] confirmar sin cambios no da ningún dato para guardar
- [x] da solo los datos que cambiaron
- [x] rechaza un correo con formato inválido con un mensaje amable
- [x] rechaza un celular que no tiene 9 dígitos ni código de país
- [x] acepta el celular con espacios, guiones o paréntesis y lo guarda sin ellos
- [x] rechaza nombres o apellidos vacíos
- [x] quien no tiene apellido materno en BD_Egresados puede confirmar sin él (vigila una
      decisión: pasa desde el inicio y falla si se rechaza todo apellido vacío)
- [x] rechaza nombres o apellidos con números o símbolos (por ejemplo, "=")
- [x] acepta nombres con tildes, ñ y apóstrofos
- [x] lee de la pestaña "Datos actualizados" el dato más reciente de cada egresado
- [x] usa los datos actualizados en lugar de los de BD_Egresados

Apps Script:
- [x] ingresar entrega a quien puede inscribirse sus datos para confirmar, con el correo y
      el celular ocultos
- [x] tras un ingreso correcto, ingresarALaApp entrega un código de sesión y los datos para
      confirmar, sin el documento ni la fecha
- [x] guarda el código en la caché del script por 1 hora, con el documento
- [x] el paquete deja al navegador llamar también a confirmarDatos
- [x] confirmarDatos sin cambios no escribe en las hojas
- [x] confirmarDatos guarda en "Datos actualizados" solo los datos que cambiaron, con el
      documento y la fecha
- [x] al volver a entrar, el egresado ve sus datos actualizados
- [x] confirmarDatos con un código vencido o inventado pide volver a ingresar y no escribe
- [x] confirmarDatos con un dato inválido responde el mensaje amable y no escribe (pasa
      desde el inicio: esa conexión se escribió con la prueba de guardar los cambios; sin
      ella, la prueba falla)
- [x] confirmarDatos rechaza datos que no son texto o son demasiado largos
- [x] ante un error inesperado, confirmarDatos registra el contexto sin datos personales y
      muestra un mensaje genérico

Página:
- [x] tras ingresar, la página muestra "Confirma tus datos" con los nombres y apellidos para
      corregir y el correo y el celular ocultos
- [x] la página envía a confirmarDatos el código de sesión y los datos del formulario
- [x] la página muestra la respuesta de confirmarDatos como texto
- [x] si la llamada a confirmarDatos falla (por ejemplo, sin conexión), muestra un mensaje
      amable y permite volver a intentar
- [x] mientras espera la respuesta de confirmarDatos, la página no vuelve a enviar
- [x] si la sesión venció, la página vuelve a mostrar el ingreso
- [x] tras un ingreso correcto, la página borra el documento y la fecha del formulario de
      ingreso (en una computadora compartida, quien llegue después no los ve; hallazgo de
      revisor-seguridad)
- [x] al mostrar "Confirma tus datos", la página empieza con el correo, el celular y el
      mensaje vacíos (no quedan los que escribió otra persona antes)
- [x] acepta el correo con espacios alrededor y lo guarda sin ellos (hallazgo de
      revisor-codigo)
- [x] un nombre con espacios de más en BD_Egresados no cuenta como cambio si el egresado
      no lo toca
- [x] el mensaje de nombres inválidos menciona también los puntos

Antes de publicar (no entra en esta historia):
- BD_Egresados tiene unas 100.000 filas con fórmulas y la app las lee todas en cada
  ingreso y en cada confirmación de datos. Medir en la copia de prueba cuánto tarda y, si
  hace falta, leer solo las columnas necesarias o guardar la lectura un rato.
- Dar formato de texto sin formato a todas las columnas de datos de "Datos actualizados"
  (ID, Nombres, apellidos, Correo personal y Teléfono). Sin él, Sheets convierte un carné
  como 001234567 en el número 1234567: sus correcciones se aplicarían a otra persona.
  Agregar una protección en el código que no escriba si esas columnas no tienen formato de
  texto, y probarlo en la copia con un carné ficticio con ceros a la izquierda (hallazgo de
  revisor-seguridad). (24/12: el formato no basta, porque `appendRow` no lo respeta; lo
  resolvió el arreglo "guardar los documentos como texto", que no depende del formato.)
- Limitar cuántas veces se pueden confirmar datos en una misma sesión (por ejemplo, 5),
  para que nadie llene la pestaña ni vuelva lenta la app (revisor-seguridad).
- Proteger la pestaña "Datos actualizados" para que solo la edite la cuenta dueña de la
  app: el dato vigente depende del orden de las filas (revisor-seguridad).
- Considerar una sesión más corta que se renueve con el uso y un botón "Salir"
  (revisor-seguridad; puede ir en una historia posterior).
- Decisión de Joel (13/12): ajustar las fórmulas de BD_Egresados para que muestren el dato
  corregido. Como "Datos actualizados" está en otro archivo y guarda solo lo que cambió,
  conviene una pestaña auxiliar en el archivo de egresados que traiga esa pestaña con
  IMPORTRANGE y calcule una vez el dato más reciente de cada ID y campo; las fórmulas de
  cada fila de BD_Egresados lo buscan ahí primero y, si no hay, en BD_Admisión. Las
  fórmulas fila por fila sobre la pestaña completa harían lenta la hoja (unas 100.000
  filas). Probar en la copia y avisar a Joel antes de cambiar la hoja real.
  (13/12: fórmulas diseñadas y probadas en dos archivos con datos ficticios, y aplicadas
  en la hoja real con aprobación de Joel, sin conectar: BD_Egresados se ve igual que
  antes. Las fórmulas, la prueba, los pasos y cómo deshacerlo están en
  `docs/bd-egresados-datos-actualizados.md`. Falta conectarla cuando exista la
  BD_Inscripciones de la app publicada: pasos 5 a 7 de ese documento.)
- Comprobar en la copia que un celular con código de país (+51...) se guarda con el signo
  "+" en "Datos actualizados". Al escribir "+51..." con la API de Sheets en una columna con
  formato de texto, Sheets lo tomó como una fórmula y mostró el número sin el "+" (13/12).
  Si `appendRow` hace lo mismo, guardar ese dato de forma que quede como texto. (24/12:
  resuelto con el arreglo "guardar los documentos como texto"; falta verlo en la copia.)

Demostración: en la copia de prueba, entrar con un egresado ficticio, cambiar su correo, ver
la fila nueva en "Datos actualizados" y, al volver a entrar, el correo nuevo oculto.

## Historia terminada: H5 Aceptar la declaración jurada

Como egresado, quiero leer la declaración jurada y marcar "Acepto", para cumplir el
requisito sin imprimir nada.

Criterios de aceptación:
- Dado que confirmó sus datos, entonces ve el texto del Anexo 3 con su nombre completo, su
  documento, su maestría, su correo electrónico y su celular.
- Dado que BD_Egresados no tiene su correo o su celular, cuando confirma sus datos sin
  escribirlos, entonces ve un mensaje amable que se los pide y no pasa a la DJ (Joel, 13/12).
- Dado que no marca "Acepto", cuando quiere seguir, entonces ve un mensaje amable y no se
  guarda nada.
- Dado que marca "Acepto", entonces BD_Inscripciones guarda la fecha y la hora de la
  aceptación, en hora de Lima.

Decisiones técnicas (en lenguaje llano):
- La DJ en pantalla copia el texto del Anexo 3 del documento del taller. Los datos del
  egresado salen de BD_Egresados con lo que corrigió en H4.
- Joel aclaró (13/12, pregunta 28) que la "Dirección" del Anexo 3 es la dirección de correo
  electrónico: la DJ dice "Correo electrónico" y lleva el correo que el egresado confirmó o
  actualizó en "Confirma tus datos". El PDF de H7 se completa con ese correo. No se pide
  una dirección postal.
- Como en H4, el documento, el correo y el celular se ven en parte ocultos (`*****000`): la
  pantalla nunca los muestra completos. El PDF de H7 los llevará completos.
- El Anexo 3 dice "Identificado con DNI Nº", pero también se inscriben personas con carné de
  extranjería o pasaporte: la versión en línea dice "identificado(a) con documento N.º". Y
  "Egresado de la Maestría con mención en" pasa a "egresado(a) de la Maestría en Solución
  de Conflictos", porque el piloto es solo para la MSC. Joel puede cambiar estos textos.
- La aceptación se guarda en la pestaña "Declaraciones juradas" de BD_Inscripciones, con
  las columnas ID y Fecha de aceptación. Cada aceptación agrega una fila. La fecha
  se guarda como fecha y hora de Sheets: el archivo BD_Inscripciones debe estar en la zona
  horaria de Lima (README).
- Al volver a entrar, el egresado vuelve a pasar por sus datos y por la DJ. Saltar los
  pasos ya hechos llega con H8, cuando la app sepa en qué paso está cada egresado.

### Pruebas (en orden; "go" implementa la primera sin marcar)

Reglas (`src/declaracion-jurada/`):
- [x] la DJ lleva el nombre completo del egresado y la Maestría en Solución de Conflictos
- [x] la DJ muestra el documento y el celular en parte ocultos
- [x] el nombre completo de quien no tiene apellido materno no lleva espacios de más
- [x] no deja continuar sin marcar "Acepto"
- [x] pide escribir la dirección cuando llega vacía (se quita: la dirección es el correo)
- [x] rechaza una dirección que empieza con un signo (se quita: la dirección es el correo)
- [x] acepta una dirección con tildes, ñ, números y signos como N.º, #, / y comas (se
      quita: la dirección es el correo)
- [x] arma la fila de "Declaraciones juradas" con el documento y la fecha (antes también la
      dirección), cada uno bajo su título
- [x] la DJ muestra el correo electrónico en parte oculto (Joel, pregunta 28; en
      confirmarDatos, el correo recién actualizado)
- [x] "Confirma tus datos" pide escribir el correo a quien no tiene uno registrado (Joel,
      13/12: correo y celular obligatorios; en `src/confirmar-datos/`)
- [x] "Confirma tus datos" pide escribir el celular a quien no tiene uno registrado

Apps Script:
- [x] el paquete deja al navegador llamar también a aceptarDeclaracion
- [x] confirmarDatos entrega los datos de la DJ, con los nombres ya corregidos
- [x] aceptarDeclaracion guarda en "Declaraciones juradas" el documento, la fecha y la hora
      de la aceptación y la dirección (se quita: la dirección es el correo)
- [x] aceptarDeclaracion sin "Acepto" responde el mensaje amable y no escribe (pasa desde
      el inicio: esa conexión se escribió con la prueba de guardar la aceptación; sin ella,
      la prueba falla)
- [x] aceptarDeclaracion con un código vencido o inventado pide volver a ingresar y no
      escribe
- [x] aceptarDeclaracion rechaza datos que no son del tipo esperado o son demasiado largos
- [x] ante un error inesperado, aceptarDeclaracion registra el contexto sin datos
      personales y muestra un mensaje genérico
- [x] aceptarDeclaracion guarda en "Declaraciones juradas" solo el documento y la fecha y
      la hora de la aceptación (quita la dirección de las reglas y de la fila;
      un dato ilegible recibe el mismo mensaje que no marcar "Acepto")
- [x] aceptarDeclaracion no escribe si en esa sesión no se confirmaron los datos, porque la
      DJ no se mostró (hallazgo de revisor-seguridad; las pruebas anteriores ahora confirman
      los datos antes de aceptar, como hace la página)
- [x] aceptar dos veces la DJ en la misma sesión guarda una sola fila (hallazgo de ambos
      revisores)
- [x] aceptarDeclaracion no escribe si BD_Inscripciones no está en hora de Lima, y lo
      registra (hallazgo de revisor-seguridad)

Página:
- [x] tras confirmar sus datos, la página muestra la DJ con el nombre, la maestría y el
      documento y el celular ocultos
- [x] la DJ de la página tiene las once declaraciones del Anexo 3 y el párrafo final
- [x] la página envía a aceptarDeclaracion el código de sesión, si marcó "Acepto" y la
      dirección (se quita: la dirección es el correo)
- [x] la DJ de la página muestra el correo electrónico en parte oculto
- [x] la página envía a aceptarDeclaracion solo el código de sesión y si marcó "Acepto"
      (quita el campo de la dirección)
- [x] la página muestra la respuesta de aceptarDeclaracion como texto
- [x] si la llamada a aceptarDeclaracion falla, muestra un mensaje amable y permite volver
      a intentar
- [x] mientras espera la respuesta de aceptarDeclaracion, la página no vuelve a enviar
- [x] si la sesión venció, la página vuelve a mostrar el ingreso
- [x] al mostrar la DJ, la página empieza con la casilla sin marcar y sin mensaje
- [x] la casilla "Acepto" se ve como casilla, no como un campo a todo el ancho
- [x] tras aceptar la DJ, la página oculta la casilla y el botón y no deja volver a enviarla
      (hallazgo de ambos revisores; las dos pruebas que enviaban después de aceptar ahora
      envían antes sin "Acepto" o reciben un error)
- [x] sin correo o celular registrado, "Confirma tus datos" dice "ninguno" y pide escribirlo

Antes de publicar (no entra en esta historia):
- Crear en BD_Inscripciones la pestaña "Declaraciones juradas" (ID, Fecha de aceptación),
  con la columna ID en texto sin formato, como en "Datos actualizados", y protegerla para
  que solo la edite la cuenta dueña de la app.
- Poner BD_Inscripciones en la zona horaria de Lima (README) y comprobar en la copia que la
  fecha de aceptación se ve en hora de Lima. Si no lo está, la app no guarda la aceptación
  y lo anota en el registro de ejecuciones.

Pendientes que dejaron las revisiones (13/12), para historias siguientes:
- (revisor-seguridad) Si el texto de la DJ cambia (pregunta 29), guardar con cada
  aceptación qué versión aceptó el egresado, por ejemplo una columna "Versión de la DJ".
- (revisor-seguridad) H7 debe armar el PDF con los datos que el egresado tenía al aceptar,
  no con los que tenga después.
- (revisor-seguridad) Tras aceptar, la DJ sigue a la vista con los datos en parte ocultos.
  Cuando llegue H6, la página pasa a "Sube tu DNI y tu firma" y la DJ se borra de la
  pantalla, pensando en las computadoras compartidas.
- Una sola aceptación por sesión se cuida desde la página y desde el servidor, pero quien
  llame a la app desde la consola del navegador aún podría sumar una fila más (dos
  llamadas a la vez, o confirmar sus datos de nuevo después de aceptar). Con H8, cuando la
  app sepa en qué paso está cada egresado, revisar que una segunda aceptación no escriba.
- (revisor-codigo, segunda pasada) Para H6: tras aceptar, el formulario de la DJ queda
  oculto y su botón desactivado, y `mostrarDeclaracion` no los vuelve a mostrar. Hoy no se
  vuelve a la DJ después de aceptar; si H6 puede volver al ingreso, agregar la prueba "tras
  aceptar y volver al ingreso, la siguiente persona ve la casilla y el botón".
- (ambos revisores, segunda pasada) Si la caché borra antes de tiempo la marca de "DJ
  mostrada" y la sesión sigue viva, el egresado ve "Primero confirma tus datos" sin forma
  de volver a ese paso: tendría que recargar. Con H8, responder como sesión vencida.
- (ambos revisores, segunda pasada) Un correo o un celular de solo espacios en
  BD_Egresados se muestra con asteriscos en lugar de "ninguno"; el servidor igual pide
  escribirlo. Que `ocultarCorreo` y `ocultarCelular` lo traten como vacío.
- (revisor-seguridad, segunda pasada) La comprobación de hora de Lima protege solo la DJ;
  "Datos actualizados" guarda su fecha sin ella. Extenderla cuando se toque H4.
- (revisores) Para leer los títulos de "Declaraciones juradas" y "Datos actualizados" la
  app lee toda la pestaña. Con unas 100 filas al año no pesa; si crecen, leer solo la
  primera fila.

Demostración: en la copia de prueba, entrar con un egresado ficticio, confirmar sus datos,
leer la DJ, intentar seguir sin marcar "Acepto", marcarlo y ver la fila nueva en
"Declaraciones juradas".

## Historia terminada: H6 Subir mi DNI y mi firma

Como egresado, quiero subir mi DNI y la imagen de mi firma, para completar mis documentos
en línea.

Criterios de aceptación:
- Dado que aceptó la DJ, entonces la DJ deja de verse y aparece "Sube tu documento de
  identidad y tu firma".
- El documento de identidad va en PDF, PNG o JPG, por ambas caras y en un solo archivo
  (Joel, pregunta 32). La firma, en PNG o JPG (hecha a mano y fotografiada, o digital).
- Cada archivo pesa como máximo 10 MB. Otros formatos o archivos vacíos se rechazan con un
  mensaje claro.
- Los archivos se guardan en la carpeta privada con un nombre interno, sin datos
  personales en el nombre.
- Puedo reemplazar un archivo mientras no confirme la preinscripción.

Decisiones técnicas (en lenguaje llano):
- La historia dice "DNI", pero también se inscriben personas con carné de extranjería o
  pasaporte: la página dice "documento de identidad (DNI, carné de extranjería o
  pasaporte)", como la DJ en línea dice "documento N.º". Joel puede cambiar el texto.
- El formato se reconoce por el contenido del archivo (sus primeros bytes), no por su
  nombre: un archivo de Word renombrado a ".pdf" no pasa. El nombre del archivo, que puede
  traer el nombre del egresado, no se envía al servidor.
- 10 MB son 10 × 1024 × 1024 bytes (10 485 760), lo que las computadoras suelen mostrar
  como "10 MB". La página revisa el tamaño antes de enviar, para no hacer esperar a quien
  sube un archivo que se va a rechazar; el servidor lo revisa todo de nuevo.
- Cada archivo va a una carpeta de Drive de la cuenta dueña de la app (propiedad del
  script `ID_CARPETA_DOCUMENTOS`), con un nombre como `firma-<código al azar>.png`. La app
  no guarda nada si la carpeta no es privada: si se compartió con "cualquier persona con el
  enlace" o con todo el dominio de USMP Virtual (a diferencia del archivo de egresados,
  pregunta 27), porque los archivos heredan ese acceso. Las personas agregadas una por una
  sí pueden verla.
- La pestaña "Documentos subidos" de BD_Inscripciones anota cada archivo: ID, Documento
  ("Documento de identidad" o "Firma"), ID del archivo (en Drive) y Fecha de subida.
- Reemplazar: subir otro archivo del mismo tipo agrega una fila (la más reciente es la que
  vale) y manda el anterior a la papelera de Drive, que lo borra a los 30 días. Así no
  quedan copias de más del documento de identidad. Mientras no exista la preinscripción
  confirmada (H8), siempre se puede reemplazar; H8 agrega el límite.
- Solo sube archivos quien aceptó la DJ en esa misma sesión, como la DJ exige haber
  confirmado los datos (pregunta 31).
- Para enviarlo, la página lee el archivo y lo manda como texto (base64). Apps Script
  acepta hasta unos 50 MB por llamada; un archivo de 10 MB ocupa unos 14 MB así.

### Pruebas (en orden; "go" implementa la primera sin marcar)

Reglas (`src/subir-documentos/`):
- [x] acepta el documento de identidad en PDF, PNG o JPG, reconociéndolo por su contenido
- [x] rechaza el documento de identidad en otro formato con un mensaje amable
- [x] acepta la firma en PNG o JPG y la rechaza en PDF
- [x] reconoce el formato con los bytes con signo que entrega Apps Script (-1 en vez de 255)
- [x] rechaza un archivo vacío
- [x] rechaza un archivo de más de 10 MB y acepta uno de 10 MB justos
- [x] nombra cada archivo sin datos personales, con lo que es y su formato
- [x] arma la fila de "Documentos subidos" con el documento, cuál es, el archivo y la fecha,
      cada uno bajo su título
- [x] encuentra el archivo vigente de un egresado: la última fila de ese documento y ese
      tipo
- [x] reconoce el documento del egresado aunque la hoja lo guarde como número (sin los
      ceros a la izquierda), como las demás pestañas

Apps Script:
- [x] el paquete deja al navegador llamar también a subirDocumento
- [x] subirDocumento guarda el archivo en la carpeta privada con un nombre sin datos
      personales
- [x] subirDocumento registra en "Documentos subidos" el documento, cuál es, el archivo y la
      fecha y la hora
- [x] subirDocumento con un archivo inválido responde el mensaje amable y no guarda nada
      (pasa desde el inicio: esa conexión se escribió con la prueba de guardar el archivo;
      sin ella, la prueba falla)
- [x] subir otro archivo del mismo tipo manda el anterior a la papelera y deja el nuevo
- [x] subirDocumento con un código vencido o inventado pide volver a ingresar y no guarda
- [x] subirDocumento no guarda si en esa sesión no se aceptó la DJ
- [x] subirDocumento rechaza datos que no son del tipo esperado o son demasiado largos, sin
      leer el archivo
- [x] ante un error inesperado, subirDocumento registra el contexto sin datos personales y
      muestra un mensaje genérico
- [x] si no se puede registrar el archivo en "Documentos subidos", lo manda a la papelera
      para no dejar en la carpeta un archivo que nadie sabe de quién es
- [x] subirDocumento no guarda si BD_Inscripciones no está en hora de Lima
- [x] subirDocumento no guarda si la carpeta no es privada, y lo registra

Página:
- [x] tras aceptar la DJ, la página deja de mostrar la DJ y muestra "Sube tu documento de
      identidad y tu firma"
- [x] la página pide el documento de identidad por ambas caras en un solo archivo
- [x] cada selector de archivos ofrece solo los formatos permitidos
- [x] la página envía a subirDocumento el código de sesión, cuál documento es y el
      contenido del archivo, sin su nombre
- [x] sin un archivo elegido, la página lo pide y no llama al servidor
- [x] un archivo de más de 10 MB se rechaza en la página, sin enviarlo
- [x] la página muestra la respuesta de subirDocumento como texto (pasa desde el inicio:
      la subida usa `enviarPaso`, el mismo envío de los pasos de H4 y H5)
- [x] si la llamada a subirDocumento falla, muestra un mensaje amable y permite volver a
      intentar (pasa desde el inicio, por `enviarPaso`)
- [x] mientras espera la respuesta de subirDocumento, la página no vuelve a enviar y avisa
      que está subiendo el archivo
- [x] si la sesión venció, la página vuelve a mostrar el ingreso
- [x] tras aceptar la DJ y volver al ingreso, la siguiente persona ve la casilla y el botón
      de la DJ (pendiente de la revisión de H5; va antes que la siguiente, que la necesita)
- [x] al mostrar "Sube tu documento de identidad y tu firma", la página empieza sin archivos
      elegidos ni mensajes

De la revisión de código y de seguridad (13/12):
- [x] si no se puede mandar a la papelera el archivo anterior, la subida igual responde que
      se recibió y lo registra sin datos personales
- [x] si la caché perdió la marca de la DJ aceptada, subirDocumento devuelve al ingreso (en
      la página la DJ ya no se ve y no habría cómo volver a ella)
- [x] subirDocumento rechaza como ilegible un contenido cuyo largo no es múltiplo de 4
- [x] cuenta las subidas de un egresado en las últimas 24 horas (regla)
- [x] subirDocumento no guarda más de 10 archivos de un egresado en 24 horas, para que
      nadie llene el Drive de la cuenta dueña, y lo registra sin datos personales
- [x] subirDocumento guarda y reemplaza con el candado del script: dos subidas a la vez no
      dejan un archivo fuera de la papelera
- [x] tras subir un archivo, la página vacía su selector (computadora compartida)
- [x] si no se puede leer el archivo elegido, la página pide elegir otro

Antes de publicar (no entra en esta historia):
- Crear la carpeta privada en el Drive de la cuenta dueña de la app, con el acceso general
  en "Restringido", y poner su ID en la propiedad `ID_CARPETA_DOCUMENTOS`. Al agregar
  Drive, Apps Script pide autorizar de nuevo la app con la cuenta dueña.
- Crear en BD_Inscripciones la pestaña "Documentos subidos" (ID, Documento, ID del
  archivo, Fecha de subida), con la columna ID en texto sin formato, y protegerla para que
  solo la edite la cuenta dueña de la app.
- En la copia de prueba, subir un archivo de 10 MB desde un celular con datos móviles y
  medir cuánto tarda; si pasa de un minuto, avisar a Joel.
- Comprobar en un iPhone que una foto tomada con la cámara (HEIC) llega como JPG y se
  acepta. Si llega como HEIC, decidir con Joel si se acepta ese formato.
- (Revisión de seguridad, 13/12) Las fotos del celular pueden traer la ubicación GPS
  (EXIF), que puede ser el domicilio. Antes de usar datos reales, quitar esos datos de las
  fotos JPG y PNG al guardarlas (regla pura sobre los bytes, con su prueba).
- (Revisión de seguridad) Quien atienda los archivos los abre en el visor de Drive, sin
  descargarlos a un lector de PDF de escritorio: un PDF válido puede traer código.
- (Revisión de seguridad) Revisar de vez en cuando que la carpeta siga privada: la app solo
  lo revisa al subir, y si alguien la comparte quedan expuestos los archivos que ya tiene.
- (Revisión de seguridad) Antes de mandar a la papelera el archivo anterior, comprobar que
  está en la carpeta de documentos (hoy confía en la pestaña, que solo edita la cuenta
  dueña).
- (H8) Un botón "Terminar" que cierre la sesión en el servidor, para que en una computadora
  compartida nadie reemplace el DNI o la firma de quien se fue sin cerrar la pestaña.
- (Para la universidad) Plazo de conservación de los DNI, las firmas y las filas de
  "Documentos subidos", y desde H22 de los correos T1 con la DJ adjunta que quedan en
  "Enviados" de la cuenta dueña; si basta la papelera de 30 días o se borran del todo; quién tiene
  acceso a la carpeta; si se avisa al egresado por correo cuando se reemplaza un archivo
  (enviar correos requiere la aprobación de Joel).

Demostración: en la copia de prueba, entrar con un egresado ficticio, confirmar sus datos,
aceptar la DJ, subir una imagen ficticia como documento de identidad y otra como firma,
intentar subir un archivo de Word, reemplazar la firma y ver en Drive y en "Documentos
subidos" los archivos con nombres sin datos personales y el anterior en la papelera.

## Historia terminada: H7 Descargar mi DJ en PDF con mi firma (holgura)

Como egresado, quiero descargar mi declaración jurada en PDF, completa y con mi firma, para
tener mi copia y que la USMP tenga el documento firmado.

Criterios de aceptación:
- El PDF tiene el texto del Anexo 3, mis datos completos (nombre, documento, maestría,
  correo y celular), la fecha ("San Isidro, 21 de diciembre de 2026") y mi firma en el lugar
  de la firma.
- Se guarda en la carpeta privada y queda anotado en BD_Inscripciones.
- Si vuelvo a entrar, puedo descargarlo otra vez, después de subir de nuevo mi firma
  (Joel, 14/12, pregunta 34).

Decisiones técnicas (en lenguaje llano):
- El PDF se arma cuando el egresado pulsa "Descargar mi declaración jurada", en el paso de
  subir sus documentos, y solo si ya subió su documento de identidad y su firma (pregunta
  31). Cada vez que lo pulsa se arma de nuevo con la firma vigente: si reemplazó la firma,
  el PDF lleva la nueva, y el PDF anterior va a la papelera, como un archivo reemplazado.
- La app escribe la DJ como una página web y Apps Script la convierte en PDF
  (`getAs('application/pdf')`), sin servicios externos ni documentos de Google intermedios.
  La firma va dentro del PDF como imagen.
- Los datos van completos (en pantalla se ven en parte ocultos). Salen de BD_Egresados con
  lo que el egresado corrigió en "Confirma tus datos" en esa misma sesión, justo antes de
  aceptar la DJ: son los datos que tenía al aceptar (pendiente de la revisión de H5).
- La fecha es el día en que se arma el PDF, en hora de Lima: es cuando la firma queda puesta
  en la DJ. La ciudad es San Isidro, como en el Anexo 3.
- Bajo la firma dice "Firma" y no "Firma Digital" como en el Anexo 3: la imagen de una firma
  no es una firma digital con certificado. Joel puede cambiar el texto.
- El texto del Anexo 3 queda en un solo lugar (`src/declaracion-jurada/anexo-3.ts`) para la
  página y el PDF: si cambia (pregunta 29), cambia en los dos.
- El PDF se guarda en la carpeta privada con un nombre sin datos personales
  (`declaracion-jurada-<código al azar>.pdf`) y se anota en "Documentos subidos" con
  Documento "Declaración jurada". Cuenta para el tope de 10 archivos en 24 horas de H6.
- La página descarga el PDF sin pasar por Drive: el servidor lo envía y el navegador lo
  guarda como `declaracion-jurada.pdf`. Los egresados no necesitan acceso a la carpeta.
- Joel decidió (13/12, preguntas 6 y 29) que el PDF va sin recuadro de huella y que la DJ
  dice "Taller Trabajo de Investigación" y "S/ 4,600", en pantalla y en el PDF.

### Pruebas (en orden; "go" implementa la primera sin marcar)

Reglas (`src/declaracion-jurada/`):
- [x] escribe la fecha en palabras: "San Isidro, 21 de diciembre de 2026", en hora de Lima
- [x] la DJ para imprimir lleva el nombre, el documento, la maestría, el correo y el celular
      completos
- [x] la DJ para imprimir lleva el título y las once declaraciones del Anexo 3, las mismas de
      la página
- [x] la DJ para imprimir termina con "Atentamente," y la fecha "San Isidro, ..."
- [x] coloca la firma en el lugar de la firma, como imagen dentro del documento
- [x] los datos del egresado no cambian el documento: "<", "&" y las comillas se escriben
      como texto
- [x] la DJ nombra el Taller Trabajo de Investigación y su precio, S/ 4,600 (Joel,
      pregunta 29; en `anexo-3.ts`, para la página y el PDF)
- [x] nombra el PDF sin datos personales y lo anota en "Documentos subidos" como
      "Declaración jurada"

Apps Script:
- [x] el paquete deja al navegador llamar también a descargarDeclaracion
- [x] descargarDeclaracion guarda el PDF en la carpeta privada y lo anota en "Documentos
      subidos"
- [x] descargarDeclaracion entrega el PDF a la página para descargarlo
- [x] descargarDeclaracion arma la DJ con la firma vigente y los datos que el egresado
      confirmó en la sesión (pasa desde el inicio: la prueba de guardar el PDF ya armaba la
      DJ así; con la primera firma en lugar de la vigente, falla)
- [x] volver a descargar manda a la papelera el PDF anterior (pasa desde el inicio: la DJ se
      guarda con el mismo reemplazo de H6)
- [x] sin documento de identidad o sin firma subidos, pide subirlos y no arma nada
- [x] descargarDeclaracion con un código vencido o inventado pide volver a ingresar
- [x] descargarDeclaracion no arma la DJ si en esa sesión no se aceptó la DJ
- [x] descargarDeclaracion rechaza datos que no son del tipo esperado, como un código
      inventado
- [x] ante un error inesperado, descargarDeclaracion registra el contexto sin datos
      personales y muestra un mensaje genérico
- [x] descargarDeclaracion no guarda si la carpeta no es privada, si BD_Inscripciones no
      está en hora de Lima o si el egresado llegó al tope de 10 archivos en 24 horas (la
      carpeta y la hora pasan desde el inicio, por el guardado de H6; el tope no: entregaba
      la DJ aunque no se hubiera guardado)
- [x] al volver a entrar, el egresado descarga su DJ con los archivos que ya había subido
      (pasa desde el inicio: la DJ se arma con los archivos de "Documentos subidos", no con
      los de la sesión). Cambió tras la revisión de seguridad: ver la pregunta 34 abajo.

Página:
- [x] en el paso de documentos hay un botón "Descargar mi declaración jurada"
- [x] la página pide la DJ a descargarDeclaracion con el código de sesión
- [x] la página descarga el PDF que recibe, como declaracion-jurada.pdf
- [x] la página muestra el mensaje de descargarDeclaracion cuando no hay PDF (pasa desde
      el inicio: los pasos muestran la respuesta del servidor igual que en H4 a H6)
- [x] si la llamada a descargarDeclaracion falla, muestra un mensaje amable y permite volver
      a intentar (pasa desde el inicio, como la anterior)
- [x] mientras espera, la página no vuelve a pedir la DJ y avisa que la está armando
- [x] si la sesión venció, la página vuelve a mostrar el ingreso (pasa desde el inicio,
      como las anteriores)
- [x] al mostrar el paso de documentos, la página empieza sin el mensaje de descarga de la
      persona anterior (computadora compartida)

Tras la revisión de código y de seguridad (14/12):
- [x] la firma no pasa del ancho del lugar de la firma (una foto de celular mide unos 4000
      píxeles de ancho, varias veces una hoja A4)
- [x] tras el tope de 10 archivos en 24 horas, descargarDeclaracion no lee la firma ni arma
      el PDF, y lo dice con un mensaje propio de la DJ
- [x] tras descargar, la página suelta el PDF de la memoria del navegador
- [x] (Joel, pregunta 34) al volver a entrar,
      descargarDeclaracion pide subir otra vez la firma y no arma la DJ. Reemplaza a la
      prueba "al volver a entrar, el egresado descarga su DJ con los archivos que ya había
      subido"
- [x] al volver a entrar y subir otra vez la firma, descarga la DJ sin subir de nuevo el
      documento de identidad (pasa desde el inicio: la marca de la sesión es solo de la
      firma)

Antes de publicar (no entra en esta historia):
- En la copia de prueba, descargar la DJ con una firma PNG y otra JPG de varios MB (y una
  foto de celular de 12 MP) y revisar que el PDF se vea bien: Apps Script convierte HTML en
  PDF con pocos estilos. Probar también la descarga en Safari del iPhone.
- En la copia de prueba, provocar un fallo al armar el PDF y revisar que el registro no
  copie datos de la DJ.
- La página de la landing que muestra la app (/inscripcion) no debe impedir descargas: si
  su iframe usa `sandbox`, debe incluir `allow-downloads`.
- (Revisión de seguridad) En una computadora compartida, la pestaña abierta deja descargar
  la DJ durante la hora que dura la sesión: el botón "Terminar" de H8 debe cerrar la sesión
  también en el servidor (borrar el código de la caché).
- (Revisión de seguridad) Antes de leer la firma, comprobar que el archivo está en la
  carpeta privada y es PNG o JPG, por si alguien edita a mano "Documentos subidos".
- (Revisión de seguridad) Exigir en el código, no solo en el README, que la columna ID de
  "Documentos subidos" esté en texto sin formato: si no, un carné "000123456" se leería
  como otro documento.
- (Revisión de seguridad) Si en otra pestaña se cambian el correo o el celular sin aceptar
  la DJ, la DJ que se descarga después lleva esos datos: guardar al aceptar los datos con
  que se mostró la DJ.

Demostración: en la copia de prueba, entrar con un egresado ficticio, confirmar sus datos,
aceptar la DJ, intentar descargarla antes de subir la firma, subir un documento y una firma
ficticios, descargar la DJ y ver el PDF con los datos y la firma, y en Drive y en
"Documentos subidos" la DJ guardada con un nombre sin datos personales. Volver a entrar,
ver que pide subir otra vez la firma, subirla y descargar la DJ otra vez.

## Historia terminada: H7b Guardar la DJ y el documento de identidad en un solo PDF

Como USMP Virtual, quiero un solo PDF por egresado con su DJ firmada y su documento de
identidad por ambas caras, para revisar y archivar su inscripción en un solo archivo.

Criterios de aceptación (Joel, 14/12):
- En la carpeta privada de Drive queda un solo PDF por egresado: la DJ firmada en la hoja 1
  y el documento de identidad por ambas caras en la hoja 2.
- Funciona con el documento en PDF, PNG o JPG, los formatos que acepta H6.
- El egresado sigue descargando solo su DJ, sin el documento (pregunta 36).

Decisiones técnicas (en lenguaje llano):
- El PDF único se arma y se guarda cada vez que el egresado descarga su DJ, como en H7: en
  lugar de guardar la DJ sola, se guarda la DJ con el documento. Se anota igual en
  "Documentos subidos" ("Declaración jurada") y el anterior va a la papelera. El documento
  de identidad sigue guardado también por separado, como lo subió el egresado.
- Para unir los dos se usa pdf-lib (licencia MIT), una librería gratuita que va dentro del
  paquete de Apps Script: Apps Script convierte HTML en PDF, pero no une PDF.
- Una foto del documento ocupa la hoja 2 completa, con margen y sin deformarse. Si el
  documento es un PDF, sus páginas se dibujan en la hoja 2 una debajo de otra, de dos en
  dos (las dos caras): así un escáner del celular que guarda cada cara en una página también
  queda en una sola hoja. Si el PDF tuviera más de dos páginas, las demás siguen en las
  hojas 3, 4..., de dos en dos, para no perder nada, hasta 10 páginas (ver los topes abajo).
- Si la DJ ocupara más de una hoja, el documento va en la hoja que sigue a la DJ. Las hojas
  del documento tienen el tamaño de las de la DJ (el que use Apps Script al convertirla).
- Si el PDF del documento no se puede leer (dañado o con contraseña), se guarda la DJ sola,
  el egresado la descarga igual y queda en el registro, sin datos personales, para que el
  equipo lo revise: el documento sigue en la carpeta tal como se subió.
- Apps Script no tiene `setTimeout`, que pdf-lib usa para no trabar el navegador: se le
  pide trabajar de una vez (sin pausas) y las pruebas corren el paquete sin `setTimeout`,
  como en Apps Script.
- `descargarDeclaracion` pasa a ser asíncrona, porque pdf-lib lo es. Apps Script termina el
  trabajo asíncrono antes de responder (procesa las tareas pendientes al vaciarse la pila);
  falta comprobar en la copia de prueba que la página recibe la respuesta (ver "Antes de
  publicar").

### Pruebas (en orden; "go" implementa la primera sin marcar)

Reglas (`src/declaracion-jurada/`):
- [x] une la DJ y el documento de identidad en PDF: primero las hojas de la DJ y después el
      documento, en una hoja del mismo tamaño que las de la DJ
- [x] el documento en PDF de dos páginas (una por cara) queda en una sola hoja
- [x] un documento en PDF de más de dos páginas sigue en las hojas siguientes, de dos en dos
- [x] pone la foto del documento en JPG en la hoja que sigue a la DJ, del mismo tamaño
- [x] pone también la foto en PNG
- [x] la foto o la página del documento entra completa en la hoja, con margen y sin
      deformarse
- [x] las dos caras van una debajo de la otra, cada una en su mitad de la hoja
- [x] une sin usar `setTimeout`, que Apps Script no tiene (con un documento de muchas
      páginas)
- [x] si el documento no se puede leer (PDF dañado o con contraseña, o una foto dañada), lo
      dice con un error propio
- [x] un PDF del documento con una página sin contenido también se avisa con el error
      propio (defecto encontrado al preparar las pruebas de Apps Script: pdf-lib copia las
      páginas recién al guardar)

Apps Script:
- [x] descargarDeclaracion guarda en la carpeta privada un solo PDF: la DJ y después el
      documento de identidad
- [x] la descarga del egresado lleva solo la DJ (Joel, pregunta 36). Reemplaza a la prueba
      de H7 "descargarDeclaracion entrega el PDF a la página para descargarlo", que pedía
      entregar el mismo PDF que queda en la carpeta
- [x] con una foto del documento, también guarda la DJ y el documento en un solo PDF (pasa
      desde el inicio: el formato ya se reconocía por los primeros bytes, como en H6; si se
      ignora el formato, falla)
- [x] si el documento no se puede unir, guarda la DJ sola, la entrega al egresado y registra
      el problema sin datos personales

Tras la revisión de código y de seguridad (14/12). La de seguridad encontró que un archivo
de 1 KB armado a propósito (un árbol de páginas que se repite, contenido muy comprimido o un
PNG que dice medir 30.000 × 30.000 píxeles) hace trabajar a pdf-lib sin fin y deja la app
sin servicio. Decisión técnica: topes antes de unir. Si el documento pasa un tope, se trata
como uno que no se puede leer: se guarda la DJ sola y el original queda en la carpeta.
Los topes cierran el trabajo sin fin, no todo el gasto de memoria: lo que queda abierto está
en "Antes de publicar" de esta historia.
- [x] (estructural antes) la prueba de `setTimeout` usa un documento de pocas páginas con
      muchas partes, porque el tope de páginas no deja usar uno de 60 (ahora también falla
      si se guarda con pausas, cosa que la de 60 páginas no notaba)
- [x] un documento en PDF de más de 10 páginas no se une: lo dice con el error propio y su
      motivo (un DNI, carné o pasaporte tiene 1 o 2)
- [x] un PDF armado a propósito con una página repetida en su árbol de páginas no se une
      (el árbol de 30 niveles de la revisión, de 2 KB, se rechaza en milisegundos)
- [x] una página del documento cuyo contenido descomprimido pasa de 2 MB no se une
- [x] una foto PNG de más de 16 megapíxeles no se une (una foto de celular de 12 MP sí)
- [x] el registro dice el motivo cuando el documento no se puede leer (por ejemplo, con
      contraseña), sin datos personales
- [x] si el documento guardado ya no es PDF, PNG ni JPG (alguien lo cambió a mano en
      Drive), guarda la DJ sola

Tras la segunda pasada de seguridad (14/12): la medida del PNG se leía solo en su primera
cabecera, pero pdf-lib usa la última, y una foto animada guarda una copia completa por cada
cuadro. Se revisan todas las cabeceras, como las lee pdf-lib.
- [x] una foto PNG que esconde una segunda cabecera con más de 16 megapíxeles no se une
- [x] una foto PNG animada no se une

Tras la segunda pasada de código (14/12): tres defensas ya escritas no tenían una prueba que
avisara si alguien las rompe sin querer (se borraba la línea y la suite seguía en verde).
Pasan desde el inicio; cada una se vio en rojo quitando un momento esa línea.
- [x] un PDF que repite una página dentro de un grupo de páginas (más adentro del árbol)
      no se une
- [x] una página con varias partes que juntas pasan de 2 MB no se une
- [x] una foto PNG con bytes de más después del cierre sí se une (pdf-lib no los lee)

Antes de publicar (no entra en esta historia):
- En la copia de prueba, comprobar que la página recibe la DJ de `descargarDeclaracion`
  ahora que es asíncrona. Si no la recibe, la salida es que la página pida la DJ en dos
  llamadas: una que arma y guarda, y otra que la entrega.
- En la copia de prueba, unir una DJ con un documento en PDF de 10 MB y con una foto de 12
  MP: medir cuánto tarda (Apps Script corta a los 6 minutos) y revisar que el paquete, más
  grande con pdf-lib, se suba bien con clasp.
- Una página del documento girada dentro del PDF (marca /Rotate, común en escaneos) queda
  de costado en la hoja 2. Se ve igual, pero conviene enderezarla en una historia aparte si
  la universidad la pide derecha.
- Requisito antes de los datos reales (revisión de seguridad): contar cada intento de
  descarga antes de armar el PDF, aunque falle, y una descarga a la vez por egresado (hoy
  el tope de 10 en 24 horas cuenta solo los archivos guardados). Motivo: los topes de esta
  historia cierran el trabajo sin fin, pero un PDF de 2 KB armado a propósito todavía puede
  pedir 1 GB de memoria al leerlo (flujos de objetos /ObjStm o /XRef, que pdf-lib
  descomprime enteros) o saltar el tope de 2 MB con un bloque comprimido escrito a mano. Si
  Apps Script corta por memoria, el intento no se cuenta y se puede repetir sin límite. No
  conviene tapar cada ruta dentro de pdf-lib: contar el intento antes las acota todas.
- pdf-lib no recibe cambios desde 2021: en cada verificación antes de un PR, correr
  `npm audit --omit=dev` y revisar que siga sin avisos.

Demostración: en la copia de prueba, subir un documento ficticio en PDF de dos páginas y
una firma, descargar la DJ y ver en Drive el PDF con la DJ en la hoja 1 y las dos caras en
la hoja 2; luego repetir con una foto del documento.

## Historia actual: H16 Mi DJ en PDF en una sola hoja, con el aspecto de los anexos

Como egresado, quiero que mi DJ en PDF se vea como los formatos de USMP Virtual y quepa en
una hoja con mi firma, para presentarla sin que la firma quede sola en otra página.

Pedido de Joel tras la prueba completa (24/12): misma estructura visual que los anexos del
documento del taller (logo de USMP Virtual, Poppins, mismo orden de párrafos), todo en una
sola hoja con la firma; se puede reducir la letra. Es el Anexo 3 (DJ de participación); el
Anexo 2 es la renuncia a la coautoría (lectura de trabajo, por confirmar con Joel). Se
conservan el texto y las correcciones ya decididas, sin huella (Joel, 14/12).

Criterios de aceptación:
- Dado que descargo mi DJ, entonces lleva el logo de USMP Virtual arriba a la derecha y el
  título centrado, como los anexos.
- Los datos van en líneas, en el orden del Anexo 3: nombre, documento, maestría, correo y
  teléfono ("Dirección" es el correo, Joel 13/12).
- Todo cabe en una hoja con la firma: letra más pequeña y la firma dentro de un recuadro
  fijo, sin deformarla.
- La letra es Poppins, la del proyecto. El PDF lo arma el convertidor de Apps Script: si no
  acepta la letra incrustada, sale en Arial, la del anexo oficial.

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] la DJ para imprimir lleva el logo arriba a la derecha, como imagen dentro del
      documento
- [x] sin logo, la DJ se arma igual, sin imagen de logo (la cubre la prueba de los
      caracteres especiales, que exige una sola imagen sin logo: falló con el logo vacío)
- [x] descargarDeclaracion pone en la DJ el logo de la propiedad ID_LOGO_CORREO
- [x] sin la propiedad ID_LOGO_CORREO, descargarDeclaracion arma la DJ sin logo y lo
      registra sin datos personales (lo cubren las dos pruebas del logo del T1: al confirmar
      también se arma la DJ, y ahora registran "la DJ salió sin el logo")
- [x] el título va centrado y en mayúsculas, como en el anexo
- [x] los datos del egresado van en líneas, en el orden del Anexo 3
- [x] "Atentamente," va a la izquierda y el lugar y la fecha a la derecha, en la misma línea
- [x] lee el ancho y el alto de una firma PNG o JPG
- [x] achica la firma para que entre en un recuadro de 200 × 70 píxeles sin deformarla
- [x] sin medidas (un archivo que no se pudo leer), la firma va con el ancho del recuadro
- [x] descargarDeclaracion pone la firma de la DJ con su medida en el recuadro
- [x] la DJ usa la letra Poppins incrustada, con Arial de respaldo, en tamaño pequeño
- [x] el logo de la DJ va a 150 píxeles de ancho, para no ocupar la hoja
- [x] el empaquetado lleva la letra Poppins a la DJ que se descarga
- [x] los cinco datos del egresado van juntos, con menos espacio entre sí que los párrafos del Anexo 3 (ley de proximidad)
- [x] la DJ cabe en una hoja aun si el conversor deja márgenes de una pulgada: letra de 8,5 puntos
      (probado en Chromium; falta verlo en la copia de prueba)

Lo que pidieron las revisiones (revisor-codigo y revisor-seguridad, 24/12):
- [x] un archivo que no es PNG ni JPG no tiene medidas
- [x] un PNG cortado antes de sus medidas no tiene medidas
- [x] un JPG con tablas antes del cuadro lee las medidas del cuadro
- [x] un JPG cortado o sin cuadro no tiene medidas
- [x] una imagen que dice medir 0 píxeles de ancho o de alto no tiene medidas
- [x] lee si una foto JPG de celular está girada (orientación EXIF de 5 a 8)
- [x] una firma girada va solo con un ancho que entra en el recuadro de pie o acostada,
      porque no se sabe si el conversor la endereza

Demostración: armar en esta computadora la DJ de una egresada ficticia con una firma alta
(foto vertical) y comprobar que el PDF tiene una sola hoja; luego, en la copia de prueba,
descargar la DJ y verla en una hoja.

## Arreglo actual: guardar los documentos como texto (prueba completa del 24/12)

En la prueba completa, el documento 00000001 quedó como el número 1 en "Datos
actualizados", "Declaraciones juradas", "Documentos subidos" y "Preinscripciones", aunque
esas columnas tenían formato de texto sin formato. `appendRow` interpreta cada valor como
si se escribiera a mano y deja la fila nueva sin ese formato. Con un DNI de 8 dígitos la
app repone los ceros al leer, pero un carné 001234567 queda 1234567, se lee como 01234567
y la app no encuentra sus pasos (o los confunde con los del DNI 01234567). También se
perdería el "+" de un celular con código de país, y un texto que empiece con "=" sería una
fórmula.

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] un egresado con carné con ceros a la izquierda confirma su preinscripción y, al
      volver a entrar, la ve confirmada (prueba a nivel de la app)
- [x] "Preinscripciones" guarda el documento 00000000 como texto, con sus ceros (la más
      pequeña; el doble de Sheets guarda como número un texto que parece número, como
      `appendRow`, salvo que empiece con apóstrofo). La cubre la prueba que ya existía de
      la boleta: con el doble fiel falló, junto con otras 16 que anotan filas, y pasan con
      el arreglo.

Arreglo: todas las filas que agrega la app pasan por `agregarFilaComoTexto`, que pone un
apóstrofo delante de cada texto. Comprobado con la API de Sheets en una hoja temporal
(24/12), que interpreta los valores como si se escribieran a mano: `00000001` queda 1 y
`'00000001` queda el texto 00000001; `+51...` queda un número y `'+51...` el texto con el
"+"; `'=1+1` queda texto, no fórmula; un apóstrofo solo deja la celda vacía. Lo mismo en
columnas con formato de texto sin formato: el apóstrofo no queda en el valor. Falta verlo
con `appendRow` en la copia de prueba cuando se suba esta versión.

Pendiente que dejó la revisión de seguridad (ya existía antes del arreglo): si alguien
escribe a mano en "Deudas" un carné con ceros a la izquierda en una columna sin formato de
texto, Sheets lo guarda como número y la app lo lee como otro documento (relleno hasta 8
dígitos). Conviene tratar un ID numérico en "Deudas" como error de configuración, como ya
se hace en "Accesos", y pedir en el README formato de texto para esa columna.

## Historia actual: H17 Ajustes de la app del egresado (prueba completa del 24/12)

Como egresado, quiero una página clara y con la marca de USMP Virtual, que me diga cuándo
está trabajando y que me deje terminar solo cuando ya no me queda nada por hacer, para
inscribirme sin dudas desde el celular o la computadora.

Joel (24/12) pidió, tras la prueba completa: "Terminar" visible solo al final y, al
pulsarlo, una pantalla de agradecimiento con un botón para volver al acceso (punto 2); un
aviso animado de "procesando" en cada botón (punto 3); y, ya preinscrito, "Actualiza tu
correo o tu celular" como un enlace pequeño arriba (punto 6). Además, el diseño con la guía
de USMP Virtual (skill `diseno-ux-usmp-virtual`): Poppins y la paleta del proyecto, una sola
acción principal por pantalla, botón principal grande y a todo el ancho, WhatsApp como algo
secundario y estados de carga y de error.

Criterios de aceptación:
- Dado un egresado que todavía tiene pasos por hacer (datos, DJ, documentos), cuando
  avanza, entonces no ve "Terminar". (Lectura del hilo, 24/12: "Terminar" aparece cuando no
  queda nada por hacer en la visita: preinscrito, con el comprobante subido o inscrito.)
- Dado un egresado preinscrito, cuando pulsa "Terminar", entonces la página cierra su
  sesión, muestra "Gracias" sin ninguno de sus datos y ofrece "Volver al inicio".
- Dado un egresado preinscrito, cuando entra, entonces ve su estado y un enlace pequeño para
  actualizar su correo o su celular; el formulario aparece solo si lo pulsa.
- Dado cualquier botón que espera al servidor, cuando se pulsa, entonces aparece un aviso
  animado de "procesando" hasta que llega la respuesta (o el aviso de sin conexión).
- En cada pantalla hay un solo botón principal (rojo de la marca); los demás son
  secundarios.

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] mientras le quedan pasos (datos, DJ y documentos), el egresado no ve "Terminar"
- [x] al confirmar la preinscripción, aparece "Terminar" (la cubre la prueba de H8 del
      botón "Terminar", que lo espera visible después de pedir el recibo)
- [x] al volver a entrar ya preinscrito, aparece "Terminar"
- [x] "Terminar" cierra la sesión y muestra una pantalla de agradecimiento sin datos del
      egresado (cambia la prueba de H8 del botón "Terminar", que volvía al ingreso)
- [x] "Volver al inicio" deja el ingreso vacío, listo para otra persona
- [x] ya preinscrito, el cambio de correo o celular es un enlace pequeño arriba y el
      formulario aparece al pulsarlo (cambia la prueba de H8 del preinscrito, que mostraba
      el formulario al entrar)
- [x] al ingresar, aparece el aviso "procesando" hasta que responde el servidor
- [x] cada paso muestra el aviso "procesando" hasta que responde el servidor, también si
      falla la conexión
- [x] cada pantalla tiene un solo botón principal
- [x] la página usa la letra Poppins incrustada y el rojo de la marca en el botón principal
      (cambia la prueba del empaquetado: la página ya no es solo ingreso.html con el Anexo 3)
- [x] WhatsApp es un enlace secundario, no un botón grande (cambia el texto que esperaba la
      prueba de H2 del botón de WhatsApp)
- [x] el aviso de "procesando" se lee sobre una tarjeta blanca, no encima del texto de la
      pantalla (visto en la demostración a 360 px)
- [x] la cabecera muestra el logo blanco de USMP Virtual sobre una franja roja, como la
      landing (guía de diseño: logo en la cabecera). Las cuatro pruebas de "texto, sin
      interpretar HTML" buscaban cualquier imagen en la página; ahora buscan la del ataque
      (`img[onerror]`), porque el logo es una imagen legítima.

De las revisiones (revisor-codigo y revisor-seguridad, 24/12; sin críticos). Las marcadas
"respaldo" cubren código que ya funciona: se verifica que fallen quitando la línea que
protegen.
- [x] (respaldo) al ingresar, el aviso de "procesando" se va también si falla la conexión
- [x] (respaldo) "Terminar" deja vacíos los campos que escribió el egresado (sus datos y la
      factura) y no deja a la vista el enlace de cambio de correo o celular
- [x] "Terminar" deja el recibo como al inicio: con boleta y sin los campos de factura a la
      vista
- [x] si la sesión vence, la página borra lo del egresado antes de volver al ingreso (quien
      entre después no ve su RUC ni su razón social)
- [x] (respaldo) un preinscrito que espera su recibo ve "Terminar" como botón principal

Quedan para después (bajo, sin datos a la vista; ver "Ordenamientos pendientes"): que
"Terminar" limpie antes de llamar a cerrarSesion, que las respuestas tardías tras
"Terminar" se descarten y que el aviso de "procesando" bloquee también el teclado.

Demostración: recorrer en Chromium a 360 px y en escritorio el ingreso, los datos, la DJ,
los documentos, la preinscripción y "Terminar"; luego, en la copia de prueba.

## Próximas historias (por prioridad)

### Para el lanzamiento del 21/12

#### H8 Confirmar mi preinscripción (historia terminada, PR #19)

Como egresado con la documentación lista, quiero elegir boleta o factura, pulsar
"Documentación lista, emitir recibo" y recibir la confirmación, para saber que el
siguiente paso es el pago.
Como asistente de pagos, quiero enterarme de cada preinscripción nueva, para emitir el
recibo a tiempo.

Criterios de aceptación (con las respuestas de Joel del 19/12):
- Antes de pulsar el botón, el egresado elige el comprobante que necesita: boleta o
  factura. Con factura escribe RUC, razón social y dirección fiscal (P11).
- El botón solo funciona con los datos confirmados, la DJ aceptada y el documento de
  identidad y la firma subidos. Si falta algo, dice qué falta.
- Al pulsarlo, el egresado queda "preinscrito" (pestaña "Preinscripciones" de
  BD_Inscripciones) y recibe el correo T1 del borrador B1 en su correo actualizado: "En un
  plazo máximo de 1 día hábil te enviaremos tu recibo de pago por S/ 4,600" (P5, P8).
- El correo no lleva la DJ adjunta (P7) y termina con "Atentamente," y el logo de USMP
  Virtual en rojo.
- Pagos recibe al momento un aviso por cada preinscripción, con el nombre y el
  comprobante elegido, sin el número de documento (P3). El correo de Pagos va en una
  propiedad del script.
- Si vuelve a entrar, ve "Tu preinscripción está confirmada: pronto recibirás tu recibo" y
  solo puede actualizar su correo y su celular: nombres, documento y firma ya no cambian
  (P6).
- Pulsar dos veces no repite la fila ni los correos.
- Al confirmar se guarda el PDF único de H7b con los archivos vigentes.

Decisiones técnicas (en lenguaje llano):
- El RUC se revisa como 11 dígitos. La razón social y la dirección fiscal se aceptan
  hasta 150 caracteres.
- El logo del correo es un archivo PNG en el Drive de la cuenta dueña, con su ID en la
  propiedad `ID_LOGO_CORREO`, y va dentro del correo (no como enlace a internet). Si falta,
  el correo sale igual, sin logo, y queda un aviso en el registro.
- Los datos del egresado que van en un correo se escriben escapados, como en el PDF de la DJ.

Pruebas:
- [x] no confirma si falta un paso y dice cuál falta
- [x] confirma la preinscripción con boleta cuando todos los pasos están completos y la
      anota en "Preinscripciones"
- [x] con factura, exige RUC de 11 dígitos, razón social y dirección fiscal, y los anota
- [x] envía el correo T1 al correo actualizado del egresado, con el nombre del taller como
      remitente (correo en memoria)
- [x] el correo T1 dice hasta qué día puede pagar y subir su comprobante, según la
      convocatoria vigente de BD_Calendario
- [x] el nombre del egresado va escapado en el HTML del correo T1
- [x] sin convocatoria vigente (inscripción cerrada), no confirma ni anota nada y dice que
      la inscripción está cerrada
- [x] el correo T1 termina con "Atentamente,", el logo de USMP Virtual y el botón de WhatsApp
- [x] sin la propiedad `ID_LOGO_CORREO`, el correo T1 sale sin logo y lo registra
- [x] avisa a Pagos que hay un recibo por emitir, con el nombre y el comprobante, sin el
      número de documento
- [x] confirmar dos veces no repite la fila ni los correos
- [x] revisa si ya está preinscrito y lo anota con el candado del script puesto, para que
      dos clics a la vez no repitan la fila
- [x] al confirmar, guarda el PDF único de H7b (DJ y documento) con los archivos vigentes,
      aunque el egresado no haya descargado su DJ (Joel, 14/12)
- [x] si el egresado llegó al tope de 10 archivos en 24 horas, no confirma (no habría PDF
      único) y le dice que vuelva a intentarlo mañana
- [x] después de confirmar la preinscripción, ya no deja reemplazar el documento de
      identidad ni la firma (criterio de H6)
- [x] al volver a entrar, ingresarALaApp dice que la preinscripción está confirmada
- [x] ya preinscrito, confirmarDatos guarda el correo y el celular nuevos, pero no cambia
      los nombres
- [x] confirmarPreinscripcion rechaza datos que no son del tipo esperado
- [x] ante un error inesperado, confirmarPreinscripcion registra el contexto sin datos
      personales y muestra un mensaje genérico
- [x] con BD_Inscripciones fuera de la hora de Lima, no anota la preinscripción (como las
      demás pestañas con fecha). Ya se cumple: el PDF único se guarda antes y revisa la zona
      horaria del mismo archivo; la prueba pasó a la primera y no se dejó.
- [x] si falla el envío de un correo, la preinscripción queda confirmada y el error se
      registra sin datos personales (Pagos la ve igual en su panel, H9)
- [x] la página ofrece boleta o factura y el botón "Documentación lista, emitir recibo"
      en el paso de documentos, debajo de la descarga (el servidor dice si falta algo)
- [x] con factura, la página pide RUC, razón social y dirección fiscal
- [x] al confirmar, la página muestra que la preinscripción está confirmada
- [x] al volver a entrar ya preinscrito, la página muestra el estado y solo el cambio de
      correo y celular
- [x] cerrarSesion borra del servidor la sesión y sus marcas (DJ y firma)
- [x] el botón "Terminar" cierra la sesión también en el servidor y vuelve al ingreso
      (pendiente de H6 y H7 para computadoras compartidas)

Pruebas que salieron de las revisiones de código y de seguridad (19/12):
- [x] la prueba de cerrarSesion sube también la firma, para que cuente la marca de la firma
- [x] la razón social y la dirección fiscal empiezan con letra o número (una que empieza
      con "=" sería una fórmula en la hoja de Pagos)
- [x] si falla un correo, el registro no guarda direcciones de correo (MailApp las pone en
      el mensaje de error)
- [x] si el logo no se puede leer de Drive, el correo sale sin logo y lo registra
- [x] si el documento o la firma cambian mientras se arma el PDF único, no confirma y pide
      volver a pulsar el botón
- [x] ya preinscrito, descargarDeclaracion entrega la DJ sin reemplazar el PDF único guardado
      al confirmar
- [x] subirDocumento revisa con el candado puesto que no esté preinscrito

Antes de publicar (no entra en esta historia):
- Crear la pestaña "Preinscripciones" en BD_Inscripciones (ID, Fecha de preinscripción,
  Comprobante, RUC, Razón social, Dirección fiscal), con la columna ID en formato texto.
- Poner las propiedades del script `CORREO_PAGOS` y `ID_LOGO_CORREO` (el logo rojo, subido
  al Drive de la cuenta dueña).
- En la copia de prueba, comprobar que la página recibe la respuesta de
  confirmarPreinscripcion, que ahora espera al PDF único (como descargarDeclaracion).
- Riesgo que queda: si el egresado cambia sus nombres en otra pestaña mientras confirma, el
  PDF único puede quedar con los nombres anteriores. La fila de "Datos actualizados" guarda
  los nuevos.
- Antes de la segunda convocatoria: hoy se puede confirmar con una convocatoria "por abrir"
  (la de BD_Calendario cuyo cierre no pasó). Con la app publicada el día de apertura no
  pasa en el piloto, pero luego hará falta una prueba: antes del inicio de inscripciones,
  no confirma.
- Preguntas para la universidad: cuánto tiempo se guardan el RUC y la razón social (un
  RUC que empieza con 10 lleva el DNI) y si el nombre del egresado puede ir en el asunto
  del aviso a Pagos.

#### H9 Emitir el recibo desde el panel de pagos (historia terminada, PR #20)

Como asistente de pagos, quiero ver a los preinscritos sin recibo y subir el recibo que
emití en SAP, para que le llegue al egresado sin escribir correos a mano.

Criterios de aceptación:
- Solo entran las cuentas autorizadas. Cualquier otra ve "Sin acceso".
- Ve a los preinscritos que esperan recibo, del más antiguo al más reciente.
- Sube el recibo (PNG, JPG o PDF) y el egresado recibe un correo con el recibo, el monto
  (S/ 4,600), la fecha límite (03/02/2027) y un botón a la app para subir su comprobante.
- Cada acción queda registrada: quién, cuándo y qué cambió.

Decisiones de Joel (19/12):
- Los dos asistentes entran con una sola cuenta compartida de Pagos, y Joel también entra
  para supervisar (P2). El registro dirá esa cuenta, no la persona (pregunta 39).
- Un solo recibo de S/ 4,600 (P9). El asistente anota el número del recibo de SAP (P12).
- Un recibo que salió mal se reemplaza mientras no haya comprobante (P13).
- El correo del recibo (borrador B2) dice que se paga en agencias bancarias, agentes, banca
  móvil o banca por internet, y adjunta el PDF de la guía de pagos de USMP Virtual, que
  Joel enviará (P10, P15).
- El panel muestra el comprobante elegido en H8 y, con factura, el RUC, la razón social y
  la dirección fiscal (P11). El 02 y el 03/02 Pagos emite los recibos en el día (P14).

Decisiones técnicas (en lenguaje llano):
- El panel es otra página de la misma app (su dirección con `?vista=pagos`). La app
  reconoce la cuenta de Google con que entra la persona, porque las cuentas de Pagos y de
  Joel son del mismo dominio que la cuenta dueña. Las cuentas autorizadas van en la
  propiedad del script `CUENTAS_DE_PAGOS`, no en el repositorio, y cada acción del panel
  vuelve a revisar la cuenta.
- Pestaña "Recibos" de BD_Inscripciones: ID, Número de recibo, ID del archivo, Fecha de
  emisión y Cuenta. Una fila por recibo subido; el vigente es el último. Esa fila es el
  registro de quién subió el recibo y cuándo.
- El recibo va a la carpeta privada con un nombre sin datos personales. No cuenta para el
  tope de 10 archivos del egresado.
- La guía de pagos es un PDF en el Drive de la cuenta dueña, con su ID en la propiedad
  `ID_GUIA_DE_PAGOS`. El botón "Subir mi comprobante" lleva a la dirección de la app
  (propiedad `URL_DE_LA_APP`).

Pruebas:
- [x] no deja entrar a una cuenta no autorizada
- [x] lista solo a los preinscritos sin recibo, del más antiguo al más reciente
- [x] muestra el comprobante elegido y, con factura, sus datos
- [x] al subir el recibo, el egresado pasa a "recibo emitido"
- [x] subirRecibo no deja a una cuenta no autorizada
- [x] subirRecibo rechaza datos que no son del tipo esperado y un egresado que no está
      preinscrito
- [x] exige el número del recibo de SAP
- [x] envía el recibo al egresado con el monto, la fecha límite, el botón para subir el
      comprobante y la guía de pagos adjunta
- [x] sin la guía de pagos (falta `ID_GUIA_DE_PAGOS`), el correo sale sin ella y lo registra
- [x] si el correo del recibo no sale, el panel lo dice y el error se registra sin datos
      personales
- [x] rechaza un recibo en un formato no permitido
- [x] reemplazar el recibo, sin comprobante subido, envía el nuevo con la nota "Este recibo
      reemplaza al anterior"
- [x] registra quién subió el recibo y cuándo
- [x] la dirección de la app con `?vista=pagos` abre la página del panel
- [x] la página del panel muestra "Sin acceso" a una cuenta no autorizada
- [x] la página del panel lista a los pendientes y sube el recibo con su número
- [x] la página del panel muestra los datos como texto, aunque traigan etiquetas HTML
- [x] sin número o sin archivo, la página lo pide y no llama al servidor
- [x] mientras sube un recibo, su botón queda desactivado (sin dos correos por un doble clic)
- [x] si el servidor falla, la página del panel lo dice (al abrir y al subir un recibo, y
      el botón vuelve a funcionar)
- [x] si no puede leer el archivo del recibo, la página lo dice y el botón vuelve a funcionar
- [x] el panel también lista a quienes ya tienen recibo, para reemplazarlo (P13), con el
      número del recibo vigente (H10 quitará de esa lista a quien ya subió su comprobante)
- [x] la página del panel muestra a quienes ya tienen recibo, con el número vigente, y deja
      reemplazarlo
- [x] tras emitir el recibo, el egresado pasa a "Con recibo emitido" con el mensaje a la vista

Pruebas que pidieron las revisiones de código y de seguridad (19/12):
- [x] sin la propiedad `CUENTAS_DE_PAGOS`, o con una coma de más, una cuenta vacía no entra
- [x] reconoce la cuenta aunque la propiedad traiga mayúsculas o espacios
- [x] si a la pestaña Recibos le falta una columna, no guarda el recibo ni envía el correo
- [x] rechaza un número de recibo que no empieza con letra o número (la hoja lo tomaría
      como fórmula)
- [x] subirRecibo revisa y anota el recibo con el candado puesto
- [x] si otro asistente subió un recibo después de abrir el panel, no sube el nuevo y pide
      recargar
- [x] la página envía con el recibo el número vigente que estaba viendo (vacío si estaba
      pendiente)
- [x] si la guía de pagos no se puede leer de Drive, el correo sale sin ella y lo registra

Antes de publicar (no entra en esta historia):
- Crear la pestaña "Recibos" en BD_Inscripciones (ID, Número de recibo, ID del archivo,
  Fecha de emisión, Cuenta), con las columnas ID y Número de recibo en formato texto.
- Poner las propiedades del script `CUENTAS_DE_PAGOS` (pagos@ y la cuenta de Joel,
  separadas por comas), `URL_DE_LA_APP` y `ID_GUIA_DE_PAGOS` (cuando Joel envíe la guía).
- En la copia de prueba, comprobar que el panel reconoce la cuenta de Pagos. La app está
  publicada para "cualquiera, incluso anónimo" (los egresados entran sin cuenta de
  Google), y con ese acceso Google podría no entregar la cuenta de quien entra. Si el
  panel dice "Sin acceso" a pagos@, plan B: una segunda implementación del mismo proyecto,
  solo para usuarios de usmpvirtual.edu.pe, y el panel en esa dirección.
- Probar en la copia de prueba que el correo del recibo llega con el PDF y la guía
  adjuntos y que el botón "Subir mi comprobante" abre la app.
- La cuenta dueña que despliega la app debe ser de usmpvirtual.edu.pe: con otra, Google no
  entrega la cuenta de Pagos y el panel siempre dice "Sin acceso". Al desplegar, la cuenta
  dueña vuelve a autorizar la app (el panel pide ver el correo de quien entra).
- Pagos abre el panel en un perfil del navegador solo con pagos@: con varias cuentas
  abiertas, Apps Script puede tomar otra. Incluirlo en la prueba de la copia.
- Antes de contar con el plan B de arriba, comprobar que dos implementaciones del mismo
  proyecto pueden tener distinto acceso. La revisión de la cuenta en el servidor se queda.
- Pendiente técnico (bajo, revisión del 19/12): una fila de Preinscripciones con la fecha
  borrada a mano deja el panel sin abrir; conviene saltarla y avisar en el registro. Y el
  campo del número de recibo del panel no limita a 30 caracteres (el servidor responde un
  mensaje que confunde).
- Preguntas para la universidad: cuánto tiempo se guardan los recibos (los reemplazados no
  se borran) y la columna Cuenta de Recibos; si puede exigir verificación en dos pasos en
  pagos@ (quien entre con esa cuenta ve a todos los preinscritos y envía recibos).

#### H9b Avisar al egresado de una deuda encontrada al revisar SAP (historia terminada, PR #22)

Como asistente de pagos, quiero marcar que un preinscrito tiene deuda y subir la captura de
SAP, para que el egresado sepa qué debe y a quién consultar, sin escribir el correo a mano.

Criterios de aceptación (Joel, 11/12):
- Antes de emitir el recibo, el asistente revisa la deuda en SAP. Si la encuentra, marca
  "con deuda" desde la lista de preinscritos y sube la captura de la deuda (PNG, JPG o
  PDF). Sin captura no se puede marcar.
- El egresado recibe un correo desde la cuenta de la app con la captura y el correo
  pagos@usmpvirtual.edu.pe para consultar el concepto, la mora y otros detalles.
- La preinscripción queda detenida "con deuda" y sale de la lista de pendientes de recibo.
  Si el egresado vuelve a entrar, ve el mismo aviso de deuda de H2.
- La captura se guarda en la carpeta privada, como los demás archivos.
- Queda registrado quién marcó la deuda y cuándo.
- (Joel, 19/12, P16) Si el egresado regulariza su deuda antes del 03/02, avisa a Pagos; el
  asistente lo marca "sin deuda" y vuelve a la lista de pendientes de recibo. El correo es
  el borrador B3 (P18). Ventas lo ve en el resumen de H13, sin monto ni captura (P17).

Decisiones técnicas (en lenguaje llano, 19/12):
- El panel escribe en la misma pestaña Deudas de H2, que suma las columnas ID de la
  captura, Fecha y Cuenta: una fila por cada marca ("con deuda" o "sin deuda"). Vale la
  última marca de cada egresado, y las filas son el registro de quién marcó y cuándo.
- Se marca "con deuda" solo a un preinscrito sin recibo (los criterios dicen "antes de
  emitir el recibo"). La captura va a la carpeta privada con un nombre sin datos
  personales (deuda-<código>), y no cuenta para el tope de 10 archivos del egresado.
- Como el recibo: "deuda avisada" quiere decir que el correo salió. Si no sale, la captura
  va a la papelera y no se anota la marca. Con el candado del script, para que no se
  crucen una marca de deuda y un recibo del mismo egresado.
- El correo es el borrador B3 (asunto "Tu preinscripción está en pausa"), con la captura
  adjunta, "Atentamente," y el logo. Al marcar "sin deuda" no sale correo: el siguiente es
  el del recibo.

Pruebas:
- [x] en la pestaña Deudas, la última marca de cada egresado es la que vale
- [x] marcarDeuda no deja a una cuenta no autorizada
- [x] no deja marcar "con deuda" sin subir la captura
- [x] rechaza una captura en un formato no permitido (o que no se puede leer)
- [x] solo marca "con deuda" a un preinscrito sin recibo
- [x] envía al egresado un correo con la captura y el correo pagos@usmpvirtual.edu.pe
- [x] el egresado con deuda sale de la lista de pendientes de recibo y pasa a "Con deuda"
- [x] al volver a entrar, el egresado ve el aviso de deuda
- [x] registra quién marcó la deuda y cuándo
- [x] si el correo de la deuda no sale, el panel lo dice y no anota la marca
- [x] marca la deuda con el candado puesto (no se cruza con un recibo del mismo egresado)
- [x] subirRecibo no emite el recibo a quien quedó con deuda (aunque el panel se abriera
      antes de la marca)
- [x] marcar "sin deuda" a quien regularizó lo devuelve a la lista de pendientes de recibo
- [x] marcarSinDeuda no deja a una cuenta no autorizada
- [x] solo marca "sin deuda" a quien tiene la deuda marcada (y rechaza datos manipulados)
- [x] la página del panel deja marcar "con deuda" con la captura desde la lista de pendientes
- [x] sin captura, la página la pide y no llama al servidor; mientras marca, el botón queda
      desactivado
- [x] si el servidor o la lectura del archivo fallan al marcar, la página lo dice y el botón
      vuelve a funcionar
- [x] la página del panel lista a los egresados con deuda y deja marcarlos "sin deuda"
- [x] tras marcar "con deuda" o "sin deuda", el egresado cambia de lista con el mensaje a la vista
- [x] mientras marca "sin deuda", el botón queda desactivado, y si el servidor falla la página
      lo dice
- [x] (revisión) si a la pestaña Deudas le faltan las columnas de H9b, no envía el aviso ni
      guarda la captura
- [x] (revisión) no vuelve a avisar a quien ya tiene la deuda marcada (otro asistente la
      marcó mientras tanto)
- [x] (revisión) marcarSinDeuda revisa y anota la marca con el candado puesto

Antes de publicar (no entra en esta historia):
- Agregar a la pestaña Deudas de BD_Inscripciones las columnas "ID de la captura", "Fecha"
  y "Cuenta" (hoy tiene solo ID y Deuda), sin quitar la lista desplegable de "Deuda". Poner
  la columna ID en formato "Texto sin formato", como en Recibos y Preinscripciones. Sin
  esas columnas el panel no marca deudas (avisa el error y no envía el correo).
- Proteger la pestaña Deudas para que solo la editen Pagos y la cuenta dueña, y pedir a
  Pagos que no la ordene ni cambie filas viejas (para revisarla, vistas de filtro): vale la
  última marca de cada egresado según el orden de las filas. Lo mismo para Recibos.
- En la copia de prueba: marcar "con deuda" a un preinscrito ficticio, ver el correo B3 con
  la captura, entrar como ese egresado y ver el aviso de H2, marcarlo "sin deuda" y emitirle
  el recibo.
- Pedir a los asistentes que recorten la captura de SAP para que muestre solo la deuda de
  ese egresado: se envía tal cual a su correo personal.
- Pendiente técnico (bajo, revisión del 20/12): si alguien marca a mano "con deuda" en la
  hoja a quien ya tiene recibo, el panel lo sigue mostrando en "Con recibo emitido" y al
  reemplazar el recibo responde que "aparece en 'Con deuda'", donde no está. Desde el panel
  no se llega a ese caso.
- Preguntas para la universidad: ver la 43.

#### H10 Subir mi comprobante de pago (historia terminada)

Como egresado con recibo, quiero subir mi comprobante de pago desde la app, para que
validen mi pago sin mandar correos.

Criterios de aceptación:
- Al entrar con mi documento, veo "Sube tu comprobante" si ya tengo recibo.
- Acepta una captura PNG o JPG de la transacción exitosa, de hasta 10 MB (Joel, 19/12,
  P10). Solo el archivo, sin otros datos del pago (P19).
- Mi estado pasa a "comprobante en revisión", la app me dice que Pagos lo valida en un
  plazo máximo de 1 día hábil (P20) y el asistente de pagos recibe un aviso al momento (P3).
- Sin recibo no puedo subir comprobante.
- (P13) Con el comprobante subido, Pagos ya no reemplaza el recibo.

Decisiones técnicas (en lenguaje llano, 20/12):
- En el código se llama "comprobante de pago" (la captura del pago) para no confundirlo
  con el comprobante boleta o factura de H8.
- El comprobante se guarda en la carpeta privada con un nombre sin datos personales
  (comprobante-<código>) y se anota en una pestaña nueva, "Comprobantes de pago", de
  BD_Inscripciones: ID, Número de recibo (el vigente al subirlo), ID del archivo y Fecha de
  subida. "En revisión" = tiene comprobante y Pagos aún no lo valida (H11).
- Mientras está en revisión no se sube otro: si se equivocó de captura, escribe por
  WhatsApp. H11 vuelve a abrir la subida cuando Pagos lo marca "no válido" (pregunta 44).
- El aviso a Pagos va a CORREO_PAGOS, como el de H8, con el nombre, el número de recibo y
  el botón al panel. Si no sale, el comprobante igual queda subido (Pagos lo ve en el
  panel) y el error se registra.
- Con el candado del script, como el recibo: un recibo nuevo y un comprobante del mismo
  egresado no se cruzan.

Pruebas:
- [x] al entrar, quien ya tiene recibo recibe la opción de subir su comprobante, y quien no
      tiene recibo no
- [x] subirComprobanteDePago pide una sesión vigente
- [x] subirComprobanteDePago rechaza datos manipulados (sesión o contenido que no son texto
      corto o base64)
- [x] sin recibo no deja subir el comprobante
- [x] acepta el comprobante en PNG o JPG y rechaza otros formatos, también PDF
- [x] guarda el comprobante en la carpeta privada, lo anota con el número de recibo y
      responde que Pagos lo valida en un plazo máximo de 1 día hábil
- [x] avisa a Pagos con el nombre, el número de recibo y el botón al panel
- [x] si el aviso a Pagos no sale, el comprobante queda subido y el error se registra sin
      datos personales
- [x] al volver a entrar con el comprobante en revisión, lo dice y no ofrece subir otro
- [x] no acepta un segundo comprobante mientras el primero está en revisión, aunque lleguen
      a la vez (candado)
- [x] si a la pestaña "Comprobantes de pago" le falta una columna, no guarda la captura ni
      avisa a Pagos
- [x] el panel lista aparte a quien tiene su comprobante en revisión, sin ofrecer reemplazar
      su recibo (P13)
- [x] subirRecibo no reemplaza el recibo de quien ya subió su comprobante
- [x] el comprobante se anota con el número del recibo vigente al tomar el candado (si Pagos
      lo reemplazó mientras subía, el nuevo)
- [x] la página del panel muestra la lista "Comprobante en revisión", con el número del
      recibo y sin el formulario para reemplazarlo
- [x] la página muestra "Sube tu comprobante de pago" solo a quien tiene recibo
- [x] la página sube la captura y muestra el mensaje; sin archivo o con más de 10 MB lo
      dice sin llamar al servidor
- [x] ya subido, la página oculta el formulario y deja el mensaje
- [x] al entrar, la sección del comprobante no muestra el archivo, el mensaje ni el
      formulario oculto de quien usó la página antes (computadora compartida)

Pruebas que pidieron las revisiones de código y de seguridad (20/12):
- [x] sube el comprobante con un código de sesión del largo real (36 caracteres, como
      Utilities.getUuid)
- [x] si algo falla en el servidor, responde un mensaje amable (no "revisa tu conexión") y
      registra el error sin datos personales
- [x] si no se puede anotar la fila, la captura va a la papelera
- [x] con el comprobante ya en revisión, responde sin leer el archivo ni tomar el candado
- [x] aplica los cambios de la hoja antes de soltar el candado (SpreadsheetApp.flush), en
      todos los pasos con candado
- [x] sin la dirección del panel de pagos, no guarda la captura

Antes de publicar (no entra en esta historia):
- Crear en BD_Inscripciones la pestaña "Comprobantes de pago" con las columnas ID, Número
  de recibo, ID del archivo y Fecha de subida, ANTES de subir esta versión: sin ella, los
  preinscritos no pueden entrar y el panel no abre. Poner ID y Número de recibo en formato
  "Texto sin formato", como en Recibos.
- Protegerla como Recibos y Deudas: solo la editan Pagos y la cuenta dueña, sin ordenarla.
- Poner la propiedad del script URL_DEL_PANEL_DE_PAGOS con la dirección del panel (la de
  la app con `?vista=pagos`). Sin ella la app no guarda la captura y lo registra.
- En la copia de prueba: emitir un recibo a un preinscrito ficticio, entrar como ese
  egresado, subir una captura ficticia, ver el aviso en el correo de Pagos con el botón al
  panel y ver al egresado en la lista "Comprobante en revisión".
- Cuando H11 muestre las capturas en el panel, abrirlas solo como imagen (`<img>` o la
  vista previa de Drive), nunca como página ni descarga directa (revisión de seguridad).
- Preguntas para la universidad: ver la 45.

#### H11 Validar el comprobante (terminada: PR #24 y un PR aparte con los accesos a Canvas)

Como asistente de pagos, quiero marcar un comprobante como válido o no válido, para que el
egresado quede inscrito o sepa qué corregir.

Criterios de aceptación:
- Ve los comprobantes en revisión, del más antiguo al más reciente, con enlace al archivo.
- Válido: el egresado queda "inscrito" en BD_Inscripciones y recibe el correo T3 con los
  próximos pasos.
- No válido: escribe el motivo y el egresado recibe un correo con el motivo y el botón para
  subir otro comprobante. Puede repetirse las veces que haga falta.
- Cada acción queda registrada: quién, cuándo y qué resultado.

Decisiones de Joel (19/12):
- Motivos de "no válido", de una lista: monto incompleto, pago no encontrado en SAP,
  archivo ilegible, no corresponde al recibo, y "Otro" con texto libre (P21). Correo B4.
- El correo T3 (borrador B5) lleva los accesos a Canvas (P23). También dice: "Recibirás tu
  comprobante de pago como máximo en 1 día hábil, desde el correo pagos@usmpvirtual.edu.pe"
  (P11).
- Registros Académicos no recibe un aviso por cada inscrito: le basta el reporte de E2 (P24).
- El correo T3 dice cómo se forman los grupos: los arma la coordinación o el docente en la
  primera semana (P43).

Decisiones de Joel (20/12, pregunta 38):
- El enlace de Canvas es el mismo para todo el piloto (Maestría en Solución de Conflictos):
  https://usmp.instructure.com.
- No hay pestaña "LMS". Joel crea la pestaña "Accesos" en Egresados | USMP Virtual (el
  mismo archivo de BD_Egresados) y sube ahí el usuario y la contraseña de Canvas de cada
  egresado, antes de que Pagos valide su pago, con las columnas ID (DNI, carné de extranjería o pasaporte), Apellido
  Paterno, Apellido Materno, Nombres, Mes y Año (los dos del inicio del taller), Usuario y
  Contraseña. El T3 lleva el usuario y la contraseña de su fila.
- Si el egresado aún no tiene su fila en "Accesos", el panel no deja validarlo y avisa que
  faltan sus accesos a Canvas: Pagos lo valida cuando Joel los sube. Así todo T3 lleva
  usuario y contraseña (pregunta 49).

Decisiones técnicas (en lenguaje llano, 20/12):
- Cada revisión se anota en una pestaña nueva de BD_Inscripciones, "Validaciones de pago",
  como registro: ID, ID del archivo (la captura revisada, el mismo de "Comprobantes de
  pago"), Resultado ("válido" o "no válido"), Motivo, Fecha y Cuenta. Nada se borra ni se
  sobrescribe. "Inscrito" = su captura revisada como "válido". "En revisión" = su última
  captura todavía no tiene revisión.
- El asistente ve la captura con el botón "Ver captura": el servidor la lee y la página la
  muestra como imagen. Así Pagos no necesita acceso a la carpeta privada, que también
  guarda los DNI y las firmas.
- Como el recibo y la deuda: el correo sale antes de anotar la revisión. Si no sale, no se
  anota y el panel pide intentarlo de nuevo. La página envía el ID de la captura que el
  asistente vio: si otro asistente ya la revisó, o el egresado subió otra, no se marca.
- Con el candado del script, como las demás acciones del panel.
- La app lee "Accesos" del archivo de la propiedad ID_ACCESOS_A_CANVAS y busca la fila
  por el ID. Usa solo ID, Usuario y Contraseña; las demás columnas son para quien la llena.
  Si el egresado tiene varias filas, vale la última, como en los demás registros. Para las
  convocatorias siguientes (E5), buscar además por el mes y el año del inicio.
- La contraseña nunca va al registro de ejecuciones ni a la respuesta del panel: solo al
  correo del egresado.
- Revisiones (20/12): una fila con el Usuario o la Contraseña vacíos cuenta como "sin
  accesos" (si no, el T3 saldría vacío y ya no se podría reenviar). Un ID con formato de
  número en "Accesos" es un error de configuración: pierde los ceros y podría coincidir con
  otro documento, y le llegaría a alguien la contraseña de otra persona. Un Usuario o una
  Contraseña que no es texto (un número o una fecha) también: Sheets lo deformaría.
- Dónde va "Accesos": en Egresados | USMP Virtual (Joel, 20/12, pregunta 50). La app la
  lee del archivo de la propiedad ID_ACCESOS_A_CANVAS, que lleva el mismo ID que
  ID_BD_EGRESADOS. Se deja como propiedad aparte porque ya está probada y permite moverla a
  otro archivo sin tocar el código.

Pruebas:
- [x] el panel lista los comprobantes en revisión del más antiguo al más reciente, con la
      fecha de subida
- [x] verComprobanteDePago devuelve la captura en revisión, solo a una cuenta de Pagos
- [x] verComprobanteDePago rechaza datos manipulados y, si la captura ya no está en revisión,
      lo dice
- [x] verComprobanteDePago solo entrega imágenes PNG o JPG (si la hoja apunta a otro
      archivo, no lo entrega)
- [x] verComprobanteDePago no entrega una captura que Pagos ya revisó
- [x] marcar válido no deja a una cuenta no autorizada, ni con datos manipulados
- [x] marcar válido acepta un ID de Drive del largo real (44 caracteres; el doble usa
      ID más cortos)
- [x] marcar válido deja al egresado inscrito: anota quién, cuándo y el resultado
- [x] el inscrito sale de "en revisión" y el panel lo lista en "Inscritos"
- [x] marcar válido envía el correo T3 con los próximos pasos (inicio del taller, grupos y
      el comprobante boleta o factura en 1 día hábil desde Pagos)
- [x] si el correo T3 no sale, no lo anota y el panel lo dice
- [x] marcar válido después del cierre (el 04/02 o más tarde, P38) envía el T3 con el inicio
      del taller de la convocatoria del egresado (hoy falla: después del cierre no hay
      convocatoria vigente)
- [x] si otro asistente ya revisó esa captura, o el egresado subió otra, no la marca y pide
      recargar (candado)
- [x] si a la pestaña "Validaciones de pago" le falta una columna, no envía el correo
- [x] subirRecibo no reemplaza el recibo de un inscrito
- [x] al volver a entrar, el inscrito ve que su inscripción está completa y no puede subir
      otro comprobante
- [x] marcar no válido exige un motivo de la lista, y texto si es "Otro" (no deja a una
      cuenta no autorizada)
- [x] marcar no válido avisa al egresado con el motivo y el botón para subir otro comprobante
- [x] después de uno no válido, el egresado ve el motivo al entrar y puede subir otro, que
      vuelve a "en revisión"
- [x] subirComprobanteDePago no acepta otra captura de un inscrito (aunque la página lo
      intente)
- [x] después de uno no válido, Pagos puede reemplazar el recibo desde "Con recibo emitido"
      (por ejemplo, si no correspondía; Joel lo confirmó el 20/12, pregunta 46)
- [x] la página del panel muestra "Ver captura" y la captura como imagen
- [x] si la captura no se puede ver (ya revisada, no es una imagen o sin conexión), la
      página lo dice
- [x] la página del panel muestra la fecha de subida en "Comprobante en revisión"
- [x] el panel envía con cada captura en revisión su ID, para que la página lo devuelva al
      marcarla
- [x] la página del panel deja marcar válida la captura que vio el asistente
- [x] mientras marca válido, el botón queda desactivado, y si el servidor falla la página lo
      dice
- [x] si no pudo marcarla (por ejemplo, el correo no salió), el botón vuelve a funcionar
- [x] la página del panel deja marcar no válido con la lista de motivos (y el texto de "Otro")
- [x] mientras marca no válido, el botón queda desactivado; si no pudo o el servidor falla,
      la página lo dice y el botón vuelve a funcionar
- [x] la página del panel lista a los inscritos, sin formulario
- [x] tras marcar válido o no válido, el egresado cambia de lista con el mensaje a la vista
- [x] el correo T3 lleva el enlace de Canvas, https://usmp.instructure.com (pregunta 38)
- [x] el correo T3 lleva el usuario y la contraseña de Canvas de la fila del egresado en
      "Accesos"
- [x] si el egresado tiene varias filas en "Accesos", el T3 lleva la última
- [x] la contraseña va escapada en el HTML del correo (puede traer < o &)
- [x] si a "Accesos" le falta una columna, no envía el correo, no anota la revisión y el
      panel responde el mensaje amable
- [x] si el egresado no tiene fila en "Accesos", no lo marca válido y el panel dice que
      faltan sus accesos a Canvas (Joel, 20/12, pregunta 49)

Pruebas que pidieron las revisiones de código y de seguridad (20/12):
- [x] verComprobanteDePago solo entrega archivos que guardó la subida (nombre
      "comprobante-"): no un DNI ni una firma de la carpeta privada
- [x] verComprobanteDePago solo entrega archivos de la carpeta privada
- [x] subirComprobanteDePago vuelve a revisar, con el candado puesto, que el egresado no
      quedó inscrito mientras tanto
- [x] si al marcar falta un dato de configuración (propiedad, preinscripción o
      convocatoria), responde un mensaje amable y registra el error sin datos personales
- [x] al ver la captura después de un fallo, la página quita el aviso de error

Pruebas que pidieron las revisiones de los accesos a Canvas (20/12):
- [x] si la fila del egresado en "Accesos" tiene vacío el Usuario, no lo marca válido y el
      panel dice que faltan sus accesos
- [x] lo mismo si tiene vacía la Contraseña
- [x] si la columna ID de "Accesos" tiene un número en lugar de texto, no marca válido y
      registra que la columna va en texto sin formato, sin el número
- [x] si el Usuario o la Contraseña del egresado no es texto (un número o una fecha), no
      marca válido y registra que esas columnas van en texto sin formato
- [x] el registro de ejecuciones nunca lleva el usuario ni la contraseña, ni cuando el T3
      sale ni cuando falla
- [x] "Accesos" se lee del archivo de la propiedad ID_ACCESOS_A_CANVAS, no del ID de
      BD_Egresados (con la pregunta 50, las dos propiedades llevan el mismo ID)

Antes de publicar (no entra en esta historia):
- Crear en BD_Inscripciones la pestaña "Validaciones de pago" con las columnas ID, ID del
  archivo, Resultado, Motivo, Fecha y Cuenta, ANTES de subir esta versión: sin ella nadie
  entra a la app y el panel no abre. ID e ID del archivo en "Texto sin formato".
- Protegerla, y también "Comprobantes de pago", para que solo las edite la cuenta dueña: la
  app escribe con esa cuenta y Pagos no necesita editarlas. Nadie las ordena ni las corrige
  a mano: el registro vale por el orden de sus filas, y una fila "válido" escrita a mano
  inscribiría a alguien sin el correo T3 (revisión de seguridad).
- Pedirle a Pagos que en el texto de "Otro" no escriba datos personales ni bancarios: el
  egresado lo lee y queda en la hoja.
- Joel crea en Egresados | USMP Virtual (pregunta 50) la pestaña "Accesos" con las columnas
  ID, Apellido Paterno, Apellido Materno, Nombres, Mes, Año, Usuario y Contraseña, ANTES de
  subir esta versión, y se pone el ID de ese archivo (el mismo de ID_BD_EGRESADOS) en la
  propiedad ID_ACCESOS_A_CANVAS. ID, Usuario y Contraseña en "Texto sin formato". Una fila
  de corrección se llena completa.
- Sheets comparte el archivo entero: quien pueda abrir Egresados | USMP Virtual ve todas las
  contraseñas, aunque la pestaña esté protegida u oculta, y los editores las ven en el
  historial de versiones aunque se borren. El 20/12 ese archivo lo podía abrir como lector
  todo el dominio usmpvirtual.edu.pe (pregunta 27): se le avisó a Joel al anotar la
  pregunta 50. Quitar el acceso por enlace y desactivar la descarga y la copia para lectores.
- Para la universidad (pregunta 40): que Canvas pida cambiar la contraseña en el primer
  ingreso, y cuánto tiempo se guardan las contraseñas en la hoja. La contraseña queda en el
  buzón del egresado y en "Enviados" de la cuenta dueña (comprobarlo en la copia).
- Riesgo que queda (revisión de seguridad): el T3 va al correo personal, que un preinscrito
  puede cambiar con su documento y su fecha de nacimiento; quien conozca esos dos datos
  podría recibir los accesos (pregunta 51). Y si el correo sale pero falla la fila, Pagos
  reintenta y sale un segundo T3 a la misma persona.
- En la copia de prueba: con un egresado ficticio y su captura en revisión, ver la captura,
  marcarla no válida (llega el correo B4, al entrar ve el motivo y sube otra), y marcar la
  nueva válida (llega el T3, pasa a "Inscritos" y al entrar ve que está inscrito).
- Preguntas abiertas de esta historia: 40, 45, 47, 48, 51 y 52 (la 38, la 46, la 49 y la
  50 las respondió Joel el 20/12).

### Después del 21/12 (cada una antes de la fecha en que hace falta)

#### H12 Recordatorio T2.1 a los 3 días (historia terminada; hace falta desde el 31/12)

Como egresado preinscrito que aún no paga, quiero un recordatorio a los 3 días, para no
olvidarme de pagar.

Con la apertura del lunes 28/12, el primer recordatorio puede tocar el jueves 31/12.

Criterios de aceptación:
- Cada mañana, entre las 8 y las 9 de Lima, sale T2.1 a quien cumple 3 días de preinscrito,
  ya tiene recibo y no subió comprobante.
- Sale una sola vez por egresado.
- Desde el 02/02/2027 ya no sale: lo cubren T2.2 y T2.3.
- (Joel, 19/12) Si a los 3 días aún no tenía recibo, sale 3 días después de recibirlo
  (P33). El 25/12 y el 01/01 no sale: pasa al día siguiente (P34). Texto: borrador B6.

Decisiones técnicas (en lenguaje llano, 25/12):
- Los 3 días son días del calendario de Lima: quien se preinscribe el lunes, a cualquier
  hora, recibe el recordatorio el jueves en la mañana.
- Si una mañana no se pudo enviar (feriado, un correo que falla, el activador caído), sale
  la mañana siguiente: toca desde el tercer día, no solo ese día.
- "Desde el 02/02" es el día antes del cierre de BD_Calendario, no una fecha fija. Se usa la
  convocatoria en que se preinscribió cada egresado: así, con la siguiente convocatoria ya
  en BD_Calendario, no se le escribe a quien no pagó en esta.
- Quien subió una captura que Pagos marcó "no válida" no recibe T2.1: ya recibió el correo
  B4 con el motivo y el botón para subir otra.
- Cada envío se anota en una pestaña nueva de BD_Inscripciones, "Recordatorios" (ID,
  Recordatorio y Fecha): así sale una sola vez. T2.2 y T2.3 (H14) usarán la misma.
- Se anota antes de enviar, al revés que el recibo, y si el correo falla se borra la
  anotación y se intenta la mañana siguiente. Si se enviara primero y la hoja no guardara la
  fila, el mismo correo saldría otra vez con cada llamada (revisión de seguridad).
- Si falla uno, los demás salen igual, y la ejecución termina con error para que Google le
  avise por correo a la cuenta dueña.
- El candado se toma por cada correo, no por toda la lista: así nadie que esté usando la app
  a esa hora espera a que salgan todos.
- Lo llama un activador diario de Apps Script. Se crea a mano, una sola vez, con la cuenta
  dueña: crearlo por código pediría otro permiso de Google. Apps Script deja que el
  navegador llame a cualquier función visible, así que `enviarRecordatorios` no recibe ni
  devuelve nada, y solo trabaja de 8 a. m. a 12 m.: quien la llame por su cuenta solo
  consigue que salgan, una vez, los correos que tocaban esa misma mañana.

Pruebas:
- [x] no toca el recordatorio antes del tercer día, en días del calendario de Lima
- [x] toca desde el tercer día, a cualquier hora en que se haya preinscrito
- [x] si el recibo llegó al tercer día o después, toca a los 3 días del recibo
- [x] el 25/12 y el 01/01 no toca: toca al día siguiente
- [x] no toca desde el día antes del cierre (02/02/2027)
- [x] el activador diario llama a `enviarRecordatorios`, que envía T2.1 (borrador B6) a
      quien cumple 3 días de preinscrito, con recibo y sin comprobante (cambia la prueba del
      empaquetado que lista las funciones a la vista: ahora hay una más)
- [x] no envía nada si nadie cumple 3 días
- [x] no envía a quien no tiene recibo (la cubre la primera: 00000002 cumple 3 días, no
      tiene recibo y no recibe nada)
- [x] no envía a quien ya subió comprobante (en revisión, no válido o ya inscrito)
- [x] anota cada envío en "Recordatorios" y no envía dos veces al mismo egresado
- [x] usa la fecha del recibo vigente si Pagos lo emitió después del tercer día (pasó a la
      primera: se comprobó que falla si se cuenta desde la preinscripción)
- [x] no envía a quien se preinscribió en una convocatoria que ya cerró
- [x] si un correo falla, no lo anota, lo registra sin datos personales y los demás salen
- [x] si a "Recordatorios" le falta una columna, no envía ningún correo
- [x] si el egresado sube su comprobante mientras salen los demás, ya no recibe el suyo
      (candado); tampoco si ya le llegó de otra ejecución
- [x] antes de las 8 a. m. de Lima no envía nada, aunque alguien llame a la función
- [x] una preinscripción o un recibo con la fecha dañada no detiene los demás, y lo registra
- [x] si BD_Calendario ya no tiene la convocatoria de una preinscripción, lo registra

Pruebas que pidieron las revisiones de código y de seguridad (25/12, sin críticos):
- [x] si a la fila del piloto le falta una fecha y BD_Calendario ya tiene la siguiente
      convocatoria, no envía el recordatorio con la fecha límite de la siguiente
- [x] lee BD_Egresados una sola vez, aunque les toque a varios (tiene miles de filas)
- [x] si no se puede anotar en "Recordatorios", no envía el correo (cualquiera podría
      repetirlo llamando a la función)
- [x] (respaldo) el correo sale con el candado puesto y, si falla, la anotación se borra
- [x] desde las 12 del mediodía no envía nada
- [x] si alguno falla, la ejecución termina con error, para que Google le avise a la cuenta
      dueña, y el registro dice la fila de "Preinscripciones" (cambia lo que esperaban las
      cuatro pruebas de fallas de H12: antes terminaba sin error)

Antes de publicar (no entra en esta historia):
- Crear en BD_Inscripciones la pestaña "Recordatorios" con las columnas ID, Recordatorio y
  Fecha (ID en "Texto sin formato"), y protegerla para que solo la edite la cuenta dueña. Si
  falta, no salen recordatorios, pero la app y el panel siguen funcionando.
- Con la cuenta dueña, en Apps Script: Activadores > Añadir activador > función
  `enviarRecordatorios`, implementación "Principal", fuente "Según tiempo", "Temporizador
  por días", "8 a. m. a 9 a. m.", y avisos de error "Notificarme de inmediato".
- No borrar de BD_Calendario la fila de una convocatoria que ya cerró: con ella la app sabe
  en cuál se preinscribió cada egresado. Y que su "Inicio de inscripciones y pagos" no quede
  después del día en que se abre la app: a quien se preinscriba antes no le sale T2.1.
- "Principal" corre el último código que se subió al proyecto, no la versión publicada: el
  código sin terminar va solo a la copia de prueba.
- Para detener los recordatorios: borrar el activador y cambiar el nombre de la pestaña
  "Recordatorios" (sin ella no sale ninguno). Borrar solo el activador no basta, porque la
  función sigue a la vista.
- En la copia de prueba: con un egresado ficticio con recibo y tres días de preinscrito (se
  puede cambiar la fecha en la hoja), ejecutar `enviarRecordatorios` desde el editor entre
  las 8 a. m. y las 12 m.: llega un solo T2.1, queda su fila en "Recordatorios" con el 0
  inicial del documento, y al ejecutarla otra vez no llega otro. Probar también el activador.

Pendiente de otra historia (lo encontró la revisión de H12): el T3 y el B4 (H11) buscan la
convocatoria del egresado igual que H12 antes de la revisión. Si la fila del piloto tuviera
una fecha mal escrita y ya estuviera la de la siguiente convocatoria, llevarían las fechas
de la siguiente. Arreglarlo con su prueba antes de cargar la segunda convocatoria (E5).

#### H13 Avisar a Ventas cuando alguien abandona (historia terminada: PR #34 y #35)

Como asesor de Ventas, quiero saber quién dejó su inscripción a medias, para escribirle por
WhatsApp y ayudarlo.

Con la apertura del lunes 28/12, el primer resumen puede salir el miércoles 30/12.

Criterios de aceptación (Joel los confirmó el 19/12, P36, P37 y P17):
- Abandonó quien lleva más de 48 horas en el mismo paso, en cualquier paso. No cuenta
  quien espera una acción del asistente de pagos.
- Ventas recibe un resumen diario por correo, a las 8 de la mañana, con nombre, celular,
  paso en que se quedó y desde cuándo, sin DNI ni fecha de nacimiento.
- Los destinatarios están en la pestaña "Asesores de ventas" (Nombre, correo
  institucional) del archivo de egresados, que Joel mantiene al día: los asesores rotan.
- También aparece quien quedó detenido por deuda (H9b), sin el monto ni la captura.
- Cada egresado aparece una sola vez por paso.

Decisiones técnicas (en lenguaje llano, 26/12):
- Los pasos en que alguien se puede quedar, y desde cuándo se cuentan las 48 horas:
  1. "Confirmar sus datos y aceptar la declaración jurada": desde que entró a la app.
  2. "Subir su documento de identidad y su firma": desde que aceptó la DJ.
  3. "Confirmar su preinscripción": desde que subió los dos archivos.
  4. "Pagar y subir su comprobante": desde que Pagos emitió su recibo vigente.
  5. "Subir otra captura de su pago": desde que Pagos marcó "no válida" la anterior.
  6. "Regularizar su deuda con la USMP": desde que Pagos la marcó.
- Si repite un paso al volver a entrar (acepta otra vez la DJ, por ejemplo), cuenta la
  primera vez: volver a entrar sin avanzar no es avanzar, y quien lo intenta varios días
  sin lograrlo es justo quien necesita ayuda.
- No aparecen quien espera su recibo, quien espera que Pagos revise su captura ni el
  inscrito.
- Hoy la app no anota quién entra: si alguien entra y no acepta la DJ, no queda rastro. Para
  cubrir el primer paso, una pestaña nueva de BD_Inscripciones, "Ingresos" (ID y Fecha),
  anota, una vez por día, a quien entra, puede inscribirse y aún no se preinscribe. Si no se
  puede anotar, el egresado entra igual.
- Solo sale con las inscripciones abiertas (BD_Calendario) y solo cuenta lo que pasó en esa
  convocatoria: después del cierre ya nadie puede avanzar, y del 04/02 se ocupa H15.
- Es un solo correo por día para todos los asesores: cada uno ve quién más lo recibió. Si
  nadie abandonó, no sale correo.
- Cada aviso se anota en otra pestaña nueva, "Abandonos avisados" (ID, Paso y Fecha), antes
  de enviar; si el correo falla, se borra y se intenta la mañana siguiente (como en H12).
- Lo llama su propio activador diario, `enviarResumenDeAbandonos`, que solo trabaja de 8
  a. m. a 12 m. por la misma razón que en H12: el navegador puede llamar a cualquier función
  visible. Cuando H12 y H13 estén en main se puede unir en un solo activador.

Pruebas:
- [x] al entrar, anota en "Ingresos" el documento y la fecha de quien puede inscribirse
- [x] si no se puede anotar el ingreso, el egresado entra igual y queda en el registro
- [x] no anota a quien no puede inscribirse ni a quien ya se preinscribió
- [x] quien entró y no aceptó la DJ se quedó en ese paso desde que entró
- [x] quien aceptó la DJ y no subió los dos archivos se quedó ahí desde que la aceptó
- [x] quien subió los dos archivos se quedó en confirmar su preinscripción desde el segundo
- [x] quien tiene recibo y no subió su comprobante se quedó ahí desde el recibo vigente
- [x] quien tiene una captura no válida y no subió otra se quedó ahí desde que se revisó
- [x] quien tiene deuda se quedó ahí desde que Pagos la marcó, con o sin preinscripción
- [x] no se quedó en ningún paso quien espera su recibo, quien tiene su captura en revisión
      ni el inscrito
- [x] el activador llama a `enviarResumenDeAbandonos`, que envía a los asesores de la pestaña
      "Asesores de ventas" un correo con nombre, celular, paso y desde cuándo de quien lleva
      más de 48 horas en el mismo paso, sin su documento (cambia la prueba del empaquetado
      que lista las funciones a la vista)
- [x] no envía el resumen si nadie abandonó
- [x] pone a cada egresado en su paso, según lo anotado en cada pestaña, incluido quien quedó
      detenido por deuda (sin monto ni captura)
- [x] no repite al mismo egresado por el mismo paso, y sí lo avisa si se queda en otro
- [x] si repitió un paso al volver a entrar, cuenta desde la primera vez
- [x] no envía nada después del cierre, ni cuenta lo de una convocatoria anterior
- [x] si BD_Calendario ya no tiene convocatorias, no envía nada
- [x] no envía nada antes de las 8 a. m. ni desde las 12 m. de Lima
- [x] si no hay ningún asesor con correo, no anota el aviso y termina con error
- [x] si el correo falla, borra lo anotado, lo registra sin datos personales y termina con error
- [x] si no se puede anotar en "Abandonos avisados", no envía el correo
- [x] si otra ejecución avisó a alguien mientras esta esperaba el candado, no lo repite, y el
      correo sale con el candado puesto
- [x] una fecha dañada en una fila, o un egresado que ya no está en BD_Egresados, no detienen
      a los demás, y termina con error
- [x] una fila vaciada a mano no cuenta como fecha dañada
- [x] sin celular, el resumen lo dice en lugar de dejar el dato vacío

Pruebas que pidieron las revisiones de código y de seguridad (26/12, sin críticos):
- [x] si tras una captura no válida Pagos emitió otro recibo, se quedó en pagarlo desde el
      recibo nuevo
- [x] si Sheets rechaza la fila del ingreso al aplicarla, el egresado entra igual
- [x] si el egresado vuelve a entrar el mismo día, no se anota otra vez
- [x] sale un solo resumen por día, aunque alguien llame a la función varias veces (cambia la
      prueba del candado: si otra ejecución ya lo envió, esta no envía nada)
- [x] a quien ya se avisó no se le busca en BD_Egresados
- [x] el error que ve quien llama a la función no dice nada de las hojas (cambian los mensajes
      que esperaban las pruebas de fallas)
- [x] si tampoco se puede borrar lo anotado, lo registra para borrarlo a mano
- [x] (respaldo) si falla la segunda fila, borra la primera y no envía
- [x] un correo mal escrito en "Asesores de ventas" no detiene a los demás asesores, se
      registra su fila y termina con error
- [x] con las inscripciones abiertas, si BD_Calendario no tiene la convocatoria, termina con
      error
- [x] una preinscripción con la fecha vacía cuenta como preinscripción
- [x] el correo pide confirmar con quién se habla antes de tratar pagos o deudas, y no
      reenviar la lista

Ajustes con H12 y H13 ya en main (30/12): la respuesta de Joel a la pregunta 54, y lo que las
revisiones dejaron para cuando los dos correos diarios estuvieran juntos.
- [x] un correo de "Asesores de ventas" que no es @usmpvirtual.edu.pe no recibe el resumen: se
      registra su fila, los demás asesores lo reciben y termina con error
- [x] el error que ve quien llama a `enviarRecordatorios` no dice nada de las hojas (cambian
      los mensajes que esperaban las pruebas de fallas de H12)
- [x] si no se puede borrar lo anotado del resumen, el registro dice qué filas borrar a mano
- [x] si tampoco se puede borrar un recordatorio que no salió, lo registra para borrarlo a mano
- Los dos comparten ahora la ventana de 8 a. m. a 12 m. con su error sin detalles
  (`cada-manana.ts`), y anotar, enviar y borrar si falla (`anotar-y-enviar.ts`). Con eso, los
  recordatorios también borran la fila si Sheets la rechaza al aplicarla, como el resumen.

Pruebas que pidieron las revisiones de estos ajustes (30/12, sin críticos):
- [x] el registro pide vaciar las filas, no borrarlas (al borrar una, las de abajo cambian de
      número), y solo las que se llegaron a anotar
- [x] si Sheets rechaza el borrado recién al aplicar los cambios, también lo registra
- [x] el error del borrado va al registro sin direcciones de correo

Pendiente de otras historias (lo encontraron las revisiones de H13):
- Al abrir la segunda convocatoria (E5): el recibo, la captura y la deuda de una anterior aún
  cuentan en el resumen. Hoy no pasa: la app trata como preinscrito a quien ya lo fue.
- (30/12, sin apuro) `conElCandado`: si falla el `flush` del final, no se suelta el candado
  hasta que termina la ejecución.
- (30/12, sin apuro) Un correo con puntos seguidos o al final del nombre (`a..b@`) pasa como
  bien escrito. Si Google lo rechaza en "Asesores de ventas", no sale el resumen de nadie.
- (30/12, sin apuro) Si Google corta la ejecución entre anotar y enviar (dura como máximo 6
  minutos), la fila queda y ese correo no sale. Si un correo sale pero Google responde con
  error, puede salir otra vez la misma mañana. Con unos 100 egresados por año es poco probable.

Antes de publicar (no entra en esta historia):
- Crear en BD_Inscripciones las pestañas "Ingresos" (ID y Fecha) y "Abandonos avisados" (ID,
  Paso y Fecha), con ID en "Texto sin formato", y protegerlas para que solo las edite la
  cuenta dueña. Crear "Ingresos" antes de subir la versión: lo que pase antes no se cuenta.
  Si falta alguna, no sale el resumen, pero la app y el panel siguen funcionando.
- Joel crea la pestaña "Asesores de ventas" en el archivo de egresados, con los títulos
  exactos "Nombre" y "Correo institucional", y la protege: quien esté en esa lista recibe
  nombres y celulares de egresados. El 26/12 aún no existía. Solo valen los correos
  @usmpvirtual.edu.pe, también en la copia de prueba.
- Con la cuenta dueña, en Apps Script: Activadores > Añadir activador > función
  `enviarResumenDeAbandonos`, implementación "Principal", fuente "Según tiempo",
  "Temporizador por días", "8 a. m. a 9 a. m.", y avisos de error "Notificarme de inmediato".
- Cada vez que se suba el código, publicar también una versión nueva de la app: el activador
  corre lo último que se subió, pero quien llama a la función desde el navegador corre la
  versión publicada, con las reglas de antes (revisión de seguridad, 30/12).
- En la copia de prueba, lanzar dos veces seguidas la misma función: debe llegar un solo correo.
- En BD_Calendario, el "Inicio de inscripciones y pagos" no debe quedar después del día en que
  se abre la app: lo que pase antes de esa fecha no se cuenta.
- Si Pagos marca una deuda a mano en la pestaña "Deudas", que llene también la "Fecha": sin
  ella el resumen no puede decir desde cuándo, y termina con error cada mañana. Desde el
  panel se llena sola. Quien ya tenía deuda antes de entrar no aparece en el resumen.
- En la copia de prueba: con dos egresados ficticios que entraron hace tres días (se puede
  cambiar la fecha en "Ingresos"), ejecutar `enviarResumenDeAbandonos` desde el editor entre
  las 8 a. m. y las 12 m.: llega un solo correo con los dos, quedan sus filas en "Abandonos
  avisados" con el 0 inicial del documento, y al ejecutarla otra vez no llega otro. Probar
  también el activador, y con unas 20 filas cuánto demora: mientras anota y envía, quien
  entra a la app espera hasta 10 segundos.

#### H14 Recordatorios T2.2 y T2.3 (historia terminada; publicar antes de la víspera del cierre)

Como egresado que aún no paga, quiero recordatorios cerca del cierre, para no perder mi
cupo.

Criterios de aceptación (Joel aprobó los textos el 19/12, P35: borradores B7 y B8):
- T2.2 sale la mañana del martes 02/02/2027 y T2.3 la mañana del miércoles 03/02/2027.
- Los reciben quienes tienen recibo y no tienen un comprobante válido ni en revisión.
- Cada uno sale una sola vez por egresado.
- (Joel, 31/12) El inicio del taller y el cierre de pagos están en evaluación: los dos
  recordatorios siguen el cierre que diga BD_Calendario.

Decisiones técnicas (en lenguaje llano, 31/12):
- Salen con el mismo activador de H12, `enviarRecordatorios`: no hay que crear otro, ni otra
  pestaña. Valen sus mismas reglas: de 8 a. m. a 12 m., se anota antes de enviar, un candado
  por correo y, si uno falla, los demás salen y la ejecución termina con error.
- "La víspera" y "el último día" se cuentan con el cierre de BD_Calendario de la convocatoria
  en que se preinscribió cada egresado, no con fechas fijas.
- A diferencia de T2.1, también los recibe quien subió una captura que Pagos marcó "no
  válida": el plazo se le acaba igual.
- Haber recibido un recordatorio no quita los siguientes: cada uno se anota con su nombre.
- No esperan los 3 días de T2.1: los recibe también quien tuvo su recibo el día anterior.
- T2.2 no se reintenta a la mañana siguiente, porque dice "mañana": ese día sale T2.3.
- Si el cierre se mueve cuando ya salieron, salen otra vez con la fecha nueva: si no, lo
  último que habría leído el egresado es un plazo que ya no vale. Dentro del mismo día no se
  repiten.
- Las fechas van en palabras ("miércoles 3 de febrero de 2027"), como en los demás correos, y
  no como "03/02" en el borrador: así nadie confunde el día con el mes.

Pruebas:
- [x] la víspera del cierre envía T2.2 (borrador B7) a quien tiene recibo y no subió
      comprobante, aunque lo haya recibido el día anterior, y lo anota como T2.2
- [x] también a quien ya recibió T2.1
- [x] también a quien Pagos le marcó "no válida" su última captura; no a quien subió otra que
      sigue en revisión ni al inscrito
- [x] el día del cierre envía T2.3 (borrador B8) a las mismas personas, aunque hayan recibido
      T2.2
- [x] (respaldo) no envía T2.2 ni T2.3 otros días
- [x] (respaldo) cada recordatorio sale una sola vez por egresado, aunque alguien llame a la
      función varias veces
- [x] (respaldo) si tras una captura no válida el egresado sube otra mientras salen los demás,
      ya no recibe el suyo (candado)

- [x] si el cierre se mueve en BD_Calendario después de enviar T2.2 y T2.3, salen otra vez con
      la fecha nueva (la pidieron las revisiones de código y de seguridad del 31/12, sin
      críticos, y la respuesta de Joel de ese día)

Las tres de respaldo pasaron a la primera: cuidan lo que ya hacía H12 con los correos nuevos.

Antes de publicar (no entra en esta historia):
- Usa la pestaña "Recordatorios" y el activador de H12. Basta con subir la versión antes de la
  víspera del cierre.
- Conviene un segundo activador igual para `enviarRecordatorios`, de "10 a. m. a 11 a. m.": si
  algo falla a las 8, reintenta solo los que faltan ese mismo día.
- Para mover el cierre basta con cambiarlo en BD_Calendario: desde H21 la entrada a la app
  también sigue esa fecha.
- Al mover el cierre, cambiar también la anulación (el día después del cierre: T2.3 dice
  "Mañana se anulan las preinscripciones sin pago") y el inicio del taller. BD_Calendario debe
  seguir en la zona horaria de Lima (lo está desde el 13/12): con otra, "mañana" y "hoy"
  podrían salir un día antes.
- La víspera y el día del cierre, si a la cuenta dueña le llega el aviso de error de Google,
  revisar el registro y ejecutar `enviarRecordatorios` otra vez desde el editor antes de las
  12 m.: solo salen los que faltan. A la mañana siguiente ya no se puede.
- Quien tiene una captura no válida, o ya recibió T2.1, ahora se revisa cada mañana: si su
  preinscripción tiene la fecha dañada, o si se borró la fila de su convocatoria en
  BD_Calendario, la ejecución termina con error hasta que se corrija (antes no avisaba).
- En la copia de prueba, después del repaso que está en curso: con un egresado ficticio con
  recibo, poner en el BD_Calendario de la copia el cierre para el día siguiente y ejecutar
  `enviarRecordatorios` entre las 8 a. m. y las 12 m.: llega T2.2. Poner el cierre para ese
  mismo día y ejecutarla otra vez: llega T2.3. Al ejecutarla una vez más no llega nada. Al
  terminar, devolver el cierre a su fecha. A diferencia de T2.1, salen a todos los pendientes
  la misma mañana: probar también con unos 20 egresados ficticios y medir cuánto demora
  (Google corta cada ejecución a los 6 minutos).

Pendiente de otras historias:
- (E5) Si un cierre cae cerca del 25/12 o del 01/01, decidir si T2.2 y T2.3 salen esos días: a
  diferencia de T2.1 (P34), no pueden pasar al día siguiente.
- (E5) Quien ya recibió T2.1 en una convocatoria no lo recibe en la siguiente.
- (H15) Si alguien escribe a mano "Válido" en "Validaciones de pago", con mayúscula o un
  espacio de más, la app no cuenta a esa persona como inscrita: le llegarían T2.2 y T2.3, y en
  H15 quedaría "Sin comprobante". Desde el panel se escribe siempre bien.

#### H21 La entrada a la app sigue las fechas de BD_Calendario (historia terminada; falta probarla en la copia)

Como egresado, quiero entrar a la app mientras las inscripciones estén abiertas de verdad,
para no encontrarla cerrada si la universidad mueve la fecha de cierre.

Joel la aprobó el 31/12 ("que sea lo siguiente"). Es la parte de E5 que lee las fechas; el
resto de E5 no entra. El inicio del taller y el cierre de pagos están en evaluación: esta
historia no cambia ninguna fecha, solo hace que baste con cambiarlas en BD_Calendario.

Criterios de aceptación:
- Dado que el cierre se mueve en BD_Calendario, cuando un egresado entra, entonces puede
  entrar hasta las 11:59 p. m. del nuevo día de cierre, y al día siguiente ya no.
- Dado que la convocatoria aún no abre, cuando alguien entra, entonces ve "Las inscripciones
  están cerradas" con las fechas de BD_Calendario.
- Dado que no hay una convocatoria abierta ni por abrir, cuando alguien entra, entonces ve
  "Las inscripciones están cerradas. Pronto anunciaremos las nuevas fechas", como en la
  landing (Joel, 19/12, P42).

Decisiones técnicas (en lenguaje llano, 31/12):
- La app elige la convocatoria igual que la landing y los correos: la más próxima cuyo cierre
  aún no pasó. Así las tres dicen siempre lo mismo.
- Las fechas del aviso van en palabras ("miércoles 3 de febrero de 2027"), como en la landing
  y los correos.
- Si BD_Calendario no se puede leer, la app no deja entrar: muestra el mensaje de "inténtalo
  de nuevo o escríbenos por WhatsApp" y lo anota en el registro.
- Fuera de fechas, la app abre solo BD_Calendario: sigue sin tocar los datos de nadie.
- H13 comparaba BD_Calendario con las fechas fijas para avisar si la fila de la convocatoria
  abierta estaba mal escrita. Ahora avisa si no hay una convocatoria abierta y hay una fila
  mal escrita: con el cierre antes del inicio, o con fechas incompletas o escritas como texto
  (salvo que aún no abra, porque es la siguiente y alguien la está llenando, o que ya haya
  cerrado). Si se borra la fila entera, ese aviso ya no sale: para la app, la landing y los
  correos, no hay convocatoria.

Pruebas:
- [x] (H13) si la convocatoria abierta tiene una fecha mal escrita, el resumen de abandonos
      termina con error también después del 03/02/2027
- [x] (H13) una convocatoria que aún no abre y a la que le faltan fechas no es un error
- [x] si el cierre se mueve en BD_Calendario, la app deja entrar hasta el final de ese día y al
      día siguiente ya no (cambian las pruebas que esperaban las fechas fijas)
- [x] antes de que abra, el aviso de "inscripciones cerradas" lleva las fechas de BD_Calendario
- [x] sin una convocatoria abierta ni por abrir, dice "Pronto anunciaremos las nuevas fechas"
- [x] el aviso de ABRIR_ANTES_PARA_PRUEBAS en el registro ya no lleva una fecha fija
- [x] (respaldo) si falta ID_BD_CALENDARIO, no deja entrar, muestra el mensaje amable y lo
      registra
- [x] el aviso de filas con fechas a medias dice que tampoco cuentan para la app

Salieron de las revisiones de código y de seguridad (31/12: sin críticos, un alto):
- [x] una fila con el cierre antes del inicio (un año mal escrito, por ejemplo) no cuenta como
      convocatoria, y queda en el registro
- [x] (H13) con una fila así, el resumen de abandonos termina con error: la app está cerrada y
      nadie lo notaría
- [x] (H13) una fila incompleta cuyo cierre ya pasó no es un error
- [x] si el cierre se escribe con hora, la app cierra igual al terminar ese día

Cuando Joel dé las fechas definitivas:
- Cambiar juntas en BD_Calendario las cuatro fechas de la fila (inicio, cierre, anulación e
  inicio del taller), sin dejar ninguna vacía mientras se decide: con una vacía o escrita como
  texto, la app se cierra y la landing dice "Pronto anunciaremos las nuevas fechas".
- Escribir siempre el año completo y, al terminar, abrir la landing y leer las fechas: la app
  no puede saber si un cierre en 2072 es un error, y seguiría abierta.
- Cambiar también las fechas escritas en `src/landing/index.html`, que se ven mientras la app
  responde o si no responde, y las de "Fechas y reglas del piloto" de este plan.

Pendiente de otras historias (lo encontraron las revisiones de H21):
- (E5) Al cargar en BD_Calendario la fila de la siguiente convocatoria, la app abre sola en su
  fecha de inicio. Antes de cargarla, terminar lo que este plan marca con E5. Llenar primero el
  inicio: sin él, el resumen de abandonos la toma por la abierta y da error cada mañana.
- (E5) Confirmar la preinscripción solo exige que haya una convocatoria abierta o por abrir:
  quien entró el último día y confirma pasada la medianoche quedaría preinscrito con las
  fechas de la siguiente, si ya está cargada. Usar ahí `avisoDeInscripcionesCerradas`.
- (E5) Si una convocatoria corta cierra antes que otra más larga ya abierta, la app sigue a la
  corta. No pasa con una convocatoria a la vez.
- (Sin apuro) Nada revisa que el archivo de BD_Calendario siga en hora de Lima: con otra zona,
  la app abriría y cerraría a otra hora. Hoy lo está (31/12).

En la copia de prueba (con la aprobación de Joel para subir esta versión):
- En el BD_Calendario de la copia, poner el cierre en el día anterior: al entrar, la app dice
  "Las inscripciones están cerradas. Pronto anunciaremos las nuevas fechas". Devolverlo a su
  fecha: se puede entrar.
- Poner el inicio y el cierre en días que aún no llegan: la app dice esas fechas en palabras.
  Devolverlos. No hacerlo mientras se prueban los correos de la mañana, que usan esas fechas.
- La copia tiene ABRIR_ANTES_PARA_PRUEBAS en "si": para ver ese segundo aviso hay que quitarla.

#### H15 Cerrar la convocatoria: sin comprobante, validado o anulado (lista antes del 04/02/2027)

Como asistente de pagos, quiero que la mañana del 04/02 el sistema me muestre a quienes no
subieron comprobante, para revisar en SAP si pagaron y validarlos o anularlos.

Criterios de aceptación (Joel, 19/12, P38 a P41):
- La mañana del 04/02/2027 el sistema pasa a "Sin comprobante" a quien tiene recibo y no
  subió comprobante (ni válido ni en revisión), y avisa a Pagos con un solo correo y un
  botón a su panel.
- En el panel, el asistente revisa cada caso en SAP: si pagó sin subir el comprobante, lo
  marca "Validado" (queda inscrito y recibe T3); si no pagó, "Anulado" (Pagos anula el
  recibo en SAP y el egresado recibe el correo B9 con el botón de WhatsApp).
- Los comprobantes subidos hasta el 03/02 a las 11:59 p. m. se validan aunque sea después.
- Si alguien pagó después de anulado, escribe por WhatsApp y Pagos decide cada caso.
- Si un anulado vuelve a entrar, ve que su preinscripción fue anulada.

Pruebas:
- [ ] no cambia nada antes del 04/02/2027
- [ ] el 04/02/2027 pasa a "Sin comprobante" a quien tiene recibo y no subió comprobante
- [ ] no cambia a inscritos ni a quien tiene un comprobante en revisión
- [ ] avisa a Pagos con un solo correo y un botón a su panel
- [ ] en el panel, "Validado" deja al egresado inscrito y le envía T3
- [ ] en el panel, "Anulado" le envía al egresado el correo de anulación
- [ ] un anulado que vuelve a entrar ve que su preinscripción fue anulada
- [ ] registra quién cambió cada estado y cuándo

#### H16 Subir la DJ firmada digitalmente (opcional)

Como egresado con firma digital, quiero subir mi DJ ya firmada en lugar de la que genera el
sistema, para usar mi firma digital. Se planifica si Joel la prioriza.

### Para enero (se priorizan con Joel a inicios de enero)

- **E1 Email marketing:** Marketing sube una pieza PNG y se envía desde la cuenta de la app a los
  egresados que aún no se inscriben. Sugerencia: primero de enero, para que la campaña
  alcance a llegar antes del cierre del 03/02.
- **E2 Reporte para Registros Académicos:** hoja con los inscritos completos (inscripción y
  pago) para matricularlos en Canvas. Tiene que estar antes del 08/02/2027.
- **E3 Módulo Comercial:** trazabilidad en tiempo real, abandonos y KPI para los asesores.
- **E4 Vista del Decisor:** avance de la convocatoria e históricos para los jefes.
- **E5 Convocatorias siguientes:** lo que falta para abrir una segunda convocatoria (las notas
  marcadas con E5 en este plan). La entrada a la app ya toma las fechas de BD_Calendario (H21).

Respuestas de Joel (19/12): el orden es E1, E2, E3 y E4, después IA1 e IA2 (P45). E1: tres
envíos (07/01, 18/01 y 27/01); las piezas las aprueba el encargado de Marketing y las
gestiona el asistente de Marketing en el módulo (P46), con un enlace para dejar de recibir
correos mientras Legal revisa la Ley 28493 (P47). E2: solo las columnas ID, Mes (en
palabras, por ejemplo "febrero") y Año del inicio del taller (P48). E3 empieza con
preinscritos, inscritos, conversión y abandonos por paso (P49). Los destinatarios de E4 e
IA2 los dio Joel y van en las propiedades del script (P50). El 21/12, la apertura se
anuncia con un correo masivo fuera del sistema y en redes (P29).

### Funciones con IA generativa (Joel aprobó la propuesta el 12/12)

La propuesta completa, con las 13 funciones, su prioridad y su hoja de ruta, está en el
documento "Propuesta de IA generativa para la inscripción al Taller Trabajo de
Investigación". Las reglas que valen para todas están en `docs/ia.md`.

Decisión de Joel (12/12): el proyecto empieza con herramientas gratuitas, usa la API de
Claude desde 2027 y no usa Google Cloud por ahora. En diciembre no hay historias de IA:
Ventas y Marketing usan la app Gemini que ya trae Workspace for Education, sin programar.
IA1 e IA2 entran en enero y no desplazan a H12-H15 ni a E1-E5. IA3 entra con H13 o
después, cuando Joel confirme las preguntas 8 y 24.

En lenguaje llano:

- La app de Apps Script le pregunta a Claude por internet. La clave de la API va en las
  propiedades del script, nunca en el repositorio. No hace falta Google Cloud.
- La IA sugiere y redacta; nunca aprueba, rechaza, valida ni anula nada.
- A Claude solo le llega lo necesario: preguntas a las que se les quitó el número de
  documento, el correo y el celular, o cifras sumadas. Igual se le pide al egresado que no
  escriba datos personales.

Para el equipo técnico:

- Las reglas (limpiar la pregunta, armar las instrucciones, revisar lo que responde el
  modelo) son funciones puras en `src/ia/`, probadas con `node --test`. El modelo es un
  adaptador delgado que en las pruebas se reemplaza por un doble en memoria: se puede
  programar antes de tener la clave.
- Modelo por defecto: `claude-opus-5-5`, en una constante con nombre. Pasar a
  `claude-haiku-5-5` (unas 40 veces más barato) lo decide Joel después de comparar ambos
  con las evaluaciones.
- Las evaluaciones (preguntas de prueba con lo que se espera de la respuesta, solo con
  datos ficticios) van aparte de `npm test`, porque llaman al servicio real y cuestan. Se
  corren antes de cada cambio en las instrucciones o el modelo.
- Antes de programar, consultar la documentación vigente de la API de Claude.
- El asistente de IA1 es una página propia de la app de Apps Script, a la que se llega con
  un botón de la landing. Así la landing sigue sin campos ni formularios, como decidió H3,
  y su prueba de vigilancia no cambia. Ponerlo dentro de la landing cambiaría esa decisión
  y necesita la aprobación de Joel.
- Cualquier función que envíe a la IA datos personales (comprobantes, fotos, celulares)
  cambia primero las reglas de `docs/ia.md`, con el visto bueno de protección de datos de
  la USMP.

#### IA1 Preguntarle al asistente del taller

Como egresado interesado, quiero preguntar sobre el taller desde la landing y recibir una
respuesta al momento, para resolver mis dudas a cualquier hora sin esperar a un asesor.

Criterios de aceptación:
- Dada una pregunta sobre requisitos, fechas, precio, modalidad, grupos o pasos, cuando la
  envía, entonces recibe una respuesta basada solo en la información oficial: el documento
  del taller, las preguntas frecuentes aprobadas y las fechas de BD_Calendario.
- Dada una pregunta cuya respuesta no está en esa información, entonces el asistente dice
  que no la sabe y ofrece el WhatsApp de Ventas con el mensaje ya escrito.
- La landing tiene un botón "Pregúntale al asistente" que abre la página del asistente en
  la app. La landing sigue sin campos ni formularios.
- Antes de la primera pregunta, la página avisa que responde un asistente automático con
  IA (D.S. N.° 115-2025-PCM, transparencia) y pide no escribir datos personales.
- El asistente no pide DNI, fecha de nacimiento ni datos de pago. Si el egresado escribe un
  número de documento, un correo o un celular, se quitan de la pregunta antes de enviarla a
  Claude y antes de registrarla.
- Una pregunta vacía o de más de 500 caracteres recibe un mensaje amable, sin llamar a
  Claude. Una de 500 caracteres exactos sí se acepta.
- La respuesta se muestra siempre como texto, nunca como HTML.
- Al llegar al límite diario de preguntas (una constante con nombre; propuesta: 300 al día,
  unos US$ 5 diarios como máximo con Opus 5.5), o si Claude no responde o responde en un
  formato inesperado, el asistente dice que no está disponible y ofrece el WhatsApp de
  Ventas.
- Cada pregunta queda registrada, ya sin documento, correo ni celular, con la respuesta, la
  fecha y si derivó a WhatsApp, para revisar la calidad. Cuánto tiempo se guarda es la
  pregunta 22.
- Indicador: preguntas por semana que el asistente respondió sin derivar a WhatsApp.

Pruebas:
- [ ] rechaza una pregunta vacía con un mensaje amable, sin llamar al modelo
- [ ] acepta una pregunta de 500 caracteres y rechaza una de 501 con un mensaje amable
- [ ] quita de la pregunta los números de documento (DNI, carné de extranjería o pasaporte)
- [ ] quita de la pregunta los correos
- [ ] quita de la pregunta los celulares, con o sin el código +51
- [ ] arma las instrucciones del modelo solo con la información oficial y las fechas vigentes
- [ ] devuelve al egresado la respuesta del modelo (modelo en memoria)
- [ ] cuando el modelo no sabe la respuesta, ofrece el WhatsApp de Ventas con el mensaje escrito
- [ ] si la respuesta del modelo no tiene el formato esperado, ofrece el WhatsApp de Ventas
- [ ] si el modelo falla o no hay clave configurada, ofrece el WhatsApp de Ventas
- [ ] deja de llamar al modelo al llegar al límite diario de preguntas
- [ ] cuenta la pregunta con el candado tomado y llama al modelo fuera del candado
- [ ] registra la pregunta ya limpia, la respuesta, la fecha y si derivó a WhatsApp
- [ ] la página del asistente avisa que responde una IA y pide no escribir datos personales
- [ ] la página del asistente muestra la respuesta como texto, sin interpretar HTML
- [ ] la página del asistente envía la pregunta a la app y muestra la respuesta (jsdom)
- [ ] la landing enlaza a la página del asistente sin agregar campos ni formularios
- [ ] el adaptador llama a la API de Claude con la clave de las propiedades del script

#### IA2 Recibir cada lunes el informe narrado de la convocatoria

Como jefe, quiero recibir cada lunes un resumen en palabras sencillas del avance de la
convocatoria, para saber cómo va sin abrir hojas de cálculo.

Criterios de aceptación:
- Cada lunes, entre las 8 y las 9 de Lima, los destinatarios configurados reciben un correo
  desde la cuenta de la app con un párrafo y la tabla de cifras.
- Las cifras las calcula el sistema desde BD_Inscripciones: preinscritos, con recibo,
  comprobantes en revisión, inscritos, abandonos por paso e ingreso confirmado (inscritos
  por S/ 4,600), con la variación frente a la semana anterior.
- Claude recibe solo las cifras sumadas, nunca nombres ni documentos, y solo redacta el
  párrafo.
- Si un número del párrafo no está en la tabla, o si Claude no responde, el correo sale
  solo con la tabla.
- Fuera de una convocatoria no sale ningún informe.
- Si no hay destinatarios configurados, no se envía nada y queda registrado.
- Necesita los estados de H8 a H11 y la definición de abandono de H13.
- Indicador: lunes en que el informe salió completo, con párrafo, y la opinión de los jefes
  en marzo.

Pruebas:
- [ ] cuenta los preinscritos de la semana
- [ ] cuenta los que tienen recibo
- [ ] cuenta los comprobantes en revisión
- [ ] cuenta los inscritos
- [ ] calcula el ingreso confirmado con S/ 4,600 por inscrito
- [ ] cuenta los abandonos por paso
- [ ] calcula la variación frente a la semana anterior
- [ ] el pedido al modelo lleva solo cifras sumadas, sin nombres ni documentos
- [ ] arma el correo con el párrafo del modelo y la tabla de cifras (modelo en memoria)
- [ ] si un número del párrafo no está en la tabla, envía solo la tabla
- [ ] si el modelo falla, envía solo la tabla
- [ ] no envía el informe fuera de una convocatoria
- [ ] no envía y lo registra si no hay destinatarios configurados
- [ ] el informe sale de la cuenta de la app (correo en memoria)
- [ ] lee los estados desde BD_Inscripciones (hoja en memoria)
- [ ] el activador de los lunes llama al envío del informe

#### IA3 Mensaje de rescate sugerido en el aviso de abandonos

Como asesor de Ventas, quiero que el resumen de abandonos (H13) traiga un mensaje sugerido
para el paso en que se quedó cada egresado, para escribirle por WhatsApp sin redactar
desde cero.

Criterios de aceptación:
- Cada paso tiene un mensaje fijo, redactado con ayuda de IA y aprobado por Joel. El
  sistema no llama a ninguna IA: solo elige el mensaje del paso.
- Si un paso no tiene mensaje propio, se usa uno general.
- Indicador: egresados que retoman su inscripción después del mensaje.

Pruebas:
- [ ] el resumen de abandonos incluye el mensaje sugerido del paso de cada egresado
- [ ] usa el mensaje general cuando el paso no tiene uno propio

#### Después del piloto (cada una se planifica cuando Joel la priorice)

- **Febrero a abril, con el visto bueno de protección de datos de la USMP:** pre-lectura
  del comprobante de pago (la IA lee monto, fecha y número de operación y el asistente
  sigue validando en SAP), mapa mensual de dudas del asistente y ayuda dentro de la app
  según el paso.
- **Cuando haya dos convocatorias para comparar:** preguntas sobre la convocatoria en
  lenguaje natural, solo con cifras sumadas.
- **Siguientes convocatorias, también con ese visto bueno:** asistente en WhatsApp y
  revisión previa de la foto del DNI y de la firma.
- **Hoy fuera del alcance:** sugerencia de grupos por tema de investigación, porque
  Gestión de la investigación no usa el sistema.

## Historia actual: H18 Ajustes del panel de pagos (prueba completa del 24/12)

Como asistente de pagos, quiero un panel que me lleve directo desde cada aviso, que me diga
cuándo está trabajando, que filtre por estado y que muestre qué pasó con cada egresado,
para atender cada preinscripción sin perderme.

Joel (24/12) pidió, tras la prueba completa: botón al panel en todos los correos a Pagos
(punto 1); aviso animado de "procesando" en cada botón (punto 3); filtros por estado y
botón "Actualizar" (punto 4); el comprobante rechazado a la vista, con motivo y fecha,
hasta que el egresado suba otro (punto 5); "Validado el" con la fecha en lugar de la
columna "Aviso" de Inscritos (punto 7); y "Ver captura" con cursor de lupa y la imagen
grande en una ventana centrada al hacer clic (punto 8). Además, la guía de diseño de USMP
Virtual.

Decisiones del hilo (24/12): el único correo a Pagos sin botón es "Recibo por emitir" (H8).
"Aviso" era solo el mensaje tras "Marcar válido": ese mensaje pasa a la barra de arriba,
que queda fija junto a los filtros y se ve con cualquier filtro. La letra Poppins y el
logo del panel se incrustan como en H17: van cuando H17 esté en main, para no duplicar el
empaquetado.

Criterios de aceptación:
- Dado un egresado que confirma su preinscripción, cuando Pagos recibe "Recibo por emitir",
  entonces el correo trae el botón "Abrir el panel de pagos".
- Dado cualquier botón del panel que espera al servidor, cuando se pulsa, entonces aparece
  el aviso de "procesando" hasta que llega la respuesta.
- Dado el panel abierto, cuando el asistente elige un estado, entonces ve solo esa lista,
  y cada filtro dice cuántos hay; "Actualizar" vuelve a traer las listas sin perder el
  filtro.
- Dado un egresado con la captura marcada "no válida", cuando Pagos abre el panel, entonces
  en "Con recibo emitido" ve "Comprobante rechazado", el motivo y la fecha, hasta que el
  egresado sube otra.
- Dado un inscrito, cuando Pagos abre el panel, entonces ve en "Validado el" la fecha en que
  se validó su pago.
- Dada una captura en revisión, cuando el asistente pulsa "Ver captura", entonces la ve en
  miniatura con cursor de lupa, y al hacer clic se abre grande en una ventana centrada que
  se cierra con "Cerrar" o con Escape.

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] el aviso "Recibo por emitir" lleva el botón "Abrir el panel de pagos" (antes, en un
      commit estructural, extraer `botonDelCorreo`, que ya copian tres correos)
- [x] al confirmar la preinscripción, el aviso a Pagos lleva la dirección de la propiedad
      URL_DEL_PANEL_DE_PAGOS (una sola prueba cubre las dos; el doble de Google trae la
      propiedad, que ahora también pide la confirmación)
- [x] el panel envía con cada inscrito la fecha en que se validó su pago
- [x] el panel envía con cada egresado de "Con recibo emitido" el motivo y la fecha de su
      última captura no válida, si no subió otra
- [x] en "Inscritos", la columna "Validado el" muestra la fecha (en lugar de "Aviso") y el
      mensaje de "Marcar válido" queda en la barra de arriba. Como lo arma la misma función,
      el mensaje de toda acción que cambia al egresado de lista queda arriba con su nombre
      (cambian ocho pruebas de H9 a H11, que lo esperaban en la fila nueva)
- [x] en "Con recibo emitido", el egresado con la captura rechazada muestra "Comprobante
      rechazado", el motivo y la fecha (columna nueva "Captura del pago"; sin rechazo dice
      "Aún no la sube": cambian dos pruebas de H9 que esperaban la fila sin esa columna)
- [x] los filtros por estado muestran solo esa lista y dicen cuántos hay en cada una
- [x] "Actualizar" vuelve a pedir las listas al servidor y conserva el filtro elegido
- [x] con un filtro puesto, el mensaje de cada acción se ve en la barra de arriba aunque el
      egresado pase a otra lista (la barra queda fija arriba al bajar por las listas)
- [x] cada botón del panel muestra el aviso de "procesando" hasta que responde el servidor,
      también si falla la conexión (antes, en un commit estructural, juntar las llamadas al
      servidor en una sola función: llamarAlServidor; también al abrir y con "Actualizar")
- [x] la captura se ve en miniatura con cursor de lupa y, al hacer clic, se abre grande en
      una ventana centrada
- [x] la ventana de la captura se cierra con "Cerrar" o con Escape (el foco va a "Cerrar" al
      abrir y vuelve a la miniatura al cerrar; que Tab no salga de la ventana queda con el
      `inert` de los ordenamientos pendientes)
- [x] en el panel solo "Subir recibo" y "Marcar válido" van en rojo; las demás acciones son
      secundarias (Von Restorff)
- [x] el filtro elegido se distingue de los demás sin usar el rojo de las acciones principales
- [x] el panel usa la paleta del proyecto (texto #1f1f1f, fondo #f6f3f2), sin los azules de H9
- [x] una lista vacía dice que no hay egresados en ella, en lugar de quedar solo con los
      títulos de la tabla (estado vacío; salió en la demostración con un filtro puesto)
- [x] en celular, cada tabla se desplaza de lado dentro de su lista y la página no se sale de
      la pantalla (salió en la demostración a 360 px: faltaba la etiqueta viewport)

De las revisiones de código y de seguridad (25/12, ambas aprobadas sin críticos):
- [x] cada miniatura dice de quién es la captura al lector de pantalla
- [x] el aviso de "procesando" sigue a la vista mientras quede una llamada en curso
      (con el teclado se pueden cruzar dos llamadas)
- [x] una respuesta vieja del panel no reemplaza a una más nueva
- [x] al recargar las listas, la ventana de la captura se cierra (su miniatura ya no existe)
- [x] si la cuenta pierde el acceso con el panel abierto, "Actualizar" retira las listas
- [x] si "Actualizar" falla, el mensaje pide pulsar "Actualizar" (no recargar la página)
- [x] los filtros y "Actualizar" van en una sola fila que se desplaza de lado, así la barra
      fija no tapa las listas (medido: hasta 71 % de la pantalla)
- [x] una fecha dañada en "Validaciones de pago" no tumba el panel: esa fecha queda vacía
      (y la página dice igual "Comprobante rechazado", sin fecha)
- [x] el botón del correo escapa las comillas y el & de la dirección (prueba de guarda: falla
      si se quita el escape de la dirección)
- [x] (estructural) las cinco acciones que cambian al egresado de lista comparten una función
      (enviarLaAccion)
- [x] (estructural) preinscritosDelPanel en funciones más pequeñas
- [x] (cuando H17 esté en main) el panel usa Poppins y el logo de la cabecera, como la app:
      hecho en H18b, abajo

Demostración: el panel en Chromium en escritorio con datos ficticios; luego, en la copia
de prueba con la cuenta de Pagos.

### H18b El panel con la marca (tras unir H16, H17 y H18, 24/12)

Con H17 en main, el panel usa la misma letra y el mismo logo que la app del egresado, y
docs/principios-ux.md suma las secciones de la app y del panel.

- [x] (estructural) docs/principios-ux.md con las tablas de la app (PR #29) y del panel (PR #30)
- [x] (estructural) el empaquetado trata pagos.html como ingreso.html (sin cambiar su contenido)
- [x] el panel usa la letra Poppins incrustada, también en los botones (jsdom hereda la letra
      en los botones, así que la prueba revisa la regla `font-family: inherit`)
- [x] la cabecera del panel muestra el logo blanco de USMP Virtual sobre la franja roja

Pendientes que no entran en H18: `inert` en el panel mientras la ventana de la captura o
el aviso de "procesando" están abiertos (hoy Tab llega a los botones de atrás); que
URL_DEL_PANEL_DE_PAGOS empiece con https:// (la configura el dueño de la app; hoy se escapa
pero no se revisa el esquema).

## Historia actual: H19 La landing con los principios de diseño (Joel, 24/12)

Como Joel, quiero que la landing siga los mismos principios de diseño que la app y el panel,
y que docs/principios-ux.md lo explique, para que todo el sitio se pueda defender con
principios con nombre.

Criterios de aceptación:
- Dado que el egresado pulsa "Inscríbete", cuando la app tarda unos segundos en abrir,
  entonces el botón dice "Abriendo la inscripción…" con una ruedita, como el aviso de
  "procesando" de la app (Nielsen 1).
- Dado que vuelve atrás a la landing, entonces el botón vuelve a decir "Inscríbete".
- Dado el botón blanco de la portada, cuando pasa el ratón encima, entonces cambia de color
  como los demás botones (Nielsen 4).
- docs/principios-ux.md tiene la sección de la landing.

Revisión del 24/12 contra la guía de diseño: ya se cumplían la marca (Poppins, paleta, logo),
Fitts (botones de 52 px, a todo el ancho en el celular), el contraste AA, el foco visible,
los estados (fechas de respaldo y "Pronto anunciaremos las nuevas fechas") y Jakob
(preguntas plegables, WhatsApp flotante). No cambia ningún texto ni imagen aprobados.

- [x] al pulsar "Inscríbete", el botón dice "Abriendo la inscripción…" con una ruedita que gira
- [x] si abre "Inscríbete" en otra pestaña (Ctrl, Cmd o la rueda del ratón), el botón no cambia
- [x] al volver atrás a la landing, los botones vuelven a decir "Inscríbete"
- [x] con "menos movimiento" en el equipo, la ruedita del botón queda quieta
- [x] el botón blanco de la portada cambia de color al pasar el ratón, como los demás
- [x] (estructural) docs/principios-ux.md con la sección de la landing

Revisión de código (24/12): un ALTO y siete BAJOS, todos atendidos.
- [x] (estructural) las pruebas que buscan una regla CSS usan reglaDeEstilo
- [x] si pulsa "Inscríbete" antes de que la landing termine de cargar, el botón sigue diciendo
      "Abriendo la inscripción…" (el navegador avisa con pageshow también en la primera carga)
- [x] Alt+clic (que descarga el enlace) tampoco cambia el botón (prueba de guarda: falla si
      se quita `evento.altKey`)
- [x] la ruedita se ve y gira: la prueba revisa `content` y `@keyframes girar` (guarda: falla
      si se quita cualquiera de los dos)
- [x] (estructural) docs/principios-ux.md: un solo nombre para el naranja `#ff4222`, el
      contraste de letra grande y "sigue la idea" del aviso de la app

## Historia actual: H20 Abrir la inscripción con varias cuentas de Google abiertas (Joel, 31/12)

Como egresado, quiero que la inscripción abra aunque tenga varias cuentas de Google abiertas
en mi navegador, para no quedarme en una pantalla de error que no entiendo.

Qué pasa (31/12): en una laptop con varias cuentas de Google abiertas, Google cambió la
dirección de la app a `/macros/u/6/s/...` y mostró "No se pudo abrir el archivo en este
momento". Google documenta que las apps de Apps Script no admiten varias cuentas abiertas a la
vez y recomienda una ventana de incógnito
(developers.google.com/apps-script/guides/support/troubleshooting). Hay reportes también en
celulares, sobre todo en iPhone. Esa pantalla es de Google: la app no llega a abrir y no puede
mostrar nada en ella.

Decisión técnica: `/inscripcion` es una página propia del sitio de la landing que muestra la
app en un marco (`iframe`), y así queda resuelto lo que faltaba decidir desde H3 (redirección
o marco).
- En Chrome, Edge y Samsung Internet, el atributo `credentialless` abre el marco sin las
  cuentas del navegador, como en incógnito
  (developer.chrome.com/blog/iframe-credentialless). Un marco común no basta: ensayado en
  Chromium el 31/12 con un sitio que imita a Google, el marco común también da el error y el
  marco con `credentialless` abre.
- Safari y Firefox no conocen ese atributo, pero ya bloquean o separan las cuentas de otros
  sitios dentro de un marco.
- El panel de pagos necesita la cuenta de Google de quien entra: ahí no se puede evitar. El
  aviso va en lo que sí controlamos, los correos a Pagos y el mensaje "Sin acceso".

Criterios de aceptación:
- Dado un egresado con varias cuentas de Google abiertas, cuando pulsa "Inscríbete", entonces
  la inscripción abre en `/inscripcion` sin usar esas cuentas.
- Dado que la app tarda, entonces la página dice "Abriendo la inscripción…".
- Dado que la app no abrió en 10 segundos, entonces la página sugiere la ventana de incógnito
  y ofrece el WhatsApp; si la app abre después, ese aviso se quita.
- Dado un asistente de pagos, cuando el panel no le abre o le dice "Sin acceso", entonces
  sabe que debe abrirlo en incógnito solo con su cuenta de Pagos.

### Pruebas (en orden; "go" implementa la primera sin marcar)
- [x] la página de inscripción muestra la app en un marco que se abre sin las cuentas de
      Google del navegador
- [x] mientras abre la app, la página dice "Abriendo la inscripción…" con una ruedita
- [x] la página de ingreso avisa a la página que la muestra que ya abrió
- [x] cuando la app avisa que abrió, "Abriendo la inscripción…" se quita
- [x] si en 10 segundos la app no abrió, la página sugiere la ventana de incógnito y ofrece
      el WhatsApp
- [x] si la app abrió a tiempo, ese aviso no aparece
- [x] si la app abre después de los 10 segundos, el aviso se quita
- [x] la app se puede mostrar dentro del sitio de la landing; el panel de pagos, no
- [x] los botones "Inscríbete" llevan a `/inscripcion`
- [x] los correos a Pagos dicen cómo abrir el panel si no abre
- [x] "Sin acceso" dice qué cuenta usar y cómo

Salieron de las revisiones (31/12: sin hallazgos críticos ni altos):
- [x] si el panel carga pero no logra abrir, también sugiere la ventana de incógnito
- [x] (estructural) la prueba del aviso abre la página de ingreso dos marcos adentro, como
      Google: falla si el aviso va a `parent` en lugar de `top`
- [ ] (seguridad, bajo; antes de usar datos reales) la app no muestra el ingreso si la abre un
      sitio que no es el de la landing ni el de Google (`location.ancestorOrigins`): un sitio
      falso podría rodear la app verdadera con un "paga a esta cuenta". No puede leer lo que
      hay en ella, y copiar la página ya era posible.

Demostración (31/12): las páginas reales en Chromium, en escritorio y en celular, con un sitio
que imita a Google con varias cuentas abiertas. La dirección directa y un marco común dan el
error; desde `/inscripcion` la app abre, y se puede ingresar, subir un archivo y descargar la
DJ. Falta probarlo con Google de verdad: solo se puede en la copia de prueba.

En la copia de prueba (con la aprobación de Joel para subir esta versión):
- Abrir la página `/inscripcion` con la dirección de la copia en la laptop que dio el error,
  sin cerrar las cuentas de Google, y hacer el recorrido hasta descargar la DJ. En la laptop
  basta con un archivo HTML preparado, sin publicar nada.
- Repetirlo en un Android con dos o más cuentas de Google y en un iPhone (Safari). En el
  celular la página debe estar publicada: se hace cuando Joel apruebe publicar el sitio.
- Comprobar que Google no deja mostrar el panel (`?vista=pagos`) dentro de otro sitio.
- Abrir el panel en esa laptop: comprobar el mensaje de "Sin acceso" o el error de Google, y
  que en incógnito, solo con la cuenta de Pagos, abre. Probar si con la forma
  `https://script.google.com/a/macros/usmpvirtual.edu.pe/s/<ID>/exec?vista=pagos` Google elige
  solo la cuenta institucional: si funciona, esa va en `URL_DEL_PANEL_DE_PAGOS`. (No está
  documentada para esto; hay quien reporta que no siempre sirve.)

Antes de publicar:
- Poner en `URL_DE_LA_APP` la dirección de `/inscripcion`, no la de Apps Script: los correos
  al egresado abren la app desde ahí. `URL_DEL_PANEL_DE_PAGOS` sigue siendo la de Apps Script.
- Difundir solo la dirección de la landing o la de `/inscripcion`, nunca la de Apps Script.
- Pagos guarda el panel en sus marcadores y lo abre desde ahí: así no se acostumbra a escribir
  su contraseña después de pulsar un enlace de un correo. Confirmar con la universidad que la
  cuenta de Pagos tiene verificación en dos pasos (revisión de seguridad).

## Historia actual: H22 Ajustes del repaso del 31/12 (Joel)

Como egresado, quiero subir mis documentos en una pantalla y pedir mi recibo en la siguiente,
distinguir con un icono los avisos de que algo falta y recibir mi DJ en el correo de
confirmación, para no confundirme con tantos botones ni quedarme sin mi DJ.

Qué pasó (31/12, repaso en la copia con 00000004): Joel eligió su DNI y su firma sin pulsar
"Subir", pulsó "Documentación lista, emitir recibo" y solo vio el aviso "Antes de pedir tu
recibo, sube tu documento de identidad y tu firma." entre muchos botones. Además olvidó
descargar su DJ, no la encontró en el correo de confirmación (T1) y la app no deja volver a
descargarla. La DJ que salió cabe en una hoja con la firma, en Poppins y con el logo (H16).

Lo que pidió Joel (31/12):
- "Documentación lista, emitir recibo" va en una pantalla siguiente, a la que se llega solo con
  los dos documentos subidos con sus botones; si no, aparece ese mismo aviso.
- Un icono de alerta al costado de los avisos de que algo falta, para que se distingan del
  resto del texto.
- T1 lleva la DJ en PDF adjunta, con una oración al final que lo diga.

Decisiones técnicas:
- La pantalla de documentos termina en "Continuar" (botón principal; los de subir quedan
  secundarios). La página revisa sin ir al servidor lo que el servidor confirmó como subido en
  esta visita. Quien vuelve otro día sin haber pedido su recibo sube los dos otra vez (con la
  firma ya pasaba, pregunta 34). El servidor sigue revisando lo mismo al pedir el recibo.
- "Descargar mi declaración jurada" pasa a la pantalla del recibo: también necesita los dos
  documentos. Arriba, un enlace pequeño vuelve a los documentos para cambiar uno (Nielsen 3:
  antes se podía reemplazar en la misma pantalla).
- El icono va en todo aviso de un paso que no avanzó (falta algo o algo falló), no en las
  confirmaciones. Es un triángulo con signo de exclamación en el rojo de la marca, dibujado en
  la hoja de estilos (SVG) y decorativo para el lector de pantalla: el texto ya dice qué falta.
- T1 adjunta solo la DJ, la misma que se descarga, sin el documento de identidad: un correo
  está menos protegido que la carpeta privada (minimización). Y solo si la firma se subió en
  esta sesión, como la descarga (pregunta 34): quien entra con el documento y la fecha de otro
  y cambia el correo no recibe la firma de esa persona.

Criterios de aceptación:
- Dado un egresado en "Sube tu documento de identidad y tu firma", entonces ve los dos
  selectores con sus botones y "Continuar".
- Dado que no subió los dos con sus botones, cuando pulsa "Continuar", entonces ve "Antes de
  pedir tu recibo, sube ..." con el icono de alerta y sigue en la misma pantalla.
- Dado que subió los dos, cuando pulsa "Continuar", entonces ve "Pide tu recibo de pago" con
  la descarga de su DJ, boleta o factura y "Documentación lista, emitir recibo".
- Dado un aviso de que algo falta o falló, entonces lleva el icono de alerta; una
  confirmación, no.
- Dado que confirma su preinscripción, entonces T1 llega con su DJ en PDF y una oración que
  lo dice.

### Pruebas (en orden; "go" implementa la primera sin marcar)
La pantalla del recibo:
- [x] al llegar a los documentos, la página muestra "Continuar" como botón principal y no
      muestra el recibo ni la descarga de la DJ
- [x] "Continuar" sin los dos documentos subidos dice cuáles faltan y no avanza, aunque estén
      elegidos
- [x] un archivo que el servidor no aceptó no cuenta como subido (ya lo cumplía: prueba de
      guarda, comprobada con una mutación)
- [x] con los dos subidos, "Continuar" muestra "Pide tu recibo de pago" con la descarga de la
      DJ y el recibo, y oculta los documentos
- [x] el enlace "Cambiar mi documento o mi firma" vuelve a los documentos
- [x] al confirmar la preinscripción, o si la sesión vence, la pantalla del recibo se oculta
- [x] la siguiente persona en la misma computadora empieza sin documentos subidos

El icono de alerta:
- [x] el aviso de "Continuar" sin documentos lleva el icono de alerta
- [x] la confirmación de un archivo subido no lleva el icono (va en la prueba siguiente)
- [x] el aviso de un paso que no avanzó lleva el icono, y se quita cuando el paso avanza
- [x] los avisos que da la página sin ir al servidor (archivo sin elegir, archivo pesado, sin
      conexión) llevan el icono
- [x] mientras sube un archivo, el aviso no lleva el icono (prueba de guarda, comprobada con
      una mutación)
- [x] un ingreso no reconocido lleva el icono; uno correcto, no
- [x] al volver a entrar con la captura del pago no válida, el aviso lleva el icono

La DJ en T1:
- [x] T1 puede terminar con la oración que dice que va la DJ adjunta
- [x] al confirmar la preinscripción, T1 lleva la DJ en PDF como declaracion-jurada.pdf, sin
      el documento de identidad
- [x] si la firma no se subió en esta sesión, T1 sale sin la DJ y sin esa oración

Salieron de las revisiones (31/12: sin hallazgos críticos):
- [x] (código, alto) la confirmación de cada paso no lleva el icono: hoy solo una prueba fija
      una clave de CLAVE_DE_EXITO (prueba de guarda, comprobada con una mutación por clave)
- [x] (código, medio) al subir los dos documentos, el aviso "Antes de pedir tu recibo, ..." se
      quita sin tener que volver a pulsar "Continuar"
- [x] (código, medio) al subir otra captura del pago, el aviso de la captura no válida se quita
- [x] (seguridad, bajo) T1 y la descarga llevan la DJ solo si la firma vigente es la que se subió
      en esta sesión: la marca de la caché guarda el ID del archivo, no solo "subida"
- [x] (seguridad, bajo) si falla preparar la DJ para T1, la preinscripción y los correos siguen,
      T1 sin la DJ, y se registra: antes quedaba anotada sin T1 ni aviso a Pagos
- [x] (estructural) los pasos hasta la pantalla del recibo pasan a src/test/pagina-de-ingreso.ts
      y la prueba de "un solo botón principal" visita esa pantalla (comprobada con una mutación)
- (seguridad, medio) Si el egresado escribe mal su correo nuevo en H4, la DJ con su firma le
  llega a otra persona. Ya pasaba con el recibo y con los accesos a Canvas (T3). Pregunta 56:
  Joel (31/12, tarjeta) eligió pedir el correo nuevo dos veces.

Pregunta 56: el correo nuevo se escribe dos veces (Joel, 31/12). Decisión técnica: lo revisa
la página antes de enviar. Es una ayuda contra el error de tipeo, no un candado: quien
manipula la página solo se equivoca a sí mismo. Mayúsculas y espacios no cuentan.
- [x] al escribir un correo nuevo aparece "Vuelve a escribir tu correo nuevo"; con el campo del
      correo vacío (sin cambio) no se ve
- [x] si los dos correos no coinciden, la página no envía los datos y avisa, con el icono de
      alerta, que no coinciden
- [x] los dos coinciden aunque difieran en mayúsculas o espacios al inicio o al final
- [x] la siguiente persona que entra no ve el campo repetido ni lo que escribió la anterior
- (seguridad, bajo; para la universidad) MailApp guarda en "Enviados" de la cuenta dueña una
  copia de cada T1 con la DJ adjunta: va en la pregunta de conservación de H6.
- (código, bajo) Un commit de H22 (f99a96c) mezcló un retorno temprano con la conducta nueva:
  nota para la disciplina Tidy First.

En la copia de prueba (con la aprobación de Joel para subir esta versión): repetir la parte 1
con otro egresado ficticio (elegir los archivos sin subirlos y pulsar "Continuar"; luego
subirlos y seguir) y revisar que T1 llegue con la DJ adjunta.

## Historia actual: H23 Confirmar antes de validar un pago (Joel, 31/12)

Como asistente de pagos, quiero que "Marcar válido" me pida confirmar, para no inscribir por
error a un egresado ni enviarle sus accesos a Canvas.

Origen: en la parte 2 del repaso (31/12), Joel marcó "válido" por accidente una captura que
quería rechazar. Ese clic inscribe al egresado y le envía T3 con sus accesos, y no se puede
deshacer. Joel aceptó (31/12) la propuesta de pedir confirmación.

Decisiones técnicas:
- Una ventana dentro del panel, con la marca, en lugar del `confirm()` del navegador: se ve
  igual en todos los navegadores y se puede probar.
- Al abrirse, el foco va a "Cancelar": un Enter apurado no valida (Nielsen 5).
- Solo en "Marcar válido". "Marcar no válido" ya pide elegir un motivo, y el egresado puede
  subir otra captura.
- El servidor no cambia: su candado (`idDelArchivo`) sigue igual.

Criterios de aceptación:
- Dado un comprobante en revisión, cuando el asistente pulsa "Marcar válido", entonces ve
  "¿Validar el pago de <nombre>?" con el aviso de que quedará inscrito y recibirá sus accesos
  a Canvas, y todavía no se marca nada.
- Cuando pulsa "Sí, validar el pago", se marca como hoy. Cuando pulsa "Cancelar" o Escape,
  la ventana se cierra sin marcar.

### Pruebas (en orden)
- [x] (estructural) las pruebas del panel pulsan "Marcar válido" con una función común
- [x] al pulsar "Marcar válido" se abre "¿Validar el pago de <nombre>?" con el aviso de los
      accesos, y el servidor no recibe nada
- [x] "Sí, validar el pago" marca la captura que vio el asistente y cierra la ventana
- [x] "Cancelar" cierra la ventana sin marcar y deja "Marcar válido" disponible
- [x] Escape también cancela
- [x] al abrirse, el foco va a "Cancelar"; al cerrarse, vuelve a "Marcar válido"

Salieron de las revisiones (31/12: sin hallazgos críticos ni altos):
- [x] (código, medio; seguridad, bajo) al recargar las listas, la ventana de confirmación se
      cierra y "Sí, validar el pago" ya no marca: si no, el aviso del servidor se escribía en
      una fila que ya no está y el asistente no veía nada
- [ ] (estructural) el comentario del doble clic y un ayudante para el servidor de las pruebas
- (accesibilidad, bajo) las dos ventanas del panel dicen ser modales, pero Tab sale de ellas:
  dejar `inert` la página de atrás. Ya pasaba con la captura; va en "Ordenamientos pendientes".

## Ordenamientos pendientes (Tidy First, "más tarde")

- (H23, accesibilidad) Las ventanas del panel (captura en grande y confirmación) dicen ser
  modales (`aria-modal`), pero Tab sale de ellas a la página de atrás: dejar `inert` el
  `<main>` mientras haya una abierta, y probarlo si jsdom lo permite.
- (Hecho en H4) `hoja.ts`, que ya usaban `src/ingreso/`, `src/calendario/` y
  `src/confirmar-datos/`, pasó a `src/hojas/`.
- (H3, revisión) Las cuatro fechas de una convocatoria se nombran a mano varias veces en
  `bd-calendario.ts` y en `convocatoriaEnPalabras`. Recorrerlas sin perder la revisión de
  tipos (que hoy da cada `instanceof Date`).
- `npm run tipos` revisa solo `src/`: `harness/reglas/` tiene errores de tipos propios.
- (H22, revisión) `ingreso.html` pasó las 800 líneas: separar los estilos o el script en
  archivos que el empaquetador junte.
- (H22, revisión) Unas diez pruebas de la página envían el formulario del recibo o de la
  descarga desde la pantalla de documentos, con el formulario oculto: llevarlas por
  `llegarAlRecibo`.
  Corregirlos es cambiar el harness y requiere la aprobación de Joel.
- (Hecho en H4) `ingresar` buscaba al egresado dos veces y `ResultadoDeIngreso` admitía
  estados incoherentes: ahora busca una sola vez y el resultado es una unión discriminada.
- (H4, revisión) `reconocerEgresado` y el tipo `Reconocimiento` quedaron sin uso fuera de
  las pruebas desde que `ingresar` busca una sola vez. Quitarlos obliga a reescribir esas
  pruebas sobre `ingresar` o `buscarEgresados`: avisar a Joel antes.
- (H4, revisión) Datos de prueba repetidos: los títulos de "Datos actualizados",
  `SIN_CAMBIOS` y la egresada base están en varios archivos de prueba. Llevarlos a
  `src/test/dobles-de-google.ts`.
- (H5) `ocultarDocumento` (DJ) y `ocultarCelular` (H4) hacen lo mismo con distinta cantidad
  de asteriscos: unirlas si aparece un tercer dato que ocultar así.
- (Hecho antes de H7) `src/apps-script/punto-de-entrada.ts` llegó a unas 600 líneas: ahora
  cada paso tiene su archivo (`paso-ingreso.ts`, `paso-confirmar-datos.ts`,
  `paso-declaracion-jurada.ts`, `paso-subir-documentos.ts`) y lo que comparten está en
  `compartido.ts` y `sesion.ts`.
- (H6) Al subir un archivo, `guardarEnLugarDelAnterior` lee la pestaña "Documentos subidos"
  dos veces (para el archivo vigente y para los títulos). Leerla una vez si crece. (H7: al
  descargar la DJ se lee cinco veces.)
- (H7, revisión) `subirDocumento` y `descargarDeclaracion` revisan igual "sesión vigente y
  DJ aceptada": extraer esa revisión a `sesion.ts` antes de que H8 la use por tercera vez.
- (H7, revisión) El título "Declaración jurada de participación del taller de
  investigación" está en la página y en el PDF: llevarlo a `anexo-3.ts` con la frase "Yo, ...".
- (H6) Cada paso de la página limpia a mano sus restos de la persona anterior (datos, DJ,
  documentos). Si llega un cuarto paso, juntar esa limpieza en un solo lugar.
- (H7) `src/apps-script/ingreso.test.ts` pasó las 1200 líneas: separarlo por paso
  (ingreso, datos, DJ, documentos, descarga) y llevar sus ayudantes (`servidorEnMemoria`,
  `servidorQueTarda`, `llegarALosDocumentos`...) a `src/test/`.
- (H7) Las pruebas de `paso-descargar-declaracion.test.ts` repiten ayudantes de las de
  `paso-subir-documentos` (aceptar la DJ, subir archivos, archivos ficticios): llevarlos a
  `src/test/`.
- (H7) La frase "Yo, ... identificado(a) con documento N.º ..." está en la página y en el
  PDF: si cambia otra vez, dejarla en un solo lugar, como el Anexo 3.
- (H7) `guardarEnLugarDelAnterior` sirve a H6 y a H7 y vive en `paso-subir-documentos.ts`:
  pasarla a un archivo propio si la usa un tercer paso.
- (Hecho en H10) El candado del script se repetía en siete lugares: ahora todos usan
  `conElCandado(accion)` de `compartido.ts`, que además aplica los cambios de la hoja antes
  de soltarlo. Sigue pendiente: `leerDocumentosConDeuda(..., (aviso) => console.warn(aviso))`
  se repite en cinco lugares.
- (H9b, revisión) `avisarDeLaDeuda` y `emitirRecibo` siguen los mismos pasos (guardar el
  archivo, enviar el correo, papelera si falla, anotar la fila). H10 no los repite (avisa
  a Pagos después de anotar): juntarlos si H11 los repite.
- (H10, revisión) El botón rojo de los correos está copiado en `aviso-del-comprobante.ts`
  y `correo-del-recibo.ts`: extraer `botonDelCorreo(url, texto)` si aparece un tercero.
- (H10, revisión) En `paso-panel-de-pagos.ts`, el conjunto `enRevision` se llama igual que
  la lista que devuelve el panel: renombrarlo `documentosEnRevision` y poner al día el
  comentario de `preinscritosDelPanel`.
- (H10, revisión) `conLaPreinscripcion` (`paso-ingreso.ts`) repite la forma de la
  respuesta en sus tres casos: armarla una vez.
- (H10, revisión) El doble de Google da códigos de sesión de 17 caracteres y los reales
  tienen 36: hacer que dé el largo real para que una prueba no vuelva a esconder ese
  límite.
- (H10, preguntar a Joel con H11) En el panel, la columna "Comprobante" dice boleta o
  factura (H8) y ahora convive con la captura de pago: ¿llamarla "Boleta o factura"?
- (H9b, revisión) En `pagos.html`, `formularioDeLaDeuda` copia de `formularioDelRecibo` la
  lectura del archivo, el botón que se desactiva y los errores: extraer una función común
  antes de que H11 agregue otro formulario.
- (H9b, revisión) `pagos@usmpvirtual.edu.pe` está escrito en el correo B3 y en el aviso de
  H2: dejarlo en una constante si aparece una tercera vez. (H11: ya aparece en el T3.)
- (Hecho en H18, con la nota de H10 de arriba) El botón rojo ya está en tres correos
  (recibo, aviso a Pagos y B4): extraer `botonDelCorreo(url, texto)`.
- (H11, revisión) `pagos.html` copia la lista de motivos de `motivo-no-valido.ts` (y el
  largo de 200): que `abrirPanelDePagos` se los entregue a la página.
- (H11, revisión) `marcarComprobanteValido` y `marcarComprobanteNoValido` repiten el
  arranque (cuenta, permiso y solicitud): extraerlo.
- (H11, revisión) `subirComprobanteDePago` lee "Validaciones de pago" dos veces antes del
  candado: leerla una vez.
- (H17, revisión de seguridad, bajo) "Terminar" llama a cerrarSesion antes de limpiar: si
  la llamada lanzara un error al instante (una función que falta en el servidor), no
  limpiaría. Con el paquete completo no pasa; limpiar primero cuando se toque ese código.
- (H17, revisiones, bajo) Una respuesta del servidor que llega después de "Terminar" se
  muestra igual (hoy solo textos genéricos): ignorarla si la sesión cambió desde el envío.
  El aviso de "procesando" para el ratón pero no el teclado, y con dos envíos a la vez el
  primero que responde lo oculta: poner `inert` en `<main>` mientras se ve, o contar las
  llamadas pendientes.
- (H16 y H17) El armado del `@font-face` de Poppins está en la DJ (`letraIncrustada`) y en
  `empaquetar.ts` (`letraPoppins`): unificarlo cuando ambas ramas estén en main.
- (H11, revisión, comentario ya corregido) La regla "empieza con letra o número" del texto
  de "Otro" no evita fórmulas (la hoja guarda `otro: ...`) y rechaza textos como "¿Monto…?":
  preguntar a Joel si se quita.
- (H16, revisión) `leerElLogo` ya sirve a los correos y a la DJ pero sigue en `correo.ts`:
  moverlo a `compartido.ts`.
- (H16, revisión de seguridad) El logo de `ID_LOGO_CORREO` se incrusta sin revisar que sea
  PNG o JPG ni su peso: si la propiedad apuntara por error a otro archivo, iría en cada DJ
  y en cada correo. Revisarlo como `revisarArchivo`, con un peso máximo; si no cumple,
  sale sin logo y se registra el motivo.
- (H21) ABRIR_ANTES_PARA_PRUEBAS ya no hace falta: en la copia de prueba basta con poner un
  inicio anterior en su BD_Calendario. Quitarla simplifica la entrada y evita que quede puesta
  por error en la app real, pero borra sus tres pruebas: avisar a Joel antes.
- (H16, revisión) Un JPG con bytes de relleno 0xFF entre marcas (los permite la norma) no
  da medidas y la firma va con el ancho del recuadro: inofensivo, y raro en fotos.

## Preguntas abiertas para el cliente

Se preguntan de a una o dos, en este orden, a medida que se llega a cada historia.

1. (Respondida el 11/12: ver abajo.)
2. (Respondida el 12/12: ver abajo.)
3. (Respondida el 19/12: ver abajo.)
4. (Respondida el 19/12: ver abajo.)
5. (Respondida el 19/12: ver abajo.)
6. (Respondida el 13/12: ver abajo.)
7. (Respondida el 19/12: ver abajo.)
8. (Respondida el 19/12: ver abajo.)
9. (Respondida el 19/12: ver abajo.)
10. (Respondida el 13/12: ver abajo.)
11. (Respondida el 19/12: ver abajo.)
12. (Respondida el 12/12: ver abajo.)
13. (Respondida el 12/12: ver abajo.)
14. (Respondida el 12/12: ver abajo.)
15. (H2, para la universidad) ¿Cuánto tiempo se conserva la pestaña Deudas después del
    piloto? ¿Se borra después del 03/02/2027?
16. (Respondida el 12/12: ver abajo.)
17. (Respondida el 19/12, P25 y P26) La landing publica las tres condiciones de la
    declaración jurada en lugar de "Aplica TyC". Si una convocatoria no llega al mínimo de
    10 grupos, sin importar cuántos integrantes tenga cada grupo, se extiende la fecha de
    inicio, y la landing lo dice. Ver H3, "Respuestas de Joel del 19/12".
18. (Respondida el 19/12, P27) Las etapas siguen el cronograma del documento del taller:
    I = semanas 1 a 6 y II = semanas 7 a 12.
19. (Respondida el 19/12, P42) Cuando ya cerró una convocatoria y BD_Calendario aún no tiene
    la siguiente, la landing dice "Pronto anunciaremos las nuevas fechas", sin botón
    "Inscríbete", y mantiene el botón de "Contáctanos" y el botón flotante de WhatsApp.
20. (Respondida el 13/12: ver abajo.)
21. (Respondida el 19/12: ver abajo.)
22. (Respondida el 19/12: ver abajo.)
23. (Respondida el 19/12: ver abajo.)
24. (Respondida el 19/12: ver abajo; los textos los redacta Ventas.)
25. (H4, para la universidad) ¿Cuánto tiempo se conserva el historial de la pestaña
    "Datos actualizados"? ¿Y el de "Recordatorios" (H12: documento y fecha de cada envío),
    "Ingresos" y "Abandonos avisados" (H13), y los correos con nombres y celulares que guarda
    cada asesor de Ventas? ¿Quiénes pueden ver BD_Inscripciones, que ahora guarda los datos
    de contacto corregidos?
26. (H4, para la universidad) ¿Hace falta un aviso de privacidad (deber de información de
    la Ley N.° 29733) junto al formulario donde el egresado escribe sus datos nuevos?
27. (Respondida el 13/12: ver abajo.)
28. (Respondida el 13/12: ver abajo.)
29. (Respondida el 13/12: ver abajo.)
30. (Respondida el 13/12: ver abajo.)
31. (Respondida el 13/12: ver abajo.)
32. (Respondida el 13/12: ver abajo.)
33. (Respondida el 19/12, P28) El punto 5 de la DJ pasa a "estaré sujeto a las evaluaciones
    del avance del trabajo de investigación", en la página y en el PDF. (El punto 10 habla
    de la sustentación de una tesis y se deja igual.)
34. (Respondida el 14/12: ver abajo.)
35. (H7, para la universidad) ¿Basta el DNI y la fecha de nacimiento para descargar un
    documento con la firma y los datos completos? ¿Cuánto tiempo se conserva cada DJ firmada
    (hoy la anterior va a la papelera y Drive la borra a los 30 días)? ¿Tiene valor de firma
    la imagen pegada en el PDF?
36. (Respondida el 14/12: ver abajo.)
37. (H7b, para la universidad) El documento de identidad queda dos veces en la carpeta
    privada: como lo subió el egresado y dentro del PDF único. ¿Se conservan los dos? Cuando
    el egresado lo reemplaza, el anterior va a la papelera y Drive lo borra a los 30 días:
    ¿es suficiente? ¿Hasta cuántas páginas puede tener el documento (hoy, 10)?
39. (H9, sin apuro) Con una cuenta de Pagos compartida, el registro no sabe cuál de los dos
    asistentes emitió un recibo o validó un pago. ¿Basta así, o el panel les pide elegir
    su nombre en cada acción?
40. (H11, para la universidad) El correo T3 lleva la contraseña de Canvas, que Joel sube a
    la pestaña "Accesos". ¿La USMP la envía así hoy, y se pide cambiarla en el primer
    ingreso?
41. (H9, para Joel) ¿El número del recibo de SAP siempre tiene la forma serie y
    correlativo (como B001-0000001)? Con eso el panel puede revisar el número. Y tu
    cuenta de supervisión, ¿solo mira el panel o también puede emitir recibos? (Hoy puede.)
42. (H9, sin apuro) ¿Cómo se reparten los dos asistentes a los pendientes? Si los dos
    suben un recibo para el mismo egresado, el segundo ve "Otro asistente ya subió un
    recibo" y debe recargar la página.
43. (H9b, para la universidad) ¿Cuánto tiempo se guardan las capturas de deuda en la
    carpeta privada? ¿Van a la papelera cuando el egresado queda "sin deuda"? (Hoy se
    quedan.) Se suma a la 15: la pestaña Deudas ahora guarda el historial de marcas, con
    fecha y cuenta. La captura llega al correo que el egresado escribió en la app, que se
    protege solo con documento y fecha de nacimiento (como en la 35).
44. (H10, para Joel, sin apuro) Si el egresado sube una captura equivocada, ¿puede subir
    otra mientras Pagos no la revisa? Hoy no: escribe por WhatsApp y Pagos la marca "no
    válido" (H11), y ahí sube la correcta.
45. (H10, para la universidad) ¿Cuánto tiempo se guardan las capturas de pago en la
    carpeta privada? Pueden mostrar datos bancarios o el nombre de otra persona (si pagó un
    familiar). Hoy se guardan tal como llegan, con los datos internos de la foto (fecha,
    modelo del teléfono y, a veces, ubicación): ¿hay que quitarlos?
47. (H11, para Joel) Si Pagos marca "no válida" una captura el 04/02 o después (P38), ¿qué
    pasa con ese egresado? Hoy el correo B4 le dice "Sube un nuevo comprobante hasta el 3 de
    febrero" y la app ya no lo deja entrar. ¿Se le da un plazo extra, o Pagos lo atiende por
    WhatsApp? (Revisión de código.)
48. (H11, para Joel, sin apuro) ¿"Marcar válido" se activa solo después de abrir "Ver
    captura"? Así nadie valida un pago sin mirar la captura (revisión de seguridad).
50. (Respondida el 20/12: ver abajo.)
51. (H11, para Joel, sin apuro) Cuando un preinscrito cambia su correo, ¿se avisa también al
    correo anterior? Así, si alguien lo cambió sin permiso, el egresado se entera antes de
    que el T3 lleve sus accesos a otro buzón (revisión de seguridad).
52. (H11, para Joel) ¿A quién le cargas los accesos en "Accesos": a todos los preinscritos,
    a los que tienen una captura en revisión, o a los que Pagos te avisa? Hoy el panel le
    dice a Pagos "Márcalo válido cuando estén", pero no avisa a nadie (revisión de código).
53. (H17, para Joel, sin apuro) En una computadora compartida, la DJ descargada queda en la
    carpeta de descargas. ¿La pantalla de "¡Gracias!" debería recordar que hay que borrarla?
    (Revisión de seguridad.)
54. (Respondida el 30/12: ver abajo.)
55. (H21, para Joel, sin apuro) ¿Alguien más, además de ti, cambiará las fechas en
    BD_Calendario? Está en el mismo archivo que BD_Egresados y "Accesos", y Google comparte el
    archivo entero: quien lo edite vería los datos y las contraseñas de los egresados. Si lo
    hará otra persona, conviene pasarla a un archivo propio (solo cambia una propiedad de la
    app). Mientras tanto, proteger la pestaña (revisión de seguridad).
56. (H22, para Joel) Cuando el egresado cambia su correo, ¿se lo pedimos dos veces? Si lo
    escribe mal, la DJ con su firma (T1), el recibo y sus accesos a Canvas (T3) le llegarían a
    otra persona, y no puede notarlo porque la app muestra el correo en parte oculto.
    **Respondida (Joel, 31/12, tarjeta): sí, pedirlo dos veces.** Va en H22.

### Respondidas

- (Pregunta 54, Joel, 30/12.) Todos los asesores de Ventas usan un correo
  `@usmpvirtual.edu.pe`: la app no le envía el resumen a ningún otro, porque un dominio mal
  escrito llevaría nombres y celulares de egresados a un extraño. Ver H13.

- (Pregunta 50, Joel, 20/12.) La pestaña "Accesos" va en Egresados | USMP Virtual, no en un
  archivo aparte. La propiedad ID_ACCESOS_A_CANVAS lleva el ID de ese archivo. Ver H11,
  "Antes de publicar".
- (Pregunta 49, Joel, 20/12.) Si Pagos valida a alguien que aún no tiene su fila en
  "Accesos", el panel no lo deja validar hasta que esté: así todo T3 lleva usuario y
  contraseña.
- (Pregunta 38, Joel, 20/12.) El enlace de Canvas es el mismo para todo el piloto:
  https://usmp.instructure.com, y no hay pestaña "LMS". Joel crea la pestaña "Accesos" en
  Egresados | USMP Virtual con ID, Apellido Paterno, Apellido Materno, Nombres, Mes y Año
  (los dos del inicio del taller), Usuario y Contraseña. Ver H11.
- (Pregunta 46, Joel, 20/12.) Después de una captura "no válida", Pagos sí puede
  reemplazar el recibo (por ejemplo, si la captura no correspondía porque el recibo salió
  mal). Así quedó en H11.
- (Preguntas 3 a 5, 7 a 9, 11 y 21 a 24, Joel, 19/12, en el documento "Preguntas de negocio
  para avanzar hasta el viernes 18/12", P1 a P53.) Pagos: los dos asistentes usan una
  cuenta compartida, que recibe los avisos y entra al panel, y Joel también entra (3). Un
  solo recibo de S/ 4,600, en un solo pago (4). Quien regulariza su deuda antes del 03/02
  sigue con su inscripción (5). T3 sigue el borrador B5, con los accesos a Canvas (7).
  Abandono: 48 horas en el mismo paso, resumen diario a las 8 a. m. a los asesores de la
  pestaña "Asesores de ventas" (3, 8). Los comprobantes subidos hasta el 03/02 a las
  11:59 p. m. se validan aunque sea después (9). Ante un bloqueo, Ventas pide esperar unas
  horas y, si urge, el equipo técnico lo quita (11). IA1 usa las preguntas frecuentes de la
  landing y un asesor revisa 10 respuestas cada lunes (21); su registro se guarda hasta
  tres meses después del cierre (22). Los destinatarios de IA2 van en las propiedades del
  script (23). Los mensajes de rescate los redacta Ventas con Gemini y los aprueba Joel
  (24). Las decisiones que cambian cada historia están en H8 a H15 y en "Para enero".

- (Pregunta 36, H7b, 14/12) El egresado descarga solo su DJ, como en H7. El PDF único con
  la DJ y el documento de identidad queda solo en la carpeta privada: el egresado ya tiene
  su documento, y así quien conozca el DNI y la fecha de nacimiento de otro no se lleva la
  imagen de su DNI.

- (Pregunta 34, H7, 14/12) Al volver a entrar, el egresado sube su firma otra vez para
  descargar la DJ: la DJ solo se descarga en la sesión en que se subió la firma. Así, quien
  conoce el DNI y la fecha de nacimiento de otro egresado no se lleva su firma ni sus datos
  completos (lo encontró la revisión de seguridad).

- (Pregunta 29, H5 y H7, 13/12) La DJ dice "Taller Trabajo de Investigación" donde el Anexo
  3 dice "taller de tesis", y el precio "S/ 4,600" en lugar de "S/. 4600", en pantalla y en
  el PDF.

- (Pregunta 6, H7, 13/12) Se quita el recuadro de la huella: el PDF de la DJ lleva solo la
  firma que subió el egresado. No se pide la huella, que es un dato biométrico (sensible
  según la Ley N.° 29733).

- (Pregunta 32, H6, 13/12) El DNI se pide por ambas caras, en un solo archivo: un PDF con
  las dos caras (por ejemplo, con el escáner del celular) o una foto de la copia, como la
  copia de DNI que la USMP suele pedir. La página lo dice al pedir el documento.

- (Pregunta 31, H5 y H6, 13/12) El egresado acepta la DJ antes de subir su documento de
  identidad y su firma: se mantiene el orden datos, DJ, documento y firma. El PDF de la DJ
  (H7) se arma al final, con el documento ya subido.

- (Pregunta 30, H5, 13/12) Quien no tiene correo o celular registrado en BD_Egresados debe
  escribirlos en "Confirma tus datos" para seguir a la DJ: la DJ siempre lleva los dos.

- (Pregunta 28, H5, 13/12) En la DJ del Anexo 3, "Dirección" se refiere a la dirección de
  correo electrónico. La DJ en línea dice "Correo electrónico" y lleva el correo que el
  egresado confirmó o actualizó; el PDF de H7 se completa con ese correo.

- (Pregunta 27, 13/12) Quiénes pueden ver el archivo de egresados, que tiene el documento
  y la fecha de nacimiento con los que se entra a la app: Joel decidió que lo sigan viendo
  los colaboradores con cuenta institucional de USMP Virtual, porque son de confianza. El
  bloqueo por intentos fallidos (H1) sigue protegiendo el ingreso.

- (Pregunta 10, H4, 13/12) No se pide un código enviado al correo ya registrado antes de
  cambiar el correo o el celular: Joel considera que agrega complejidad a la experiencia
  del egresado. Basta con el documento y la fecha de nacimiento. El bloqueo por intentos
  fallidos (H1) sigue siendo la protección del ingreso.

- (IA, 13/12) La cuenta de la API de Claude ya existe: la creó el equipo de Sistemas con
  una cuenta institucional de administrador y se puede usar desde enero de 2027. Su correo
  no va en este repositorio. Decisión técnica: Sistemas crea en esa cuenta un espacio de
  trabajo (workspace) solo para el sistema de inscripción, con su propia clave y un tope de
  gasto de US$ 20 al mes (Joel, 13/12). El uso esperado ronda los US$ 10 al mes; si se
  llega al tope, el asistente ofrece el WhatsApp de Ventas. La clave se guarda únicamente
  en la propiedad `CLAVE_API_CLAUDE` del script; nunca se envía por correo, chat ni se sube
  al repositorio.

- (H3, 12/12) Los egresados deben conformar grupos de trabajo de mínimo dos integrantes: el
  Trabajo de Investigación se desarrolla en grupo, por la complejidad y profundidad del
  tema. Cómo sabe la app quiénes forman cada grupo se verá con Joel cuando una historia lo
  necesite.

- (H2, 12/12) En la columna "Programa" de BD_Egresados, la maestría aparece como
  "MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)".
- (H3 y H2, 12/12) El WhatsApp de Ventas es +51 963 896 895.
- (H2, 12/12) La pantalla de quien tiene deuda dice que tiene una deuda pendiente con la
  USMP y le da pagos@usmpvirtual.edu.pe. Joel eligió este texto en lugar del mensaje
  neutro, sabiendo que el DNI y la fecha de nacimiento los conocen familiares y conocidos.

- (H1, 12/12) El registro de intentos fallidos de un documento se borra 24 horas después
  del último fallo, salvo que haya un bloqueo vigente (con un bloqueo de 6 horas como
  máximo, nunca lo hay a las 24 horas).

- (H1, 11/12) Joel confirmó la fila de títulos de BD_Egresados, que es una pestaña del
  archivo "Egresados | USMP Virtual". El número de documento es la columna "ID". La app
  pertenecerá a la cuenta institucional del área de investigación; su correo va en la
  configuración del script, no en el repositorio.
- (H1, 11/12) Además del documento, se pide la fecha de nacimiento en formato dd/mm/aaaa
  como pregunta de seguridad antes de entrar a la app.
- (H2 y H9b, 11/12) Quien aún no tiene la deuda revisada puede avanzar y el asistente la
  revisa antes de emitir el recibo. Si encuentra una deuda, el egresado recibe un correo con
  la captura de la deuda y el correo pagos@usmpvirtual.edu.pe.
