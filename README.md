# VALORANT COMMUNITY

Proyecto web de comunidad competitiva conectado a Supabase.

## Configuración de Supabase

1. Abre tu proyecto en Supabase.
2. Entra en **SQL Editor** y crea una consulta nueva.
3. Abre `database/supabase_complete_upgrade.sql`, copia todo su contenido y ejecútalo.
4. Revisa que la consulta termine sin errores.
5. En **Authentication > Users**, crea o registra tu usuario.
6. Para asignar administración a tu cuenta, ejecuta el SQL de abajo sustituyendo el correo:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'
from auth.users
where lower(email) = lower('TU_CORREO@EJEMPLO.COM')
on conflict (user_id) do update set role = excluded.role;
```

El script completo puede utilizarse tanto en una instalación nueva como en una instalación existente. Está preparado para conservar registros y no elimina tablas ni datos.

## Modalidades oficiales

Las cinco modalidades están permitidas en la base de datos y en la aplicación:

- 1 vs 1
- 2 vs 2
- 3 vs 3
- 4 vs 4
- 5 vs 5

Para inscripciones a torneos, 1 vs 1 registra jugadores individuales y 2 vs 2 hasta 5 vs 5 registran equipos del mismo modo con la cantidad exacta de integrantes.

## Qué queda conectado a Supabase

- Autenticación y perfiles de usuario.
- Roles de jugador y administración.
- Equipos e integrantes.
- Torneos, inscripciones y enfrentamientos.
- Referencias de participantes para conservar las estadísticas al avanzar rondas.
- Clasificación competitiva calculada desde los resultados finalizados.
- Clips y videos en Supabase Storage.
- Comentarios, detección de lenguaje ofensivo y revisión administrativa.
- Avatares de perfil en Supabase Storage.
- Actualizaciones en tiempo real de torneos y comentarios.

## Archivos SQL

- `database/schema_supabase.sql`: esquema base.
- `database/profile_upgrade.sql`: campos de perfil y bucket de avatares.
- `database/team_modes_upgrade.sql`: modalidades 1 vs 1 a 5 vs 5.
- `database/clips_upgrade.sql`: clips y bucket de videos.
- `database/community_upgrade.sql`: comentarios y moderación.
- `database/tournament_tracking.sql`: seguimiento en vivo de torneos.
- `database/ranked_classification_upgrade.sql`: clasificación y estadísticas.
- `database/tournament_registration_fix.sql`: permisos de inscripción.
- `database/supabase_complete_upgrade.sql`: script unificado recomendado.

**Importante:** `supabase.js` contiene una clave pública `publishable/anon`, que puede utilizarse en el navegador con políticas RLS correctamente configuradas. Nunca pongas una clave `service_role` en el frontend.
