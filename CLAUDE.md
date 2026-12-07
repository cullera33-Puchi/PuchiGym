# PuchiGym: instrucciones y especificación para Claude Code

Versión del 7 de diciembre de 2026.

# Parte 1. Instrucciones

## Qué es

App web privada de entrenamiento en casa para un único usuario, que se usa solo en el iPhone (optimizada para el iPhone 17). Rutinas con una pesa rusa o una mancuerna regulable alternadas con ejercicios sin pesa, o solo calistenia, siempre sin saltos; sesiones de bici estática por vatios, seguimiento semanal, calorías del ejercicio, control del peso con proyección y, desde la v0.8.0, registro de comida con objetivo de calorías y ayuno intermitente.

Es la app hermana de PuchiFin: mismo stack, mismas herramientas y mismo estilo iOS. Lo que en PuchiFin ya está resuelto (almacén, copias, registro, actualización, hojas, interruptores, gestos) se reutiliza tal cual.

## Stack

- Frontal: React, TypeScript y Vite. PWA instalable en el iPhone, diseñada solo para móvil (en un ordenador se ve como una columna de móvil).
- Estilos: Tailwind CSS. Tema claro y oscuro, según el sistema o elegido en Ajustes (atributo `data-theme`). Color de la marca: naranja (`marca`).
- Datos: solo en el iPhone (IndexedDB), sin backend. Exportar un archivo JSON es la copia fuera del móvil; importarlo lo recupera todo exactamente igual.
- Gráficos: SVG propio (`src/componentes/graficos.tsx`), sin librerías.
- Figuras de los ejercicios: dibujadas por la app (`src/figuras`), sin imágenes ni servicios externos.
- Despliegue: GitHub Pages en `https://cullera33-puchi.github.io/PuchiGym/`, publicado por `.github/workflows/publicar.yml` en cada envío a `main` (tests, build con la ruta `/PuchiGym/`, pruebas de navegador y publicación).
- Todos los servicios deben ser gratuitos.

## Reglas que no se pueden saltar

1. Los datos no salen del iPhone salvo por una exportación que pide el usuario. Sin servidores, cuentas ni bases de datos externas.
2. El registro nunca guarda pesos, medidas, fotos, enlaces de música, productos, cantidades, calorías comidas ni datos personales: solo recuentos e identificadores internos.
3. Nada de saltos ni ejercicios de impacto (decisión del usuario): el catálogo se hace en casa sin ruido. `src/lib/catalogo.test.ts` lo comprueba.
4. Comida y ayuno (v0.8.0, decisión del usuario que sustituye a la de solo calorías del ejercicio): lo comido y los datos del objetivo (sexo, edad y altura) se guardan solo en el iPhone. Ni el código ni los tests llevan los datos personales del usuario ni sus supermercados: la app los pide en el iPhone. El objetivo no suma las calorías del ejercicio. Open Food Facts (v0.9.0) solo recibirá el código de barras.
5. Interfaz en español. Números y fechas en formato español.
6. GitHub Pages comparte origen con PuchiFin (`cullera33-puchi.github.io`): todo nombre de IndexedDB y clave de `localStorage` empieza por `puchigym`.

## Cómo trabajar

- Todo cambio de datos pasa por una función pura de `src/datos/operaciones.ts`, aplicada con `intentar()` o `intentarDeshacible()` (aviso con «Deshacer»). Ahí van las comprobaciones, con sus tests.
- IndexedDB, siempre con `abrirBase` y `ejecutar` de `src/lib/idb.ts` (v0.7.2): en la app instalada, iOS puede dejar una escritura sin respuesta al volver de segundo plano y nada debe esperarla sin tiempo máximo. Lo que guarda una sesión usa `intentarGuardar()` y, si no llega al disco, la da por guardada en la app sin bloquear la pantalla.
- Si cambia el modelo de datos: subir `VERSION_ESQUEMA` en `src/lib/tipos.ts` y añadir la adaptación en `migrar()` de `src/datos/archivo.ts`, para que los archivos antiguos se sigan importando.
- Cada versión publicada sube `version` en `package.json`, añade su entrada a `CHANGELOG.md` y de 3 a 5 líneas para el usuario en `public/novedades.json` (la más reciente arriba).
- `registrar()` de `src/lib/registro.ts` anota errores y operaciones relevantes (sesión guardada, copia, restauración, exportación). El usuario lo ve y lo envía en Ajustes, Registro e incidencias: escribe qué ha pasado y lo copia o comparte junto con el registro para pegarlo en el chat; también lo puede borrar, con «Deshacer». Su texto no se guarda.
- Tests unitarios para el plan de la semana, los pasos del entreno, la progresión, los descansos y las molestias (`src/lib/progresion.test.ts`), la evolución y el resumen del mes (`src/lib/evolucion.test.ts`), la mancuerna (`src/lib/mancuerna.test.ts`), la música (`src/lib/musica.test.ts`), los hitos del peso y los logros (`src/lib/logros.test.ts`), el chequeo y la descarga (`src/lib/descarga.test.ts`), la prueba FTP (`src/lib/bici.test.ts`), las habilidades (`src/lib/habilidades.test.ts`), las fotos (`src/lib/fotos.test.ts`), la comida y el objetivo (`src/lib/comida.test.ts`), el ayuno (`src/lib/ayuno.test.ts`), las pestañas (`src/lib/pestanas.test.ts`), las calorías, el peso, la semana, el catálogo y el archivo. Las pruebas de navegador (`npm run build` y después `npm run e2e`) recorren la app en un iPhone 17 simulado; toda pantalla o gesto nuevo importante se añade a `tests/e2e/app.e2e.ts`.
- Figuras: `npm run figuras -- salida.png [ids]` genera una hoja con la postura inicial, la intermedia y la final de cada ejercicio. Todo ejercicio nuevo necesita su figura en `src/figuras/poses.ts` (el test del catálogo lo exige).
- Estilo iOS: hojas con `Hoja`, confirmaciones con `confirmar()`, listas agrupadas (`Grupo`, `Fila`), interruptores, controles segmentados, barra de pestañas flotante de cristal y vuelta atrás deslizando en las pantallas secundarias. Nada de emojis como iconos.
- Ajustes es una lista agrupada con un apartado por pantalla (`/ajustes/:apartado`, como en PuchiFin), con engranaje en Hoy y en Progreso. Un apartado nuevo se añade a `APARTADOS` en `src/paginas/Ajustes.tsx`.
- Desplazamiento: toda pantalla nueva empieza arriba y, al volver atrás, donde se dejó (`Estructura`, v0.3.0).
- Pestañas (v0.8.0, `src/lib/pestanas.ts`): Hoy, Entrenar, Comida, Peso y Progreso, cada una con su pila de pantallas y su altura. Avanzar apila; cambiar de pestaña y volver sustituyen la entrada del historial. Toda vuelta atrás usa `useVolver()` de `src/componentes/navegacion.ts` (vuelve dentro de la pestaña), nunca `navigate(-1)`. Ajustes y Apuntar bici son compartidas y se apilan en la pestaña activa; el entreno y la bici guiada van a pantalla completa, fuera de las pilas. La misma pantalla con otra búsqueda (`?vista=ayuno`) sustituye a la última.
- Hora en pantalla: lo que depende de la hora (ayuno) usa `useAhora(cada, db)`, que se pone al día también cuando cambian los datos.
- Ejercicios retirados (v0.5.0): un ejercicio que el usuario no quiere hacer se marca `retirado` en `src/lib/ejercicios.ts` y se quita de programas, pruebas y sesiones sueltas. Sigue en el código para leer el historial; el catálogo visible es `CATALOGO`. El test del catálogo comprueba que ninguna sesión usa uno retirado.
- Material (v0.4.0; tres materiales desde la v0.6.0): todo texto que hable de la sesión de fuerza usa `nombreFuerza(perfil)` y todo icono, `iconoFuerza(material)`. Un programa o una sesión suelta nueva lleva su `material` (`cuerpo`, `mancuerna` o `pesa`); con pesa o mancuerna, al menos un ejercicio de ese material, y con mancuerna, como mucho uno por bloque alterno, circuito o cada minuto, porque solo hay una (el test del catálogo lo comprueba). Toda sesión de calistenia se pasa por `sesionPara(plantilla, perfil)` antes de hacerla, para la mezcla con mancuerna.
- iPhone 17: pantalla de 402 por 874 puntos, @3x, con isla dinámica. Respetar las zonas seguras (`env(safe-area-inset-*)`), campos de 16 px o más (sin zoom al escribir) y zonas táctiles de 44 puntos o más. En el entreno, botones de 56 a 64 puntos.
- Si una decisión no está en la especificación, pregunta antes de asumir.
- Mantén actualizado el apartado de estado de este fichero.

## Estado

- v0.1.0 (07/12/2026): primera versión, publicada en GitHub Pages y pendiente de validar por el usuario. Detalle en `CHANGELOG.md`.
- v0.2.0 (07/12/2026): sin días libres, la bici va detrás de un día de pesa (decisión del usuario).
- v0.3.0 (07/12/2026), pedida por el usuario tras usarla: el detalle de un ejercicio ya no se abre a media página, Ajustes por apartados con engranaje también en Hoy, Registro e incidencias para pasar problemas al chat y copias de los 3 últimos días.
- v0.4.0 (07/12/2026): las mejoras 1, 4 a 11, 13 y 14 elegidas por el usuario y modo sin pesa (el usuario aún no tiene la pesa: calistenia y bici hasta que la compre). Esquema 2: `con_pesa`, `descansos`, `molestias` y `progresion` en el perfil y `corta` en la sesión. Pendiente de validar por el usuario.
- v0.5.0 (07/12/2026), pedida por el usuario: fuera la sentadilla en la pared (no le va bien) y aviso de subida de nivel a intermedio y a avanzado, medido en la prueba de nivel (`src/lib/nivel.ts`). Programa «Calistenia: nivel alto» para el nivel avanzado sin pesa. Sin cambio de esquema. Las marcas las propuso Claude: pendientes de validar por el usuario.
- v0.5.1 (07/12/2026): revisión del código y de la estabilidad pedida por el usuario (tres revisiones independientes, todos los hallazgos corregidos con su prueba; detalle en `CHANGELOG.md`). Lo más relevante: el entreno a medias se recupera desde Hoy si iOS cierra la app (`src/lib/enCurso.ts`), sin sesiones guardadas dos veces, la prueba de nivel con pesa usa la pesada en la goblet y la proyección del peso cuenta desde hoy. Sin cambio de esquema (el borrador vive en `localStorage`). Propuesta de hoja de ruta con apps del mercado pendiente de que el usuario elija.
- v0.6.0 (07/12/2026): mejoras 2, 3, 4 y 6 de la hoja de ruta elegidas por el usuario (minutos a la semana, hitos del peso, movilidad en el descanso y logros), mancuerna regulable de 10 a 15 kg hasta que compre la pesa rusa (programa propio y mezcla con calistenia, decisión del usuario) y música de Spotify por enlace (opción A, elegida por el usuario: una lista por tipo de sesión, sin conectar con su cuenta). Esquema 3: `material` en lugar de `con_pesa`, `mancuerna`, `kg_mancuerna`, `mezclar_mancuerna`, `minutos_semana` y `musica` en el perfil. Pendiente de validar por el usuario: los pesos y marcas de la mancuerna (propuestos por Claude), el escalón de 2,5 kg y si la voz corta la música de Spotify en el iPhone. Siguiente, en la v0.7.0: chequeo antes de empezar (7), semana de descarga (8), prueba FTP y zonas de la bici (10), árbol de habilidades sin barra (11) y medidas de cadera y pecho con fotos (12).
- v0.7.0 (07/12/2026): mejoras 7, 8, 10, 11 y 12 de la hoja de ruta elegidas por el usuario. Chequeo antes de empezar con sesión suave (`src/lib/chequeo.ts`), semana de descarga (`src/lib/descarga.ts`), prueba FTP opcional con zonas de potencia, árbol de habilidades sin barra (`src/lib/habilidades.ts`, sin barra por decisión del usuario), medidas de cadera y pecho (decisión del usuario) y fotos de progreso solo en el iPhone, que se eligen al exportar (decisión del usuario, `src/lib/fotos.ts`). Esquema 4: `descargas` y `ftp` en el perfil, `chequeo`, `suave` y `descarga` en la sesión, y `cadera` y `pecho` en la pesada. Propuesto por Claude y pendiente de validar por el usuario: los umbrales del chequeo, las reglas de la descarga y el 60 % de las series, el protocolo FTP y el ritmo cómodo al 65 % del FTP, y los pasos y marcas de las habilidades.
- v0.7.2 (07/12/2026), informada por el usuario con su registro: pantalla congelada al volver a la app durante la bici. Causa probable, la primera escritura en IndexedDB sin respuesta al volver de segundo plano (fallo 315804 de WebKit). Tiempo máximo y anulación en la base del iPhone (`src/lib/idb.ts`), reintentos solos, prueba de escritura al volver, «Guardando…» y sesión guardada en la app si iOS no deja escribir, con el borrador hasta que llega al disco, y vigilancia de bloqueos en el registro (`src/lib/vigilancia.ts`). Sin cambio de esquema. Pendiente de que el usuario confirme que no vuelve a pasar.
- v0.7.1 (07/12/2026), pedida por el usuario: difuminado de la parte de arriba (franja fija y opaca de al menos 12 px, `#borde-superior`; pendiente de comprobar en el iPhone), revisión del comportamiento general y optimización. Lo más relevante: el EMOM apunta las repeticiones, la pantalla se apaga después de una pausa, el entreno a medias se ofrece también al entrar por «Empezar», las pruebas de bici valen paradas en la vuelta a la calma, el guardado se reintenta y «Actualizar» no recarga con datos sin guardar, copia antes de adaptar los datos a un esquema nuevo, importación validada y atómica con las fotos, y cálculos guardados por versión de los datos (`src/lib/cache.ts`). Sin cambio de esquema. Propuestas de usabilidad pendientes de que el usuario elija.
- v0.8.0 (07/12/2026), definida con el usuario: Comida y ayuno, y menú de abajo nuevo. Quinta pestaña Comida con Registro y Ayuno; objetivo de calorías por Mifflin-St Jeor con actividad y ritmo (método C: mínimo de seguridad y déficit de como mucho el 25 %, sin sumar el ejercicio), unos 125 frescos de referencia, productos a mano y «Pegar de Claude», registro por momentos con hora, «Igual que ayer», recientes, favoritos y comidas habituales; ayuno 14:10 dos semanas y después 16:8 que sale de lo apuntado, con marcas a mano, correcciones, racha y aviso opcional en el calendario. Pestañas con memoria y «Atrás» dentro de la pestaña (cápsula al estilo de iOS 26, elegida por el usuario). Esquema 5: `comida`, `productos`, `apuntes`, `habituales`, `ayuno` y `marcas_ayuno`. Pendiente de validar por el usuario: los valores de los frescos (redondeados, de referencia), el aviso en el calendario en el iPhone y el objetivo calculado. Siguiente: v0.9.0 (escáner con Open Food Facts solo por código de barras, fotos de etiquetas y «Revisar con Claude») y v0.10.0 (objetivo adaptativo, proyección y análisis con Claude).

# Parte 2. Especificación funcional

## 1. Usuario y material

- Empieza en el nivel principiante (07/12/2026) y quiere que la app le avise cuando toque subir a intermedio y a avanzado (apartado 4). No quiere la sentadilla en la pared: no le va bien (07/12/2026, v0.5.0).
- Nivel bajo al empezar. Aún no tiene pesa rusa (07/12/2026): empieza con calistenia y bici y, si mantiene el ritmo, comprará una (16 kg previstos). Con varias pesas, la app usa la ligera para hombros y brazos y la pesada para piernas y cadera.
- Tiene una mancuerna regulable, una sola, de 10 a 15 kg (07/12/2026, v0.6.0), para entrenar con ella hasta comprar la pesa rusa. No tiene barra de dominadas.
- Material (`Perfil.material`, v0.6.0; antes `con_pesa`): sin pesa, mancuerna o pesa rusa, con un control segmentado en el primer uso, en Entrenar y en Ajustes, Nivel y material. Cambiarlo pasa al programa de su nivel con ese material, desde la primera sesión; lo hecho queda en el historial. Sin pesa, se puede añadir un bloque con mancuerna a cada sesión de calistenia («Añadir ejercicios con mancuerna», `mezclar_mancuerna`).
- Bici estática que marca vatios y tiempo.
- Sin ruido ni saltos: la pesa siempre se deja apoyada en la esterilla.

## 2. Primer uso

Cinco pasos: bienvenida y aviso de salud, nivel y material (sin pesa, mancuerna con sus pesos o pesa rusa con las que se tengan, y flexiones que salen), semana (sesiones y días preferidos; por defecto 3 de pesa los lunes, miércoles y viernes, y 2 de bici los martes y sábados; un día marcado en los dos es de pesa y bici), peso de hoy, objetivo opcional y vatios a ritmo cómodo (80 por defecto), y consejos antes de empezar.

## 3. Plan de la semana y replanificación

- El plan no se guarda: se calcula con el objetivo semanal, los días preferidos, lo hecho y los cambios a mano (`src/lib/plan.ts`).
- Si un día no se entrena, el resto de la semana se recoloca sola. Los días de pesa se reparten sin ir seguidos cuando se puede, también con el domingo de la semana anterior; un día de pesa preferido no se usa si queda pegado a otro de pesa que no se eligió (v0.5.1).
- «Hoy no puedo» deja hoy de descanso y recoloca. Tocando un día se fija en pesa, bici, pesa y bici, o descanso, o se deja automático. Todo con «Deshacer».
- Días de pesa y bici (petición del usuario del 07/12/2026): un día marcado en los dos tipos de días preferidos, o fijado como «Pesa y bici», lleva las dos sesiones, primero la pesa y después la bici. Hoy enseña las dos; hecha una, queda la otra. Si se hizo otra cosa distinta de lo que tocaba, el día se cierra.
- Caben 7 sesiones a la semana más una por cada día de pesa y bici (`sesionesQueCaben`).
- Sin días libres, la bici que falta va detrás del primer día de pesa que no esté fijado a mano (decisión del usuario del 07/12/2026, v0.2.0), y Hoy dice qué día (`juntadas`). Las pesas no se juntan: necesitan descanso entre medias.
- Si ya no caben todas las sesiones, la app lo dice.
- Los programas avanzan por sesiones hechas, no por fechas: si un día no se entrena, la siguiente sesión espera.
- Minutos a la semana (v0.6.0): objetivo de minutos de actividad, 150 por defecto (recomendación de la OMS), de 30 a 600 en Ajustes, Tu semana. Hoy enseña dos barras: sesiones y minutos. Cuentan la fuerza, la bici y la movilidad.
- Movilidad en el descanso (v0.6.0): un día de descanso, Hoy ofrece «Movilidad, 10 minutos». No cuenta como sesión de fuerza del plan (`cuentaEnPlan`) pero suma minutos; hecha, Hoy lo dice.
- Semana de descarga (v0.7.0, `src/lib/descarga.ts`): Hoy la propone con 6 semanas seguidas con sesiones de fuerza, o antes con 4 semanas y 2 sesiones duras en los últimos 14 días, o con 3 semanas y 3 duras. Una semana sin fuerza o una descarga reinician la cuenta. «Empezar esta semana» la activa de lunes a domingo; «Ahora no» la aplaza 7 días. También se activa o se quita en Ajustes, Tu semana. Las sesiones de fuerza de esa semana llevan el 60 % de las series, vueltas y minutos, con el mismo peso; cuentan como sesión del programa, pero no para subir en los ejercicios. La bici no cambia.

## 4. Ejercicios y programas, con pesa o sin ella

- 49 ejercicios (con pesa, con mancuerna, sin pesa y movilidad) con técnica, errores habituales, variantes y figura animada (`src/lib/ejercicios.ts`). En la v0.4.0 entran seis sin pesa: peso muerto a una pierna, sentadilla en la pared, Y, T y W boca abajo, sentadilla búlgara, flexiones en pica y barca. La sentadilla en la pared se retira en la v0.5.0 a petición del usuario.
- Todos los ejercicios tienen una escalera de variantes, de más fácil a más difícil (por ejemplo, flexiones en la pared, en una mesa, de rodillas, completas y con pausa); la elegida se recuerda. Los de pesa, desde la v0.4.0, con variantes más difíciles con la misma pesa (pausas y bajadas lentas); la variante «Normal» se ve solo con el nombre.
- Programas con pesa (`src/lib/programas.ts`): «Primeras 4 semanas» (principiante), «Fuerza y fondo» (intermedio) y «Una pesa, nivel alto». Sin pesa (v0.4.0): «Calistenia: primeras 4 semanas» (principiante), «Calistenia: fuerza y fondo» (intermedio) y, desde la v0.5.0, «Calistenia: nivel alto» (avanzado). Sesiones de unos 20 a 30 minutos con calentamiento y estiramientos. Series alternas, circuitos y cada minuto.
- Prueba de nivel al empezar y al terminar cada programa, una por material (`PRUEBAS`). Con pesa, la sentadilla goblet se hace con la pesada, como piden las marcas; una prueba cuenta si se apuntó alguna serie, aunque se terminara antes (v0.5.1). Sesiones sueltas: exprés de 12 minutos, con pesa o sin ella, sin pesa y movilidad (`sueltasDe`). Movilidad de 10 minutos, doce posturas en dos vueltas (`movilidad`, v0.6.0).
- Subir de nivel (v0.5.0, petición del usuario): se mide en la prueba de nivel, que toca al empezar y al terminar cada programa. Si la última prueba con el material actual llega a todas las marcas del nivel siguiente, la app propone subir: al terminar la prueba, en Hoy («Subir» con «Deshacer», o «Ahora no», que lo quita de Hoy hasta la siguiente prueba) y en Entrenar, donde siempre se ven las marcas y lo conseguido. Subir pasa al programa de ese nivel con el mismo material, desde la primera sesión, y a la bici de ese nivel (`subirNivel`). Marcas (`MARCAS`):

  | Nivel | Sin pesa | Con mancuerna (v0.6.0) | Con pesa |
  | --- | --- | --- | --- |
  | Intermedio | 10 flexiones completas, 25 sentadillas libres y plancha completa de 45 s | 10 flexiones completas, 15 sentadillas goblet con 12,5 kg o más, 15 pesos muertos rumanos con 15 kg o más y plancha completa de 45 s | 10 flexiones completas, 15 sentadillas goblet con 12 kg o más, 15 pesos muertos con 16 kg o más y plancha completa de 45 s |
  | Avanzado | 20 flexiones completas, 40 sentadillas libres y plancha completa de 90 s | 20 flexiones completas, 25 sentadillas goblet con 15 kg o más, 30 pesos muertos rumanos con 15 kg o más y plancha completa de 90 s | 20 flexiones completas, 25 sentadillas goblet con 16 kg o más, 30 pesos muertos con 16 kg o más y plancha completa de 90 s |

- Pesa más pesada (v0.4.0): cuando un ejercicio de piernas o cadera con pesa está en su última variante y en el tope de la progresión, la app propone la pesa siguiente, 4 kg más (`sugerirPesa`, hasta 32 kg).
- Mancuerna regulable (v0.6.0, petición del usuario): se indican lo más ligero, lo más pesado y el escalón (0,5 a 5 kg; por defecto de 10 a 15 kg de 2,5 en 2,5). Once ejercicios: sentadilla goblet, peso muerto rumano, zancada atrás, puente de glúteo, remo, press en suelo, pullover, paseo con la mancuerna en una mano, peso muerto a una pierna y, en el nivel intermedio, press de pie y sentadilla búlgara. Nada de swing, halo, levantamiento turco ni arrancada con mancuerna. Programas «Mancuerna: primeras 4 semanas», «Mancuerna: fuerza y fondo» y «Mancuerna: nivel alto», y prueba de nivel con mancuerna. Cada ejercicio lleva su peso (`kg_mancuerna`), que parte de la carga del programa y se puede elegir en su ficha. En el tope de la progresión, al terminar la sesión se propone subir al peso siguiente; con el peso máximo, la variante siguiente; y al final, la pesa rusa (16 kg).
- Mezcla con calistenia (v0.6.0): sin pesa y con la mezcla activada, cada sesión de calistenia lleva un bloque con mancuerna antes de los estiramientos (`sesionPara`).
- Habilidades sin barra (v0.7.0, `src/lib/habilidades.ts`, Entrenar, Habilidades sin barra): seis ramas con 40 pasos del catálogo sin pesa, de más fácil a más difícil y siempre sin saltos ni barra de dominadas (decisión del usuario). Flexiones: de la pared a completas con pausa. Hombros y brazos: fondos en una silla y flexiones en pica. Piernas: de sentarse en una silla a la búlgara lenta. Cadera: del puente con dos piernas al peso muerto a una pierna lento. Abdomen: planchas hasta 90 segundos, plancha lateral, plancha tocándote el hombro y barca. Espalda: superman y Y, T y W boca abajo. Un paso se consigue con una serie que llega a la marca (repeticiones seguidas, por lado o segundos) con esa variante o una más difícil; conseguir uno da por hechos los anteriores de su rama. Cada rama enseña el último paso conseguido, el siguiente y el que viene después, y se despliega entera. En el siguiente paso, «Practicarlo en tus sesiones» elige esa variante.

## 5. Entreno guiado

- Pantalla completa, una cosa cada vez, con la figura animada, la técnica a un toque, cuenta atrás con pitidos, voz en español y la pantalla encendida.
- Repeticiones: se ajustan antes de pulsar «Hecho». Por tiempo: 3 segundos para prepararse, cuenta atrás y aviso para cambiar de lado a la mitad. Pruebas: el máximo o cronómetro.
- Pausa, saltar paso, terminar antes guardando lo hecho y salir sin guardar. La pausa no cuenta como tiempo de entreno, también si se salta un paso con ella puesta. Terminar antes con series sin hacer guarda la sesión como a medias (v0.5.1).
- Entreno a medias (v0.5.1): lo hecho se guarda como borrador en el iPhone a cada paso (12 horas). Si iOS cierra la app, Hoy ofrece «Seguir» (en pausa, en el mismo paso), «Guardar» lo hecho o «Descartar». Lo mismo con la bici. Desde la v0.7.1, la pantalla de inicio de un entreno o de la bici avisa de lo que hay a medias con «Seguir donde lo dejé», y empezar de nuevo pide confirmación.
- Cada minuto (EMOM): «Siguiente minuto» apunta las repeticiones, igual que el final del minuto (v0.7.1). Un paso con cuenta atrás que termina solo cuenta como mucho su duración, aunque se esté en otra app. El botón principal no responde justo después de cambiar de paso, para que un doble toque no salte el siguiente.
- Al terminar: tiempo, calorías estimadas, kilos movidos (sin pesa, series hechas), cómo ha ido (fácil, bien o duro) y los logros nuevos (v0.6.0).
- Cambio de peso de la mancuerna (v0.6.0): antes de un ejercicio con otro peso, un descanso de 45 segundos con «Pon la mancuerna a X kilos» en pantalla y por voz. Al empezar, la app recuerda apretar bien los discos.
- Música (v0.6.0, opción A elegida por el usuario): un enlace de Spotify por tipo de sesión (fuerza, bici y movilidad) en Ajustes, Música; un tipo sin lista usa la primera que haya. Al empezar una sesión, «Poner música» abre la lista en la app de Spotify y el usuario vuelve a PuchiGym. Solo se guarda el enlace, sin conectar con la cuenta de Spotify (su API exige cuenta Premium del dueño de la app y no reproduce bien en el iPhone). Los pitidos se mezclan con la música (`audioSession` en modo `ambient`); la voz puede bajar la música un momento.
- Descanso ajustable (v0.4.0): con −15 s y +15 s en cada descanso. Lo cambiado se recuerda para el descanso que va detrás de ese ejercicio, entre −60 y +120 s y nunca menos de 10 s (`Perfil.descansos`).
- Sesión corta (v0.4.0): «Tengo 15 minutos» en Hoy y en Entrenar, y Completa o Corta antes de empezar, en sesiones de 18 minutos o más (`recortar`): calentamiento corto, la mitad de las series, una vuelta menos en los circuitos y la mitad de minutos en los de cada minuto. Cuenta como la sesión del programa.
- Progresión por ejercicio (v0.4.0, `src/lib/progresion.ts`): dos sesiones seguidas fáciles en un ejercicio (todas las series al objetivo y la sesión marcada fácil, o alguna serie 2 repeticiones o 5 segundos por encima) suben un paso; dos duras lo bajan. Cada paso suma 2 repeticiones (1 si es por lados) o 5 segundos, hasta 3 pasos; en el tope se propone la variante siguiente. Cambiar de variante empieza la progresión de cero desde ese momento, y solo cuentan las series hechas con la variante actual (v0.5.1). No se aplica a pruebas, calentamientos ni estiramientos.
- «Me molesta» (v0.4.0): en el entreno o en el detalle del ejercicio. Durante 14 días el ejercicio baja a la variante más fácil o, si no la hay, se cambia por otro que no cargue la zona (`arregloMolestia`). La app recuerda consultar a un médico si es dolor.
- Chequeo antes de empezar (v0.7.0, `src/lib/chequeo.ts`): en las sesiones de fuerza, no en las pruebas ni en la movilidad. Sueño (bien, regular o mal), energía (mucha, normal o poca) y si algo molesta. Sueño regular suma 1 punto, mal 2 y poca energía 2. Con 2 puntos o más se activa «Hoy, más suave»; con 4 (mal sueño y poca energía), la app propone además movilidad en su lugar. Con molestias, cada ejercicio se toca para marcar «Me molesta» antes de empezar. Lo contestado se guarda con la sesión.
- Sesión suave (v0.7.0): a mano o por el chequeo. Variantes un paso más fáciles, sin la progresión y, con mancuerna, un peso por debajo. No cuenta para subir en los ejercicios ni como sesión dura para la descarga.

## 6. Bici estática

- Sesiones guiadas por fases con vatios objetivo a partir del ritmo cómodo: suave 75 %, moderado 100 % y fuerte 135 %.
- Al terminar se apuntan los vatios medios (propuestos con la sesión) y, si se quiere, las calorías que marca la bici. Si ha resultado fácil o dura, la app propone subir o bajar el ritmo cómodo 5 W.
- También se puede apuntar una sesión sin guía: minutos y vatios medios.
- Prueba de ritmo (v0.4.0): cada 4 semanas y al menos 4 sesiones de bici después de la anterior, la siguiente sesión guiada es la prueba (3 minutos suaves, 15 a ritmo cómodo y 2 suaves). Con los vatios de los 15 minutos se propone el nuevo ritmo cómodo. Una prueba terminada antes no cuenta (v0.5.1), salvo si se para en la vuelta a la calma con lo que se mide ya hecho (v0.7.1, también en la FTP).
- Gráfico de los vatios medios de las últimas 24 sesiones en Entrenar, Bici.
- Prueba FTP (v0.7.0, opcional, en Entrenar, Bici): 35 minutos, con 10 de calentamiento (dos arrancadas de un minuto), 20 al máximo que se aguante de forma constante y 5 suaves. El FTP es el 95 % de la media de los 20 minutos. Zonas de potencia de la 1 a la 6 (recuperación, resistencia, tempo, umbral, VO2 máx y anaeróbica, las de Coggan) y propuesta de ritmo cómodo al 65 % del FTP, en medio de la zona 2. Con FTP, las sesiones guiadas dicen en qué zona va cada fase y el objetivo de los 20 minutos sale del FTP; sin él, el 145 % del ritmo cómodo. El FTP se cambia o se quita en Entrenar, Bici. La prueba no cuenta para la siguiente sesión guiada.

## 7. Calorías

- Bici: kilojulios en los pedales (vatios por segundos entre mil), que equivalen aproximadamente a las kilocalorías gastadas.
- Pesa y sin pesa: MET por el peso y el tiempo de cada tipo de bloque (fuerza 5, circuito 6, calentamiento y estiramientos 2,8).
- Siempre se presentan como estimaciones.

## 8. Peso y proyecciones

- Pesadas con fecha (una por día) y medidas opcionales: cintura y, desde la v0.7.0, cadera y pecho (decisión del usuario). Peso enseña la última de cada medida y lo que ha cambiado desde la primera.
- Media de 7 días y tendencia con las 4 últimas semanas (al menos 4 pesadas en 10 días o más).
- Fecha estimada para llegar al objetivo, con horquilla, y ritmo necesario si se pone fecha. Se cuenta desde hoy, no desde la última pesada (v0.5.1).
- Lo que aporta el ejercicio (kcal por semana y kilos al mes, con 7.700 kcal por kilo) y simulador de calorías extra a la semana.
- Avisos: bajar más del 1 % del peso por semana tres semanas seguidas, o tres semanas sin bajar.
- Hitos (v0.6.0, `src/lib/hitos.ts`): cada 2 kg y cada 5 % menos desde el peso de partida (la media de la primera semana), hasta el objetivo. Se consiguen cuando la media de 7 días baja de ese peso, no con una pesada suelta. Peso enseña los conseguidos y el siguiente con su fecha prevista; Hoy celebra uno conseguido en los últimos 7 días, y al apuntar el peso se avisa.
- Fotos de progreso (v0.7.0, `src/lib/fotos.ts`): se guardan solo en el iPhone, en una base aparte de los datos (`puchigym-fotos`), reducidas a 1280 píxeles. Cuadrícula en Peso, foto a pantalla con «Borrar la foto» y «Antes y ahora» con la primera y la última.
- Para llegar al objetivo (v0.4.0): estado (llegado, en camino, lento o parado; lento si se llega después de la fecha objetivo, a menos de 0,2 kg por semana o en más de 3 años en la buena dirección; parado si la tendencia no va hacia el objetivo) y dos opciones con su efecto en kilos al mes y en la fecha: una sesión más de bici a la semana o 10 minutos más en cada sesión de bici. La primera se añade a la semana con un botón si cabe. La app recuerda que lo que más pesa es la comida.

## 9. Progreso

- Racha de semanas cumplidas, gráfico de las últimas 12 semanas (calorías o minutos, fuerza y bici), resumen de cada semana, pruebas de nivel, mejores marcas e historial con detalle, cambio del esfuerzo y borrado.
- Evolución por ejercicio (v0.4.0): en el detalle de cada ejercicio, la mejor serie de cada sesión en un gráfico (`evolucionEjercicio`). En Progreso, de la primera prueba de nivel a la última.
- Resumen del mes (v0.4.0): este mes o el pasado (los cinco primeros días del mes, el pasado) con sesiones, minutos, calorías, semanas cumplidas, series o kilos movidos, vatios, mejoras y peso medio. Se comparte como imagen (1080 por 1350) desde la hoja de compartir; el peso solo si se activa.
- Logros (v0.6.0, `src/lib/logros.ts`): se calculan con lo guardado. Primera sesión; 10, 25, 50, 100 y 200 sesiones; primera semana cumplida; los minutos de la semana; 4, 12 y 26 semanas seguidas; primer programa terminado; marcas de intermedio y de avanzado; media hora y 10 sesiones de bici; los primeros hitos del peso y el peso objetivo. Los tres últimos en Progreso y todos, con lo que falta, en Logros.
- Analizar con Claude (v0.4.0): texto de las últimas 8 semanas (nivel, plan, semanas, ejercicios, bici y, si se quiere, el peso) que se ve antes de enviarlo; abre claude.ai con el texto, o lo copia o comparte. Sin API ni coste. Desde la v0.7.0 lleva también el resumen del chequeo, las semanas de descarga, el FTP y, con el peso, las medidas (primera y última). Nunca las fotos.

## 10. Datos

- Copia diaria en el iPhone (al abrir la app y al volver a ella), copia manual y copia antes de importar, restaurar o borrar, y antes de adaptar los datos a un esquema nuevo, con lo que había tal cual (v0.7.1). La de antes de importar solo se salta si hay una de hace menos de 15 minutos con los mismos datos (v0.5.1). Se conservan las de los 3 últimos días (hoy y los dos anteriores) y las anteriores se borran solas (decisión del usuario, v0.3.0); siempre queda la más reciente y nunca más de 10 (`copiasSobrantes`).
- Exportar e importar un archivo JSON. Importar sustituye todo y antes guarda una copia. Las fotos no van en las copias del iPhone ni en el archivo, salvo que se active «Incluir las fotos» al exportar (decisión del usuario, v0.7.0); un archivo que las trae sustituye las del iPhone al importarlo. «Empezar de cero» no borra las fotos. Al importar se comprueba la forma del perfil, las sesiones y las pesadas; si las fotos no se pueden guardar, no se importa nada (v0.7.1).
- Guardado (v0.7.1): si una escritura falla, se reintenta enseguida y, si sigue fallando, al salir y volver a la app; «Actualizar» no recarga con datos sin guardar. Con datos de una versión más nueva de la app, no se escribe nada.
- Base del iPhone con tiempo máximo (v0.7.2): toda apertura y transacción de IndexedDB pasa por `src/lib/idb.ts`, que la anula si iOS no contesta (4 s los datos, 10 s las copias y 20 s las fotos). Lo que no llega al disco se queda en la app y se reintenta solo; las sesiones se dan por guardadas en la app y su borrador sigue hasta que están en el disco. Al volver a la app tras más de 20 s fuera, una escritura de prueba. El registro anota lo lento, lo que no contesta y las paradas de 5 s o más con la app a la vista.
- Datos de prueba (4 semanas inventadas) que se borran de una vez sin tocar lo real. No inventan pesadas en los días que ya tienen una real (v0.5.1). Con la comida configurada, también los 7 días anteriores de comidas, salvo los que ya tienen apuntes reales (v0.8.0).
- Actualización (v0.5.1): el aviso de versión nueva no sale durante un entreno ni una bici, y «Actualizar» espera a que se guarde lo pendiente.
- Aviso en Hoy (v0.4.0): con datos reales y 14 días sin exportar (o sin exportar nunca desde el primer dato), «Exportar» o «Más tarde», que lo aplaza 3 días.

## 11. Comida (v0.8.0)

- Pestaña Comida con un control segmentado: Registro y Ayuno. Productos y comidas habituales cuelgan de ella. Hoy enseña lo comido frente al objetivo y el ayuno en curso.
- Objetivo (`src/lib/nutricion.ts`): gasto en reposo por Mifflin-St Jeor con sexo, edad y altura (solo en el iPhone) y el peso actual (media de 7 días o la última pesada), por el factor de actividad (sedentaria 1,2, ligera 1,375, moderada 1,55, alta 1,725; se propone por los entrenos de la semana). Menos el déficit del ritmo elegido (0, 0,25, 0,5 o 0,75 kg a la semana, a 7.700 kcal por kilo), con un déficit de como mucho el 25 % del gasto y un mínimo de 1.500 kcal (hombre) o 1.200 (mujer). Al llegar al peso objetivo, mantener. Proteína: 1,6, 1,8 o 2 g por kilo. Se puede escribir un objetivo a mano. No se suman las calorías del ejercicio (ya cuentan en la actividad).
- El día enseña calorías y proteína; hidratos y grasas, en el detalle.
- Productos: valores por 100 g o 100 ml, ración habitual opcional, marca, supermercado, código de barras, favorito, comprobado con la etiqueta y si rompe el ayuno. Unos 125 frescos de referencia cargados al configurar la comida (`src/lib/frescos.ts`, valores redondeados de tablas de composición). Un producto usado no se borra: se archiva. Al corregir uno ya apuntado, la app pregunta si se corrige también lo apuntado; si no, el historial se queda como estaba.
- «Pegar de Claude» (`src/lib/pegarProductos.ts`): instrucciones para copiar con los supermercados elegidos y una línea por producto (`Nombre | Marca | Supermercado | Código de barras | g o ml | kcal | Proteínas | Hidratos | Azúcares | Grasas | Fibra | Sal | Ración`). Antes de guardar se ven los nuevos, los que cambian (antes y ahora) y los errores por línea, con «Deshacer».
- Registro por momentos (desayuno, comida, merienda, cena y otros) con hora: recientes, favoritos, habituales y todos, con búsqueda; cantidad con atajos de ración; apunte rápido solo con calorías; «Igual que ayer» por momento; guardar un momento como comida habitual. Cada apunte guarda sus valores al apuntarlo.

## 12. Ayuno (v0.8.0)

- Protocolo: 12:12, 14:10, 16:8 o 18:6; por defecto 14:10 las dos primeras semanas y después 16:8 (`cambio`). Hora de la cena, que cierra la ventana de comidas, y días con ayuno. Apagado hasta que se activa.
- El ayuno sale de lo apuntado (`src/lib/ayuno.ts`): la última comida lo empieza y la primera después lo termina. El agua, el café solo, el té y las infusiones no lo rompen. Entre dos comidas solo hay ayuno si pasan 8 horas y la ventana ya se había cerrado; el día empieza a las 5 de la mañana. Marcas a mano para empezar, terminar o corregir las horas, sin comidas apuntadas en medio y de 72 horas como mucho.
- Pantalla: anillo con lo que lleva y a qué hora termina, «Terminar», «Cambiar el inicio», semana, racha de días cumplidos (solo los días con ayuno) y últimos ayunos. Aviso opcional en el calendario del iPhone con un archivo .ics (apagado por defecto). Nota de salud: medicación para la diabetes o la tensión, embarazo o problemas con la comida, consultar antes.

## Fuera de esta versión

- Rutinas propias y varios usuarios (decisión del usuario).
- Leer el Apple Watch, Salud o la bici por Bluetooth: una app web no puede.
- Reproducir Spotify dentro de la app con la cuenta del usuario (opción B, descartada el 07/12/2026): la API de Spotify exige una cuenta Premium del dueño de la app, admite pocos usuarios y su reproductor web no va bien en el iPhone.
