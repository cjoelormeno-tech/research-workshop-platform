# Mostrar en BD_Egresados los datos que corrige el egresado

Cuando un egresado corrige sus nombres, apellidos, correo personal o celular (H4), la app
guarda solo lo que cambió en la pestaña `Datos actualizados` de BD_Inscripciones. Joel
decidió (13/12/2026) que BD_Egresados también muestre esos datos corregidos. Este
documento explica cómo se ajustan las fórmulas para lograrlo, cómo se probó, cómo
aplicarlo en la hoja real y cómo deshacerlo.

El código de la app no cambia: la app ya usa siempre el dato más reciente de
`Datos actualizados`. Este ajuste es solo para quien mira la hoja.

## La regla

- Para cada egresado y cada dato (apellido paterno, apellido materno, nombres, teléfono y
  correo personal), BD_Egresados muestra el valor más reciente que el egresado escribió en
  `Datos actualizados`. Si nunca lo corrigió, muestra el de BD_Admisión, como hasta ahora.
- "Más reciente" es la última fila de ese egresado que trae ese dato: la misma regla que
  usa la app (`leerDatosActualizados`), para que la hoja y la app nunca muestren cosas
  distintas. Una fila que corrige solo el correo no borra un celular corregido antes.
- El número de documento se compara como lo compara la app (`documentoDeLaCelda`): sin
  espacios, puntos ni guiones, en mayúsculas, y si la celda es un número, con ceros a la
  izquierda hasta 8 dígitos (un DNI 00000007 guardado como el número 7).
- Correo institucional, fecha de nacimiento y las demás columnas no cambian.

## Cómo está armado

1. En BD_Inscripciones, una pestaña nueva, `Datos vigentes`, calcula con fórmulas el dato
   más reciente de cada egresado a partir de `Datos actualizados`. Muestra solo el
   documento y los cinco datos: ni el historial de cambios ni las fechas.
2. En el archivo de egresados, una pestaña nueva, `BD_Datos actualizados`, trae
   `Datos vigentes` con IMPORTRANGE y avisa en H1 si la conexión falla.
3. Las fórmulas de BD_Egresados, columnas E a I, buscan primero el documento en
   `BD_Datos actualizados` y, si no hay dato corregido, en BD_Admisión como hasta ahora.

Por qué así:

- BD_Egresados es todo fórmulas: Programa, ID, Año y Periodo_SAP salen de una fórmula que
  ordena a los egresados, y los demás datos se buscan por ID en BD_Admisión. Escribir encima
  borraría fórmulas y, al reordenarse la lista, el dato quedaría en la fila de otra persona.
  Por eso no se escribe en ella: sus fórmulas buscan primero el dato corregido.
- El dato más reciente se calcula una sola vez (en `Datos vigentes`) y no en cada una de
  las ~100.000 filas de BD_Egresados.
- Calcularlo en BD_Inscripciones hace que el archivo de egresados, que pueden ver más
  personas, reciba solo los datos vigentes: el mismo tipo de dato que ya muestra
  BD_Egresados.
- Si la conexión falla, BD_Egresados muestra exactamente lo de antes (BD_Admisión): nunca
  el dato de otra persona.

## Las fórmulas

Los archivos usan la configuración regional de España: los argumentos se separan con `;`.

El documento se normaliza con esta expresión regular, que quita los mismos espacios que
`\s` de JavaScript (incluido el espacio duro) además de puntos y guiones. Google Sheets no
acepta `\p{Z}`, por eso los espacios van uno por uno:

```
[\s\x0B\x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}.\-]
```

### BD_Inscripciones, pestaña `Datos vigentes` (nueva)

Créala con 10.000 filas (alcanza para 10.000 correcciones) y protégela como
`Datos actualizados`: nadie escribe en ella.

| Celda | Contenido |
|-------|-----------|
| A1:F1 | Los títulos `ID`, `Apellido Paterno`, `Apellido Materno`, `Nombres`, `Teléfono`, `Correo personal`, en ese orden (el mismo de las columnas E a I de BD_Egresados). |
| H1 | Copia de las filas de `Datos actualizados`. Ocupa H:N. |
| O1 | El título `Clave`. |
| O2 | El documento de cada fila, normalizado como en la app. |
| A2 | Los documentos que tienen alguna corrección, sin repetir. |
| B2 a F2 | El dato más reciente de cada documento (la misma fórmula, copiada hacia la derecha). |

H1:

```
=LET(datos; 'Datos actualizados'!A:G; FILTER(datos; INDEX(datos;;1)<>""))
```

O2:

```
=ARRAYFORMULA(LET(id; XLOOKUP("ID"; $H$1:$N$1; $H$2:$N); IF(id=""; ""; IF(ISNUMBER(id); TEXT(id; "00000000"); UPPER(REGEXREPLACE(id&""; "[\s\x0B\x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}.\-]"; ""))))))
```

A2:

```
=IFNA(UNIQUE(FILTER($O$2:$O; $O$2:$O<>"")); "")
```

B2 (copiar a C2, D2, E2 y F2):

```
=IFNA(LET(campo; XLOOKUP(B$1; $H$1:$N$1; $H$2:$N); MAP(FILTER($A$2:$A; $A$2:$A<>""); LAMBDA(clave; IFERROR(CHOOSEROWS(FILTER(campo; $O$2:$O=clave; campo<>""); -1); "")))); "")
```

Las columnas de `Datos actualizados` se buscan por su título, como en la app: si cambian de
orden, las fórmulas siguen funcionando. `IFNA` deja la pestaña vacía mientras no haya
correcciones; cualquier otro error (por ejemplo, si se acaban las filas) se ve y llega al
aviso del archivo de egresados.

### Archivo de egresados, pestaña `BD_Datos actualizados` (nueva)

`ID_DE_BD_INSCRIPCIONES` es el ID del Google Sheet BD_Inscripciones de la app (el mismo de
la propiedad `ID_BD_INSCRIPCIONES`). No se escribe en este repositorio.

A1 (ocupa A:F):

```
=LET(datos; IMPORTRANGE("ID_DE_BD_INSCRIPCIONES"; "'Datos vigentes'!A:F"); FILTER(datos; INDEX(datos;;1)<>""))
```

H1 (el aviso):

```
=IF(OR(ISERROR(A1); ISERROR(A2)); "REVISAR: no llegan los datos corregidos desde BD_Inscripciones. BD_Egresados muestra los de BD_Admisión."; "Conexión con BD_Inscripciones correcta.")
```

### BD_Egresados, columnas E a I (reemplaza las fórmulas actuales)

La fórmula de E2, copiada a E2:I hasta la última fila de la cuadrícula:

```
=LET(clave; IF(ISNUMBER($B2); TEXT($B2; "00000000"); UPPER(REGEXREPLACE($B2&""; "[\s\x0B\x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}.\-]"; ""))); corregido; IF($B2=""; ""; IFERROR(XLOOKUP(clave; 'BD_Datos actualizados'!$A:$A; 'BD_Datos actualizados'!B:B; ""); "")); IF(corregido<>""; corregido; IFERROR(XLOOKUP($B2; 'BD_Admisión'!$A:$A; 'BD_Admisión'!B:B); "")))
```

Al copiarla hacia la derecha, `B:B` pasa a `C:C`, `D:D`, `E:E` y `F:F` en las dos
pestañas, que es justo la correspondencia de hoy: E (Apellido Paterno) con PATERNO,
F con MATERNO, G (Nombres) con NOMBRES, H (Teléfono) con TELEFONO2 e I (Correo personal)
con EMAIL.

Las fórmulas que reemplaza eran, por ejemplo en E2,
`=IFERROR(XLOOKUP(B2;'BD_Admisión'!A:A;'BD_Admisión'!B:B);"")`, una por celda.

## Cómo se probó (13/12/2026)

En dos archivos nuevos con datos ficticios, sin tocar la hoja real: "PRUEBA ficticia -
BD_Inscripciones" (pestañas `Datos actualizados` y `Datos vigentes`) y "PRUEBA ficticia -
Egresados con datos actualizados" (BD_Egresados, BD_Admisión y `BD_Datos actualizados`),
con las fórmulas de arriba. Se comprobó que:

- `Datos vigentes` calcula, con sus fórmulas reales, el dato más reciente de cada egresado:
  con dos correcciones de correo queda la última, y se conserva el celular corregido en otra
  fila;
- sin conexión entre los archivos, el aviso de H1 dice "REVISAR" y BD_Egresados muestra lo
  mismo que antes;
- con los datos de `Datos vigentes` en `BD_Datos actualizados`, el aviso dice que la
  conexión está correcta y BD_Egresados muestra los datos corregidos, también en las dos
  filas de quien figura en dos programas;
- un DNI guardado como número en BD_Egresados (1) encuentra su corrección guardada como
  texto (00000001), y una corrección guardada como número (2) encuentra al egresado;
- un carné de 9 dígitos con ceros a la izquierda y un pasaporte escrito en minúsculas en
  BD_Egresados encuentran su corrección;
- una corrección de un documento que no está en BD_Egresados no aparece en ninguna fila;
- una corrección nueva aparece en BD_Egresados en cuanto llega a los datos vigentes;
- la expresión regular quita espacios duros, tabulaciones y otros espacios Unicode.

Lo único que no se ejecutó es IMPORTRANGE entre los dos archivos, porque necesita que una
persona pulse "Permitir acceso" una vez. Para la prueba se copiaron los valores de
`Datos vigentes` a `BD_Datos actualizados`: es la misma tabla que entrega IMPORTRANGE.

## Cómo aplicarlo en la hoja real

Los pasos 1 a 4 no cambian lo que se ve. Se hicieron el 13/12/2026, hacia las 3:10 p. m.
de Lima, con la aprobación de Joel:

- todas las celdas de BD_Egresados E2:I tenían la fórmula de siempre (revisado en filas del
  principio, el medio y el final, sin leer datos);
- tras el cambio, los resultados de E2:I coinciden celda por celda con los de la fórmula
  anterior (comparados con fórmulas que cuentan diferencias, sin leer datos): 0
  diferencias;
- BD_Egresados tiene tantos documentos distintos antes como después de normalizarlos:
  ninguno junta a dos personas.

Los pasos 5 a 7 esperan a que exista la BD_Inscripciones de la app publicada. Joel decidió
(pregunta 27 de `plan.md`) que el archivo de egresados lo sigan viendo los colaboradores
con cuenta institucional.

1. Revisar que nadie esté editando la hoja y anotar la hora, para volver atrás con el
   historial de versiones si hace falta.
2. Crear la pestaña `BD_Datos actualizados` con sus dos fórmulas. Mientras no esté
   conectada, el aviso de H1 dice "REVISAR".
3. Reemplazar las fórmulas de BD_Egresados E2:I (todas las filas de la cuadrícula). Con la
   API de Sheets basta un `repeatCell` con la fórmula de E2 sobre ese rango: Sheets ajusta
   las referencias de cada celda.
4. Comprobar que BD_Egresados muestra lo mismo que antes y que la hoja sigue respondiendo
   con su tamaño real. Comprobar también, con una fórmula que cuente sin mostrar datos,
   que ningún documento normalizado junte a dos personas distintas (por ejemplo, un carné
   guardado como número que quede igual a un DNI).
5. En BD_Inscripciones, crear la pestaña `Datos vigentes` con sus fórmulas.
6. En `BD_Datos actualizados`, reemplazar el texto `ID_DE_BD_INSCRIPCIONES` dentro de la
   fórmula de A1 por el ID real y pulsar "Permitir acceso" en esa celda. Lo hace una
   persona con acceso a BD_Inscripciones y permiso de edición en el archivo de egresados.
   El aviso de H1 debe pasar a "Conexión con BD_Inscripciones correcta".
7. Corregir un dato con un egresado ficticio en la copia de prueba de la app y ver que
   BD_Egresados lo muestra.

## Qué tener en cuenta

- IMPORTRANGE se actualiza al abrir el archivo y, mientras está abierto, cada hora (según la
  ayuda de Google). BD_Egresados puede tardar en mostrar una corrección; la app no depende
  de eso, porque lee `Datos actualizados` directamente.
- Una vez que se pulsa "Permitir acceso", cualquier persona con permiso de **edición** en el
  archivo de egresados, incluido su dueño, puede importar cualquier pestaña de
  BD_Inscripciones, también `Deudas` (así funciona IMPORTRANGE). El permiso dura hasta que
  a quien lo concedió se le quita el acceso a BD_Inscripciones; borrar la pestaña o
  restaurar una versión no lo quita. Por eso la lista de editores del archivo de egresados
  debe ser mínima. Si la universidad decide que nadie fuera de Pagos vea `Deudas`
  (pregunta 25), `Datos vigentes` puede ir en un archivo aparte, y solo cambia el ID de A1.
- Quien puede ver el archivo de egresados ve en `BD_Datos actualizados` los datos vigentes
  corregidos, los mismos que muestra BD_Egresados.
- Si `Datos vigentes` se queda sin filas o la conexión falla, el aviso de H1 dice "REVISAR"
  y BD_Egresados vuelve a mostrar los datos de BD_Admisión.

## Cómo deshacerlo

- Lo más simple: Archivo > Historial de versiones, y restaurar la versión anterior al cambio.
- O, sin perder otros cambios: volver a poner en BD_Egresados E2:I la fórmula de antes
  (con `repeatCell`, como
  `=IFERROR(XLOOKUP($B2;'BD_Admisión'!$A:$A;'BD_Admisión'!B:B);"")` en E2) y borrar las
  pestañas `BD_Datos actualizados` y `Datos vigentes`.
- En los dos casos, para quitar el permiso de IMPORTRANGE hay que quitarle a quien lo
  concedió el acceso a BD_Inscripciones.
