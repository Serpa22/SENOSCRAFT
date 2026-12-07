# Lista de tareas

## Fase 0 · Preguntas y accesos
- [x] Preguntas iniciales (panel: no se sabe · accesos: no se sabe · misiones: las ponen los admins · dominio: Vercel gratuito)
- [ ] Averiguar el tipo de panel de Vultam y si hay SFTP / clave API (hace falta una captura del panel)

## Fase 1 · Dirección visual  ← PUNTO DE CONTROL 1 (pendiente de OK)
- [x] Recursos del logo (WebP/AVIF, icono, versión en vóxeles para la intro)
- [x] Tres direcciones visuales (`/direcciones`)
- [x] Home en alta fidelidad: intro de vóxeles, hero 3D, píldora en vivo, marcador con rotura de cristal,
      kill feed, «Los 12», cifras, selector de ediciones fijado, aviso de eliminación, 404
- [x] Revisión con capturas en móvil (390 px) y escritorio (1440 px), sin errores de consola
- [x] OK del dueño a la dirección visual (dirección A, «Fuego violeta»)
- [ ] Logo en SVG: el logo es una ilustración con texturas; un trazado automático lo estropea. Se usa el
      original en AVIF/WebP y se propondrá aparte una versión vectorial simplificada (favicon, una tinta)

## Fase 2 · Supabase + puente + servidor de pruebas
- [x] Verificado: el servidor real responde por mcstatus.io (Java 26.3, protocolo 777)
- [x] Verificado: 26.3 necesita Java 25 y guarda estadísticas en `world/players/stats`
- [x] Verificado: Mineflayer llega hasta 26.1 (todavía no 26.3) → bots en 26.1, validación de formato en 26.3
- [x] Esquema, RLS, vistas y funciones (`supabase/migrations`), probado en PostgreSQL local
- [x] Edge Function `ingest` (HMAC-SHA256 + marca de tiempo, límites, validación) — escrita; núcleo probado en local
- [x] SenosBridge: RCON, lector de logs, estadísticas, logros, cola con reintentos, latido, importación histórica
- [x] Lector de logs probado con las 104 plantillas `death.*` de 26.3 y con intentos de fingir muertes por chat
- [x] Prueba de extremo a extremo con 5 bots (29/29 comprobaciones, ~1 s de latencia media)
- [x] Web caída a propósito → la cola reenvía todo al volver
- [x] Importación histórica desde cero, repetible sin duplicados
- [x] Proyecto de Supabase `senos` creado (gratis, región París; `edgelab` pausado con OK del dueño) y migraciones aplicadas
- [x] `ingest` desplegada y asesor de seguridad de Supabase sin avisos
- [ ] Guardar el secreto `INGEST_SECRET` en Supabase (a mano: el formulario automático está desactivado)
- [x] Vercel: proyecto `senos` enlazado al repositorio (cada push a la rama despliega) · https://senos-delta.vercel.app
- [ ] Lector por consola en vivo (Pterodactyl/Pelican) cuando se sepa qué panel es
- [ ] Probar el acceso SFTP contra el panel real (escrito, sin probar: aquí no hay servidor SFTP)
- [ ] Traducción al español de los títulos de los logros
- [x] Web conectada a Supabase (Realtime + sondeo de 30 s; aviso «sin señal» a los 90 s; demo solo si la edición no tiene jugadores)

- [x] Panel de Vultam identificado (tipo Pterodactyl): conector por su API (consola en vivo + archivos), sin RCON ni reinicio. Probado contra un panel simulado; falta probarlo contra el real
- [x] Zona horaria del servidor: el puente la detecta sola (`SERVER_TZ=auto`)
- [x] Acceso al panel real comprobado en solo lectura (archivos, registro en UTC, `hardcore=true`). Falta probar la consola en vivo desde el ordenador del dueño
- [x] Formato real del registro 26.3 (`System chat:` y nombres con prefijo de equipo): importación de prueba con 240 entradas, 3 muertes, 9 jugadores
- [x] Resurrecciones (datapack del servidor: ritual hasta el día 10 o admin): el puente lee el modo de juego guardado y la web deshace la eliminación y anota el regreso
- [ ] Del dueño: poner `INGEST_SECRET` en Supabase, arrancar el puente en su ordenador (guía, pasos 2–4) y renovar la clave del panel

## Fase 3 · Frontend completo
- [x] Edición III `/senosdeath-iii` (en directo, Los 12, cementerio, ranking con podio 3D, misiones, crónica, reglas, último en pie)
- [x] Jugador `/jugador/[nombre]`, servidor, legal (aviso, privacidad, cookies), sitemap y robots
- [x] Skins reales: se piden a los servidores oficiales de sesión desde `/api/skin/[uuid]` (sin terceros; la CDN las guarda un día)
- [x] Cromo para compartir por jugador (imagen Open Graph)
- [ ] Pendiente de pulir: cromo con la skin y la tipografía de la web; mapa de calor de muertes y «zona» de cada muerte (Fase 4)
- [ ] Pendiente de revisar con el dueño: texto de las reglas y forma de contacto de las páginas legales
- [ ] Pendiente (Fase 6): primera carga con datos reales ya en el HTML (ahora se ve un instante la demostración)

## Fase 4 · Mapa diario
- [x] Renderizador propio en `/map` (sin Java ni texturas del juego; en vez de BlueMap, que exige Java y los recursos del juego): lee las regiones en solo lectura y pinta la imagen cenital. Probado con mundos 26.1 y 26.3 generados en local
- [x] El puente lo lanza una vez al día: baja solo las regiones cambiadas y sube la imagen firmada a la función `map`
- [x] Privacidad: publicación con retraso (`map_delay_days`), dirección de la imagen imposible de adivinar, zonas de caída en celdas de 128 bloques y también con retraso
- [x] El lugar de cada muerte se lee del archivo del jugador (ya no hace falta preguntar por consola)
- [x] Web: sección «Mapa» con visor (arrastrar, pellizcar, teclado), línea temporal por días y zonas de caída
- [x] Probado con el servidor real: el puente del dueño subió el primer mapa y los lugares de las muertes
- [x] Mapa v2: color por bloque, tonos por bioma, relieve, agua con fondo y teselas a tamaño real al acercar (arreglado además el formato de paleta de 26.x, que dejaba medio mundo en gris)
- [x] Visor: la rueda del ratón acerca el mapa sin mover la página
- [x] Visor en lienzo (canvas): nítido a cualquier zoom, hasta 28 px por bloque
- [ ] Pendiente: Nether y End, y mapa de calor cuando haya más caídas

## Fase 5 · Galería, panel de admin, archivo I y II
- [x] Galería pública por edición: fotos a pantalla completa, filtros por tipo y enlaces a vídeos sin incrustar
- [x] Páginas de archivo `/senoscraft-i` y `/senoscraft-ii` (y de cualquier edición futura): sellado, historia, clasificación final, galería, cuenta atrás
- [x] Panel `/admin` con enlace al correo: estado del puente, jugadores, misiones, galería, ediciones y ajustes (`docs/guia-admin.md`)
- [x] Asistente de nueva edición y relevo de edición activa
- [x] Ajustes conectados a la web: aviso general y dirección del servidor (oculta por defecto)
- [x] Base de datos: almacén de fotos, funciones de admin en esquema privado, cuentas solo para la lista de admins; asesor de seguridad sin avisos propios
- [ ] Del dueño: poner la dirección de la web en Supabase (guía del panel, apartado 1) y probar la entrada con el enlace
- [ ] Probado con datos simulados; falta la prueba real de subida de fotos con la sesión del dueño
## Fase 6 · QA completo (Lighthouse, accesibilidad, Playwright)
- [x] Primera carga con datos reales ya en el HTML (foto del estado, renovada cada 30 s; el navegador la pone al día al instante)
- [x] Lighthouse en local (móvil simulado): accesibilidad 96–100, SEO 100, buenas prácticas 96 (el único fallo es del entorno de pruebas)
- [x] Corregido: contraste del feed, salto de maquetación de la portada al cargar las fuentes (CLS 0,14 → 0), «Día 3» fijo en la portada
- [x] Pruebas en navegador (390 px y 1440 px) de archivo, galería, visor de fotos y las seis pestañas del panel: sin errores ni desbordes
- [ ] Rendimiento de la portada en móviles flojos: el 3D ya se salta en equipos modestos; medirlo en un móvil real
- [ ] Pruebas automáticas guardadas en el repositorio (ahora son guiones sueltos de la sesión)
## Animaciones 3D de scroll (petición del dueño, 7 dic)
- [x] Portada: «El descenso», sección fija en la que el scroll baja la cámara por un trozo de mundo en 3D (superficie → cuevas → lava → abismo) con cuatro mensajes
- [x] Portada: el logo y el texto se cierran en 3D al bajar; la isla del fondo gira y se hunde con el scroll
- [x] Cifras y mapa entran tumbados y se enderezan con el scroll; el revelado general gana profundidad
- [x] Sin 3D (movimiento reducido, equipo modesto o sin WebGL) queda una lista normal con el mismo texto
- [ ] Medir fluidez en un móvil real; referencia «prokeys» sin identificar (falta el enlace)

## Fase 7 · Servidor real (RCON, importación, despliegue) — puntos de control 2, 3, 4 y 5
## Final · Informe y propuesta opcional de Fabric
