# B2 First Study Hub

Cuaderno móvil para preparar Cambridge B2 First. La aplicación es estática y usa los SDK web de Firebase Authentication y Cloud Firestore.

## Puesta en marcha

1. Revisa [js/firebase-config.js](js/firebase-config.js). Contiene la configuración web pública del proyecto Firebase original. Si usas otro proyecto, copia allí la configuración de su aplicación web.
2. En Firebase Console, habilita **Authentication → Sign-in method → Correo electrónico/contraseña** y crea una base de datos de Cloud Firestore si el proyecto aún carece de ella.
3. Publica [firestore.rules](firestore.rules) en la pestaña **Reglas** de Firestore o ejecuta `npx firebase-tools deploy --only firestore:rules --project TU_ID_DE_PROYECTO` desde esta carpeta con una cuenta autorizada. Si el proyecto aloja otras colecciones, incorpora estas dos rutas a las reglas existentes y verifica que ninguna regla general conceda acceso a ellas.
4. Crea los accesos del alumno y el profesor como se describe abajo.
5. Sirve esta carpeta por HTTP para desarrollo, por ejemplo con `python -m http.server 8000`, y abre [localhost:8000](http://localhost:8000). Para publicar la web, sirve la misma carpeta mediante HTTPS.

## Crear y entregar las dos claves

Para cada alumno elige un ID de 1 a 60 caracteres con minúsculas ASCII, dígitos, guion o guion bajo. Para recuperar un progreso previo, usa exactamente el ID del documento que ya existe en `b2_students`. Por ejemplo, `maria_b2_cambridge`.

1. Genera **dos secretos distintos**. Ejecuta dos veces `node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"`. La app acepta entre 24 y 128 caracteres ASCII alfanuméricos, guiones y guiones bajos.
2. En **Authentication → Users**, crea dos usuarios de correo/contraseña. Para un ID `ana_b2`, usa `ana_b2.alumno@access.studyhub.invalid` y `ana_b2.profesor@access.studyhub.invalid`, cada uno con su propio secreto como contraseña. El dominio es interno al formato de acceso y no recibe correo.
3. En **Firestore → Datos**, crea un documento en `b2_access` por cada UID de Authentication. Añade estos campos de tipo cadena.

   | Documento | `studentId` | `role` |
   | --- | --- | --- |
   | `b2_access/{UID del alumno}` | `ana_b2` | `student` |
   | `b2_access/{UID del profesor}` | `ana_b2` | `teacher` |

4. Entrega al alumno `ana_b2.alumno.SECRETO_DEL_ALUMNO` y al profesor `ana_b2.profesor.SECRETO_DEL_PROFESOR`, sustituyendo cada marcador por su valor. Distribúyelos por separado. Firebase Authentication gestiona la sesión y Firestore decide el acceso a partir del UID y su documento en `b2_access`.

El alumno también puede escribir solo su identificador, por ejemplo `maria_b2_cambridge`. Al reconocerlo, la pantalla le pide la contraseña privada de su cuenta. María también puede introducir directamente `maria_b2@studyhub.alumn`. El campo de contraseña admite la contraseña que ya se configuró en Firebase. Para la cuenta de profesor de María, escribe `maria_b2_profesor` o `maria_b2@studyhub.teacher` y luego su contraseña. Para otras cuentas de profesor, usa `ID_DEL_ALUMNO.profesor` y luego su contraseña. Las claves completas anteriores siguen siendo compatibles. El ojo permite mostrar u ocultar lo que se está escribiendo en ambos campos.

Para retirar un acceso, elimina la asignación de ese UID en `b2_access` desde la consola. Para cambiar un secreto, actualiza la contraseña en Authentication con una cuenta administradora y revoca las sesiones anteriores si la clave se ha compartido por error.

### Progreso anterior

Los dos usuarios autorizados apuntan al mismo documento histórico. Conserva su ID al crear las asignaciones. Los contadores antiguos de Writing se suman a las nuevas fichas. Los datos históricos conservan su formato sin inventar fechas, tiempos ni puntuaciones. Las claves anteriores deben sustituirse al publicar las reglas.

## Datos en Firestore

- `b2_access/{uid}` vincula un usuario autenticado a un `studentId` y un rol. Las asignaciones se mantienen desde la consola.
- `b2_students/{studentId}` conserva `vocabProgress`, `irregularProgress`, `writingsCount`, `examScores` y `errorLog` del esquema original. Firestore crea el documento al guardar el primer cambio si aún no existe.
- `attempts` contiene hasta 500 fichas por alumno. Cada una guarda ID, fecha, sección y parte, puntuación original y porcentaje, origen y duración de la medición, sensación, aspecto de Writing, nota y enlace opcionales. Para un Writing completo también se indica qué texto se hizo en la Part 2.

Los dos roles escuchan el mismo progreso en tiempo real. Las reglas permiten al alumno guardar cambios en sus datos y al profesor leer exclusivamente ese documento. La app muestra el progreso cuando Firestore confirma la conexión y utiliza transacciones para aplicar los cambios sobre la versión más reciente.

## Estructuras personales y enlaces

En Writing puedes guardar un PDF privado de hasta 5 MiB por tipo de texto. Firestore guarda la ficha en `b2_students/{studentId}/writing_pdfs/{type}` y los bytes en hasta ocho documentos de su subcolección `chunks`. Publica las reglas actualizadas para activar la función. El acceso de profesor sigue mostrando el progreso y el historial de Writing.

El campo **Enlace del ejercicio** admite direcciones web HTTP y HTTPS. Si el mismo enlace aparece en el historial, el formulario muestra cuántas veces lo usaste y la fecha del último intento. Puedes registrar un nuevo intento si quieres medir la mejora. El historial conserva el enlace original para abrirlo desde ambas vistas.

## Diccionario y vocabulario personal

En **Cuaderno → Vocabulary Trainer**, el botón **＋ Añadir palabra** abre un formulario para guardar un término o una expresión, su significado en español, el tipo, el tema y un ejemplo opcional. Al guardar, la ficha aparece en el diccionario y en el repaso. El profesor puede consultar el progreso asociado.

Las reglas de Firestore permiten a la alumna crear sus fichas en `b2_students/{studentId}/personal_vocabulary/{wordId}` y al profesor asignado leerlas. Publica el archivo de reglas actualizado para activar la función. Cada ficha admite un solo término o expresión. Las fichas antiguas agrupadas conservan su ID y su progreso en el primer término. Las demás tienen IDs nuevos.

El diccionario incorpora vocabulario temático y phrasal verbs de preparación First, junto con un bloque de refuerzo B1. Las traducciones y los ejemplos se han preparado para Study Hub. Los 124 verbos irregulares se mantienen en su entrenador.

## Diagnóstico

El resumen calcula la media de los intentos puntuados de los últimos 30 días y sugiere un foco a partir del Essay, de los excesos de tiempo o del área con menor media. Las fichas comparan el tiempo con el del bloque completo o con una referencia orientativa de 40 minutos por texto de Writing. Consulta el [formato del examen](https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/format/?level=independent).
