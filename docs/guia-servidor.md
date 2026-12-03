# Guía del servidor: conectar SENOS con la web

> Los pasos que tocan el panel **no se han hecho todavía**: los haces tú, y ninguno cambia el juego.

## Cómo funciona (en dos frases)

Un programa pequeño, **SenosBridge**, mira el servidor desde fuera (lee la consola y los archivos de estadísticas)
y se lo cuenta a la web. **No instala nada en el juego, no cambia la partida y no toca la muerte permanente: solo observa.**

## La buena noticia: no hay que reiniciar nada

El panel de Vultam es de tipo Pterodactyl, y esos paneles dejan leer la consola en vivo y los archivos con una
clave. Así que **no hace falta activar RCON, ni abrir puertos, ni reiniciar el servidor**. Los eventos llegan a la
web en uno o dos segundos.

Lo único que el puente escribe en la consola son dos preguntas que no cambian nada: `list` (quién está conectado,
cada 5 minutos) y `data get entity <jugador> Dimension` (en qué dimensión está, cada minuto por conectado). Las
verás pasar por la consola del panel. Cualquier otro comando está bloqueado en el propio código del puente.

## Paso 1 · Crear una cuenta invitada con permisos mínimos

Así, si la clave se filtrara algún día, nadie podría parar el servidor ni borrar nada con ella.

1. Crea una cuenta nueva en Vultam con otro correo tuyo (solo para el puente).
2. En el panel del servidor, pestaña **Users** → invita a ese correo y marca **solo**:
   - *Console* (leer la consola) y *Send command* (para las dos preguntas de arriba)
   - *Files → Read* y *Read content* (leer archivos)
   - Nada de *Start/Stop/Restart*, nada de escribir o borrar archivos, nada de *Backups*, *Startup* ni *Users*.
3. Entra en el panel con la cuenta invitada → icono de usuario (arriba a la derecha) → **API Credentials** →
   crea una clave. Se enseña una sola vez: guárdala en un gestor de contraseñas.

**No pegues esa clave en ningún chat.** Va solo en el archivo `.env` del puente.

## Paso 2 · Configurar el puente

Copia `bridge/.env.example` a `bridge/.env` y rellena:

| Variable | Qué poner |
| --- | --- |
| `INGEST_URL` | `https://zwhldmeyexknergjxihe.supabase.co/functions/v1/ingest` |
| `INGEST_SECRET` | El mismo secreto que guardaste en Supabase (Edge Functions → Secrets) |
| `PANEL_URL` | La dirección del panel, tal como sale en el navegador |
| `PANEL_SERVER_ID` | El código que va detrás de `/server/` en esa dirección |
| `PANEL_API_KEY` | La clave del paso 1 |

## Paso 3 · Importar lo que ya ha pasado

```bash
cd bridge
npm install
npm run import -- --dry   # enseña qué muertes ha encontrado, sin enviar nada
npm run import            # lo envía a la web
```

Reconstruye la edición desde el 1 de diciembre: entradas, salidas, logros, eliminaciones (con su causa, hora y
puesto) y horas jugadas. Se puede repetir sin miedo: no duplica nada.

Para esto sí hace falta la zona horaria real en `SERVER_TZ` (el registro solo trae la hora). El puente la detecta
solo al arrancar (`npm start`) y la escribe en pantalla: cópiala de ahí.

## Paso 4 · Dejarlo encendido

```bash
npm start
```

El puente manda un latido cada 30 s. Si la web o la red se caen, guarda los eventos en disco y los reenvía al
volver. Si se corta la consola en vivo, reconecta solo y repasa el archivo del registro para no perder nada.

## Cosas que conviene saber

- **Minecraft 26.3 guarda las estadísticas en `world/players/stats`** (antes era `world/stats`) y los logros en
  `world/players/advancements`. El puente lo detecta solo.
- **El chat no se guarda nunca**, y nadie puede fingir una muerte escribiendo en el chat: está probado.
- **Si un admin revive a alguien**, la eliminación se revierte desde el panel de la web.
- El servidor admite **15 jugadores**, no 12. Los puestos se calculan con los jugadores que haya en la whitelist.
- Las líneas «Player … standing on air - force-sending blocks below» de la consola son del propio juego (26.3);
  el puente las ignora.

## Plan B: SFTP y RCON

Si la API del panel no funcionara, el puente también sabe leer por SFTP (`FILES_MODE=sftp`) y preguntar por RCON.
RCON sí exige editar `server.properties` y reiniciar (con copia de seguridad antes y sin nadie conectado), así
que solo se usaría si no queda otra.
