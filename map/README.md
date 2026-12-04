# Mapa diario de SENOS

Pinta una imagen del mundo visto desde arriba, una vez al día, para la sección **Mapa** de la web.

- **Solo lectura.** Lee los archivos de región del mundo (`.mca`) por el mismo acceso que el puente. No escribe ni
  borra nada en el servidor, y no hace falta instalar nada en él (ni Java, ni mods, ni plugins).
- **Sin texturas del juego.** Cada bloque se pinta con un color plano de una paleta propia (`src/palette.ts`).
- **Incremental.** La primera vez baja todo el mundo explorado (puede pasar de 1 GB). Después, solo las regiones
  que han cambiado desde el día anterior.
- **Con retraso.** La imagen se sube a la función `map` de Supabase, firmada con el mismo secreto que `ingest`.
  La web no la enseña hasta que pasa el retraso del ajuste `map_delay_days` (1 día por defecto). Hasta entonces
  nadie puede verla: su dirección lleva una parte aleatoria y la fila está oculta.
- **Nunca posiciones de jugadores.** El mapa solo tiene terreno y construcciones. Las «zonas de caída» que pinta
  la web son celdas de 128 bloques, también con retraso.

## Uso

No hay que hacer nada: el puente (`bridge`, con `npm start`) lo lanza solo una vez al día a partir de la hora
`MAP_HOUR` (las 5 por defecto), o al arrancar si ese día aún no se hizo. Con `MAP_ENABLED=0` se apaga.

A mano, desde esta carpeta (usa la configuración de `../bridge/.env`):

```bash
npm run render                     # pinta y sube el mapa de hoy
npm run render -- --out mapa.png   # solo guarda la imagen, sin subir nada
npm test
```

## Cómo está hecho

| Archivo | Qué hace |
| --- | --- |
| `src/nbt.ts`, `src/region.ts` | Leen el formato de datos del mundo (regiones y trozos comprimidos) |
| `src/render.ts` | De una región a 512×512 colores: bloque más alto de cada columna, agua por profundidad y relieve |
| `src/palette.ts` | Familias de bloques → color. Lo que no conoce lo pinta como piedra |
| `src/png.ts` | Escribe un PNG de 8 bits con paleta, sin dependencias |
| `src/daily.ts` | Caché por región, recorte a la zona principal, escala (máx. 4096 px) y subida firmada |

Límites conocidos: solo el mundo principal (el Nether está preparado en el código, pero no se publica), y las
regiones sueltas muy lejos del núcleo explorado no entran en la imagen para que no se haga gigante.
