# Guía del servidor: conectar SENOS con la web

> Borrador de la Fase 2. Los pasos que tocan el servidor real **no se han hecho todavía**: son puntos de control
> y se harán contigo, a una hora en la que no haya nadie conectado.

## Cómo funciona (en dos frases)

Un programa pequeño, **SenosBridge**, mira el servidor desde fuera (lee el registro y los archivos de estadísticas,
y pregunta por RCON quién está conectado) y se lo cuenta a la web. **No instala nada en el juego, no cambia la
partida y no toca la muerte permanente: solo observa.**

## Lo que necesito de Vultam

| Qué | Para qué | Dónde suele estar en el panel |
| --- | --- | --- |
| **Acceso SFTP** (host, puerto, usuario, contraseña) | Leer `logs/`, `whitelist.json`, `usercache.json` y las estadísticas | Pestaña *Settings* o *SFTP Details* |
| **Poder editar `server.properties`** | Activar RCON | Pestaña *Files* |
| **Un puerto extra** | El de RCON | Pestaña *Network* |

Si el panel resulta ser Pterodactyl o Pelican, además se puede usar su consola en vivo y los eventos llegarán
todavía más rápido. Con solo SFTP ya se cumple el objetivo (menos de 30 s).

## Paso 1 · Activar RCON (único cambio en el servidor; requiere un reinicio)

1. Haz una **copia de seguridad completa** desde el panel (pestaña *Backups*).
2. Elige una hora sin nadie conectado. Avisa por el grupo.
3. En `server.properties` cambia o añade estas tres líneas:

   ```properties
   enable-rcon=true
   rcon.port=EL_PUERTO_EXTRA_QUE_TE_DÉ_VULTAM
   rcon.password=UNA_CONTRASEÑA_LARGA_Y_ALEATORIA
   ```

   La contraseña debe tener al menos 32 caracteres aleatorios. **No la pegues en ningún chat**: se guarda solo en
   la configuración del puente.
4. Si Vultam lo permite, limita ese puerto a la IP del puente (RCON no va cifrado).
5. Reinicia el servidor.

Nada más cambia: ni `hardcore`, ni la whitelist, ni el mundo.

## Paso 2 · Configurar el puente

Copia `bridge/.env.example` a `bridge/.env` y rellénalo (SFTP, RCON y el secreto de `ingest`).
El secreto de `ingest` tiene que ser el mismo en el puente y en Supabase (secreto `INGEST_SECRET` de la Edge Function).

## Paso 3 · Importar lo que ya ha pasado

```bash
cd bridge
npm install
npm run import -- --dry   # enseña qué muertes ha encontrado, sin enviar nada
npm run import            # lo envía a la web
```

Reconstruye la edición desde el 1 de diciembre: entradas, salidas, logros, eliminaciones (con su causa, hora y
puesto) y horas jugadas. Se puede repetir sin miedo: no duplica nada.

## Paso 4 · Dejarlo encendido

```bash
npm start
```

El puente manda un latido cada 30 s. Si la web o la red se caen, guarda los eventos en disco y los reenvía al volver.

## Cosas que conviene saber

- **Zona horaria.** El registro del servidor solo trae la hora, no la zona. Hay que poner en `SERVER_TZ` la zona
  de la máquina de Vultam (se comprueba mirando la hora de la última línea del log).
- **Minecraft 26.3 guarda las estadísticas en `world/players/stats`** (antes era `world/stats`) y los logros en
  `world/players/advancements`. El puente lo detecta solo.
- **El chat no se guarda nunca**, y nadie puede fingir una muerte escribiendo en el chat: está probado.
- **Si un admin revive a alguien**, la eliminación se revierte desde el panel de la web.
- El ping público dice que el servidor admite **15 jugadores**, no 12. Los puestos se calculan con los jugadores
  que haya en la whitelist.
