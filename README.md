# SENOS

Web de SENOS, un servidor privado de Minecraft entre amigos que funciona por ediciones.
Edición activa: **SENOSDEATH III** (12 jugadores, muerte permanente).

> NO ES UN PRODUCTO OFICIAL DE MINECRAFT. NO ESTÁ APROBADO NI ASOCIADO CON MOJANG O MICROSOFT.

## Estructura

| Carpeta | Contenido | Estado |
| --- | --- | --- |
| `web/` | Web (Next.js 16, Tailwind 4, GSAP, Three.js) | Fase 1: home en alta fidelidad con datos de demostración |
| `bridge/` | Puente SenosBridge (RCON + logs + estadísticas) | Pendiente (Fase 2) |
| `map/` | Mapa diario (BlueMap CLI) | Pendiente (Fase 4) |
| `supabase/` | Migraciones, Edge Functions, cron | Pendiente (Fase 2) |
| `docs/` | Guías y lista de tareas | `docs/tareas.md` |

## Arrancar la web en local

```bash
cd web
npm install
npm run dev
```

- `/` — home (dirección visual A, «Fuego violeta»)
- `/direcciones` — las tres direcciones visuales para elegir
