# Guía del panel de administración

El panel está en **`/admin`** (por ejemplo `https://senos-delta.vercel.app/admin`). No sale en el menú ni en buscadores.
Sirve para lo poco que la web no puede saber sola: misiones, fotos, avisos y correcciones.

> Regla de oro: **lo normal es no tocar nada**. Entradas, muertes, horas, logros y mapa los apunta el puente.
> El panel nunca toca el servidor de Minecraft: solo cambia lo que enseña la web.

## 1. Preparación (una sola vez)

Para que el enlace del correo te devuelva a la web hay que decirle a Supabase cuál es la web:

1. Entra en <https://supabase.com/dashboard> → proyecto **senos**.
2. Menú izquierdo: **Authentication** → **URL Configuration**.
3. En **Site URL** escribe `https://senos-delta.vercel.app/admin` y pulsa **Save**.
4. En **Redirect URLs** pulsa **Add URL**, escribe `https://senos-delta.vercel.app/**` y guarda.
5. Recomendado: **Authentication** → **Sign In / Providers** → desactiva **Allow new users to sign up**.
   El panel ya no admite registros, pero así queda cerrado también por el lado de Supabase.

Si algún día la web cambia de dominio, repite los pasos 3 y 4 con la dirección nueva.

## 2. Entrar

1. Abre `/admin`, escribe tu correo y pulsa **Enviarme el enlace**.
2. Abre el correo (remitente: Supabase Auth; mira en spam) y pulsa el enlace **en el mismo navegador**.
3. La sesión se queda guardada en ese navegador. Para cerrarla: **Salir**.

- Solo entran los correos de la lista de admins (pestaña **Ajustes**). El mensaje de «mira tu correo» sale
  siempre, sea o no un admin: es a propósito, para que nadie pueda tantear la lista.
- El correo gratuito de Supabase manda **muy pocos mensajes por hora**. Si no llega, espera un rato antes de pedir otro.

## 3. Pestañas

Arriba a la derecha eliges **sobre qué edición trabajas** (por defecto, la activa).

### Estado
Si el puente está conectado, cuánto retraso lleva, su último error, el último mapa y cuántas fotos quedan por aprobar.
«Sin señal» casi siempre significa que el ordenador del puente está apagado: al encenderlo se pone al día solo.

### Jugadores
| Botón | Qué hace | Cuándo usarlo |
|---|---|---|
| **Eliminar** | Marca al jugador como muerto, con el texto que escribas | Murió en el juego y la web no se enteró |
| **Revivir** | Borra su eliminación (tumba y puesto) | Lo habéis revivido y la web no lo ha detectado, o fue un error |
| **Ganador** | Proclama al ganador de la edición | Si el aviso automático está apagado o queréis adelantarlo |
| **Ocultar / Mostrar** | Lo quita de toda la web sin borrar sus datos | Alguien no quiere aparecer (derecho de supresión) |

Todos piden confirmación. Ninguno hace nada dentro del juego.

### Misiones
- **Nueva misión**: título, descripción, recompensa y cómo se comprueba:
  - *La validáis vosotros*: la dais por completada a mano con **Apuntar**.
  - *Un logro del juego*: se completa sola. Hay que poner el identificador, p. ej. `minecraft:end/kill_dragon`.
  - *Una estadística*: se completa sola al llegar a la cifra, p. ej. `minecraft:killed/minecraft:zombie` y `100`.
- Mientras no marques **Publicada** es un borrador que solo veis los admins.
- Con fecha de apertura futura sale en la web como «misión clasificada» con cuenta atrás.
- Las flechas ↑ ↓ cambian el orden.

### Galería
- **Subir fotos**: hasta 20 de una vez. Se reducen en tu navegador y se les quitan los datos ocultos
  (fecha, dispositivo, ubicación). Se publican al momento.
- **Antes de subir**: que no se vea el chat, ni coordenadas (pantalla F3), ni nombres reales.
- **Enlazar un vídeo**: YouTube, Twitch o TikTok. En la web sale una tarjeta que abre el vídeo en su página;
  no se incrusta nada (por eso la web sigue sin cookies de terceros).
- En cada elemento: título, tipo, **Ocultar/Publicar**, **Destacar** (sale grande y primero) y **Borrar**.

### Ediciones
- **Editar**: nombre, lema, fechas, plazas y **la historia**. En SENOSCRAFT I y II, en cuanto escribas la
  historia (o subas fotos) su página deja de decir «archivo sellado».
- **Nueva edición** (asistente de 3 pasos): la crea como «próximamente», con su página y su cuenta atrás.
  No afecta a la edición en marcha.
- **Activar**: pasa el testigo. La edición activa se archiva y el puente empieza a apuntar en la nueva.
  Hazlo solo cuando el servidor tenga ya el mundo nuevo. Ojo: el menú y la página «en directo» están
  diseñados para SENOSDEATH III; estrenar una edición nueva con su propia portada es un trabajo de diseño aparte.

### Ajustes
- **Aviso**: una frase que sale en una franja en toda la web. Vacío = sin aviso.
- **Retraso del mapa**: sin retraso, 1 día (recomendado) o 3 días. Vale para los mapas que se suban desde entonces.
- **Dirección del servidor**: se guarda solo en la base de datos. Solo se enseña en «Servidor» si marcas la casilla.
- **Ganador automático**: si está marcado, la web proclama ganador en cuanto solo queda uno vivo.
- **Admins**: añadir o quitar correos. No puedes quitarte a ti mismo.

## 4. Seguridad, en corto

- El panel no tiene ninguna clave secreta: usa tu sesión, y es la base de datos la que comprueba en cada
  operación que tu correo está en la lista de admins. Quien no lo esté no puede leer ni cambiar nada privado,
  aunque llegue a abrir `/admin`.
- No compartas el enlace del correo: quien lo abra entra como tú.
- Las coordenadas exactas de las muertes no aparecen en el panel ni en la web.
