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
- `docs/ia.md`: cómo y con qué límites usa IA generativa el sistema.
- `docs/bd-egresados-datos-actualizados.md`: cómo BD_Egresados muestra los datos que
  corrige el egresado.

## Requisitos para desarrollar

- Node.js 22.22.2 o superior (lo pide jsdom, que simula el navegador en las pruebas).
- `npm ci` instala las herramientas; `npm test` ejecuta las pruebas.
- `npm run empaquetar` deja en `dist/` lo que se sube a Apps Script con clasp.
- La landing del taller es `src/landing/index.html`, una página estática para GitHub Pages,
  con su tipografía en `src/landing/fuentes/` (Poppins, licencia OFL) y sus imágenes en
  `src/landing/imagenes/`: se publican juntas. Sus botones "Inscríbete" llevan a
  `src/landing/inscripcion/index.html`, que muestra la app en un marco sin las cuentas de
  Google del navegador (con varias abiertas, Google no abre las apps de Apps Script) y sugiere
  la ventana de incógnito si la app no abre. Las dos páginas llevan un marcador:
  `prepararLanding` (en `src/landing/preparar-landing.ts`) pone la dirección de la app web
  publicada antes de publicarlas. Al abrirse, la landing pide a esa app las fechas de
  la convocatoria vigente (`?datos=calendario`); si no responde, quedan las fechas escritas
  en la página. Si BD_Calendario no tiene una convocatoria vigente, la app responde
  `{"sinConvocatoria": true}` y la página dice "Pronto anunciaremos las nuevas fechas": oculta
  lo marcado con `data-con-convocatoria` (fechas, plazo y botones "Inscríbete") y mantiene el
  contacto y el botón flotante de WhatsApp.

## Propiedades del script (Apps Script)

La app lee su configuración de las propiedades del script (Configuración del proyecto en
Apps Script). Sus valores nunca se escriben en este repositorio:

- `ID_BD_EGRESADOS`: el ID del Google Sheet que tiene la pestaña BD_Egresados.
- `ID_ACCESOS_A_CANVAS`: el ID del Google Sheet con la pestaña `Accesos`, que llena Joel a
  mano con el usuario y la contraseña de Canvas de cada egresado, antes de que Pagos valide
  su pago. La pestaña va en el mismo Sheet de BD_Egresados, así que esta propiedad lleva el
  mismo ID que `ID_BD_EGRESADOS`. Tiene las columnas `ID`,
  `Apellido Paterno`, `Apellido Materno`, `Nombres`, `Mes`, `Año`, `Usuario` y `Contraseña`
  (la app usa `ID`, `Usuario` y `Contraseña`; si un egresado tiene varias filas, vale la
  última, así que una fila de corrección se llena completa). Da formato de texto sin formato
  a las columnas `ID`, `Usuario` y `Contraseña`: un número pierde los ceros iniciales. Pagos
  no puede marcar válido a quien aún no tiene su fila completa: el correo T3 lleva esos
  accesos. Ojo: Google Sheets comparte el archivo entero, no una pestaña, así que quien pueda
  abrir el archivo ve las contraseñas (proteger la pestaña solo impide editarla).
- `ID_BD_INSCRIPCIONES`: el ID del Google Sheet BD_Inscripciones, de la cuenta dueña de la
  app. Tiene la pestaña `Deudas`, con las columnas `ID` (número de documento) y `Deuda`
  (lista desplegable: `con deuda` / `sin deuda`). Protege la pestaña para que solo Pagos
  la edite. También tiene la pestaña `Datos actualizados`, donde la app anota los datos
  de contacto que corrige el egresado, con las columnas `ID`, `Fecha`, `Nombres`,
  `Apellido Paterno`, `Apellido Materno`, `Correo personal` y `Teléfono`. Cada fila guarda
  solo lo que cambió (lo demás queda vacío) y la app usa el dato más reciente de cada
  egresado. Da formato de texto sin formato a las columnas `ID` y `Teléfono`, para que
  Sheets no quite ceros a la izquierda ni el signo `+`. Nadie escribe a mano en esta
  pestaña. La pestaña `Datos vigentes` calcula con fórmulas el dato más reciente de cada
  egresado para que BD_Egresados lo muestre: ver `docs/bd-egresados-datos-actualizados.md`.
  Además tiene la pestaña `Declaraciones juradas`, donde la app anota cada vez
  que un egresado acepta la declaración jurada, con las columnas `ID` y
  `Fecha de aceptación`. Da formato de texto sin formato a la columna `ID`. También tiene
  la pestaña `Documentos subidos`, donde la app anota cada documento de identidad y cada
  firma que sube un egresado, y cada declaración jurada en PDF que descarga, con las
  columnas `ID`, `Documento` (`Documento de identidad`, `Firma` o `Declaración jurada`),
  `ID del archivo` (el archivo en Drive) y `Fecha de subida`. Da formato de texto sin
  formato a la columna `ID`. Si el egresado sube otro archivo o vuelve a descargar su
  declaración jurada, la app anota una fila nueva y manda el anterior a la papelera de
  Drive. Protege `Datos actualizados`,
  `Datos vigentes`, `Declaraciones juradas` y `Documentos subidos` para que solo las edite
  la cuenta dueña de la app. Configura BD_Inscripciones en la zona horaria "(GMT-05:00)
  Lima" (Archivo > Configuración): así las fechas de aceptación, de subida y de los datos
  actualizados se ven en hora de Lima. Si el archivo está en otra zona, la app no guarda la
  aceptación de la DJ ni los archivos y lo anota en el registro de ejecuciones.
  Para los recordatorios de pago (H12 y H14) tiene la pestaña `Recordatorios`, con las columnas
  `ID` (en texto sin formato), `Recordatorio` y `Fecha`: la app anota cada recordatorio
  enviado para no repetirlo. Protégela para que solo la edite la cuenta dueña de la app.
- `ID_CARPETA_DOCUMENTOS`: el ID de la carpeta de Drive, de la cuenta dueña de la app, donde
  se guardan los documentos de identidad, las firmas y las declaraciones juradas en PDF.
  Deja su acceso general en "Restringido" y no la compartas: si la carpeta está compartida
  con un enlace o con el dominio, la app no guarda los archivos y lo anota en el registro
  de ejecuciones. Los archivos se llaman `documento-de-identidad-<código>`,
  `firma-<código>` y `declaracion-jurada-<código>.pdf`, sin el nombre del egresado: la
  pestaña `Documentos subidos` dice de quién es cada uno. Cada `declaracion-jurada-<código>.pdf`
  lleva la DJ firmada en la hoja 1 y el documento de identidad en la hoja 2 (H7b); el
  egresado descarga solo la DJ. Si el documento de identidad no se puede leer (dañado o un
  PDF con contraseña), ese PDF lleva solo la DJ y el registro de ejecuciones dice el ID del
  archivo del documento, para revisarlo en la carpeta. Al agregar
  Drive, Apps Script pide autorizar de nuevo la app con la cuenta dueña.
- `ID_BD_CALENDARIO`: el ID del Google Sheet que tiene la pestaña `BD_Calendario`, con una
  fila por convocatoria y las columnas de fecha `Inicio de inscripciones y pagos`,
  `Cierre de inscripciones y pagos`, `Anulación de recibos` e `Inicio del taller`. Desde el
  13/12/2026 la pestaña está en el mismo Google Sheet que BD_Egresados (decisión de Joel),
  así que lleva el mismo ID que `ID_BD_EGRESADOS`. No la pongas en BD_Inscripciones: quien
  edite las fechas no necesita ver la pestaña `Deudas`. Configura el archivo en la zona
  horaria "(GMT-05:00) Lima" (Archivo > Configuración): el cierre cuenta hasta la
  medianoche de esa zona. La cuenta dueña de la app debe poder leerlo. Con estas fechas abre y
  cierra la entrada a la app (H21): una fila con alguna de sus cuatro fechas vacía o escrita
  como texto, o con el cierre antes del inicio, no cuenta, y la app se cierra como si no
  hubiera convocatoria. Protege la pestaña para que solo la edite quien decide las fechas.
- `SECRETO_INTENTOS`: un valor al azar de 32 bytes o más (por ejemplo, 64 caracteres
  hexadecimales). Firma los documentos que fallan al entrar. Cambiarlo reinicia la cuenta
  de intentos; las entradas viejas que empiezan con `intentos_` se pueden borrar.
- `ABRIR_ANTES_PARA_PRUEBAS` (opcional, solo en la copia de prueba): con `si`, abre la
  convocatoria de `BD_Calendario` antes de su fecha de inicio, para una demostración con datos
  ficticios. Nunca la pongas en la app con datos reales.

Quien edite el proyecto puede ver estas propiedades: la lista de editores debe ser mínima.

## Activadores diarios (Apps Script)

Los recordatorios de pago (H12 y H14) salen solos cada mañana con un activador: a los 3 días
de la preinscripción (T2.1), la víspera del cierre (T2.2) y el día del cierre (T2.3), según
BD_Calendario. Se crea una sola vez, con la cuenta dueña de la app y después de crear la pestaña `Recordatorios`, en
Activadores > Añadir activador: función `enviarRecordatorios`, implementación "Principal",
fuente del evento "Según tiempo", tipo "Temporizador por días", hora "8 a. m. a 9 a. m." y
notificación de errores "Notificarme de inmediato". La función solo trabaja de 8 a. m. a
12 m., hora de Lima. "Principal" corre el último código que se subió al proyecto, no la
versión publicada. T2.2 y T2.3 solo valen ese día: si llega un aviso de error, ejecuta la
función otra vez desde el editor antes de las 12 m., y solo salen los que faltan. Para detener los recordatorios, borra el activador y cambia el nombre de
la pestaña `Recordatorios`: sin ella no sale ninguno.

El resumen para Ventas (H13) dice cada mañana quién lleva más de 48 horas en el mismo paso de
su inscripción. Sale con otro activador igual, para la función `enviarResumenDeAbandonos`, y
usa tres pestañas que se crean antes:

- `Ingresos`, en BD_Inscripciones, con las columnas `ID` (en texto sin formato) y `Fecha`: la
  app anota, una vez por día, a quien entra, puede inscribirse y aún no se preinscribe.
- `Abandonos avisados`, en BD_Inscripciones, con las columnas `ID` (en texto sin formato),
  `Paso` y `Fecha`: la app anota a quién ya avisó, para no repetirlo. Protege las dos para
  que solo las edite la cuenta dueña de la app.
- `Asesores de ventas`, en el mismo archivo que BD_Egresados, con las columnas `Nombre` y
  `Correo institucional` (un solo correo por fila, y solo `@usmpvirtual.edu.pe`: la app no
  envía el resumen a otros). Todos los de esa lista reciben nombres y celulares de egresados:
  protege la pestaña para que solo la edite quien la mantiene al día.

Para detener el resumen, borra su activador y cambia el nombre de la pestaña `Abandonos
avisados`: sin ella no sale.

## Datos personales

Este repositorio es público. Nunca se suben datos reales de egresados: las pruebas y los
ejemplos usan datos ficticios.
