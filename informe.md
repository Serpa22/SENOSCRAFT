# Informe · Web de SENOS

Estado a 4 de diciembre de 2026. Web publicada en <https://senos-delta.vercel.app>.

## 1. Qué hay hecho

| Parte | Dónde | Estado |
|---|---|---|
| Web (Next.js, móvil primero, en español) | `/web` | Publicada. Cada cambio en la rama se despliega solo en Vercel |
| Base de datos, funciones y almacenes | `/supabase` | Proyecto `senos` (gratis, París). Migraciones aplicadas |
| Puente SenosBridge (observa el servidor y avisa a la web) | `/bridge` | Funcionando en el ordenador del dueño |
| Renderizador del mapa (propio, sin Java ni texturas del juego) | `/map` | Lo lanza el puente una vez al día |
| Guías | `/docs/guia-servidor.md`, `/docs/guia-admin.md` | Escritas |

### Páginas
- **Portada**: intro de vóxeles, logo en 3D, marcador en vivo, feed, «Los 12», las tres eras.
- **`/senosdeath-iii`**: en directo, Los 12, cementerio, mapa, ranking con podio, misiones, crónica, galería, reglas y «último en pie».
- **`/jugador/[nombre]`**: expediente de cada jugador, con cromo para compartir.
- **`/senoscraft-i` y `/senoscraft-ii`**: archivo. Salen «sellados» hasta que los admins escriban su historia o suban fotos.
- **`/servidor`** y páginas legales (aviso, privacidad, cookies).
- **`/admin`**: panel de administración (ver su guía).

### Cómo llegan los datos
`Servidor de Minecraft → puente (solo lee) → función «ingest» de Supabase (firma HMAC + hora) → base de datos → web en tiempo real`.
Nada se instala dentro del juego y el puente nunca escribe en el servidor.

## 2. Normas del encargo: cómo se cumplen

| Norma | Cómo |
|---|---|
| Aviso «no es un producto oficial» | En el pie de todas las páginas |
| Sin logo, tipografía ni texturas de Minecraft | Logo propio, fuentes libres, mapa pintado con colores planos elegidos a mano |
| Solo nick, skin y estadísticas de juego | No hay columnas para IP, nombre real ni correo de jugadores |
| Nunca guardar el chat | El lector de registros solo reconoce entradas, salidas, muertes y logros; el resto se descarta sin guardarse |
| Sin posiciones en vivo | No se recogen. Del lugar de una muerte solo se publica una celda de 128 bloques y con retraso |
| IP del servidor oculta por defecto | No está en el código. Solo aparece si un admin la escribe en el panel y marca enseñarla |
| Ninguna clave secreta en la web ni en el repositorio | La web solo lleva la clave publicable. El secreto del puente está en Supabase y en el `.env` del puente; la clave del panel de Vultam, solo en ese `.env` |
| RLS sin avisos | El asesor de seguridad de Supabase no da avisos sobre tablas ni funciones. Queda uno genérico (ver §4) |
| El puente solo observa | Usa lectura de archivos y de consola; no ejecuta órdenes ni toca el sistema de muerte permanente |

## 3. Qué se ha comprobado y cómo

- **Puente con el servidor real**: importación del historial, entradas, muertes, resurrecciones, lugares de muerte y mapa diario (168 teselas) llegaron a la web.
- **Puente en laboratorio**: servidor 26.3 local con 5 bots, 29 de 29 comprobaciones; web caída a propósito y recuperación sin pérdidas ni duplicados.
- **Web en navegador automático** (390 px y 1440 px): portada, edición, mapa, archivo, galería, visor de fotos y las seis pestañas del panel, sin errores de consola ni desbordes.
- **Lighthouse en local**: accesibilidad 96–100, SEO 100, buenas prácticas 96.

**No comprobado todavía** (dicho tal cual):
- El **panel con una sesión real**: se ha probado con datos simulados. Falta entrar con el enlace del correo, subir una foto de verdad y crear una misión.
- El **visor nuevo del mapa con el mapa real** en el navegador del dueño (se probó con un mundo de pruebas).
- La **primera carga con datos reales** en producción (en local no hay acceso a Supabase; se ha probado que, si falla, la web sigue funcionando como antes).
- Rendimiento de la portada en un móvil modesto real.

## 4. Pendiente del dueño

1. **Supabase → Authentication → URL Configuration**: poner la dirección de la web (pasos en `docs/guia-admin.md`, apartado 1). Sin esto el enlace del correo no devuelve al panel.
2. **Renovar la clave del panel de Vultam** (se compartió por chat) y, si el panel lo permite, limitarla a tu IP.
3. **Revisar textos**: las reglas de la edición y la forma de contacto de las páginas legales.
4. **Decidir el retraso del mapa** (ahora 1 día; el mapa del día 4 se publicó sin retraso). Se cambia en el panel → Ajustes.
5. Aviso de Supabase «Leaked password protection»: es una opción de pago y no nos afecta, porque el panel no usa contraseñas.

## 5. Puntos de control que siguen cerrados

No se ha hecho, y no se hará sin tu visto bueno expreso: cambios en el servidor real, abrir puertos o tocar DNS, cualquier gasto,
dominio definitivo, avisos por Discord, mensajes dentro del juego y nada de Fabric o mods.

## 6. Siguientes pasos propuestos

- **Dominio propio** (punto de control 5): cuando elijas uno, es cambiarlo en Vercel y en Supabase.
- **Mapa**: Nether y End, mapa de calor de muertes, y la idea de **pasear por el mundo en 3D** desde la web
  (viable: el puente ya lee el mundo; habría que exportar alturas y bloques por zonas).
- **Archivo I y II**: contenido (historia, fotos, clasificación) desde el panel.
- **Nueva edición con portada propia**: el asistente crea la edición y su página; la portada «en directo» está diseñada para SENOSDEATH III.
- **Fabric (opcional)**: solo aportaría datos más finos (por ejemplo, causa exacta de muerte al instante). Hoy no hace falta.
