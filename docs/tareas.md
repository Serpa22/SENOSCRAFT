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
- [ ] OK del dueño a la dirección visual
- [ ] Logo en SVG: el logo es una ilustración con texturas; un trazado automático lo estropea. Se usa el
      original en AVIF/WebP y se propondrá aparte una versión vectorial simplificada (favicon, una tinta)

## Fase 2 · Supabase + puente + servidor de pruebas
- [ ] Verificar compatibilidad con Minecraft 26.3 (BlueMap CLI, Mineflayer, servicio de skins, mcstatus.io)
- [ ] Esquema, RLS, Edge Function `ingest` (HMAC), cron
- [ ] SenosBridge: ping, RCON, lector de logs (claves `death.*`), estadísticas, cola y reintentos
- [ ] Servidor vanilla 26.3 de pruebas con bots

## Fase 3 · Frontend completo
- [ ] Edición III (en directo, cementerio, ranking, misiones, crónica, reglas, último en pie)
- [ ] Jugador, servidor, legal, tarjetas OG por jugador

## Fase 4 · Mapa diario
- [ ] Copia limpia, render BlueMap CLI, imagen cenital, línea temporal, privacidad

## Fase 5 · Galería, panel de admin, archivo I y II
## Fase 6 · QA completo (Lighthouse, accesibilidad, Playwright)
## Fase 7 · Servidor real (RCON, importación, despliegue) — puntos de control 2, 3, 4 y 5
## Final · Informe y propuesta opcional de Fabric
