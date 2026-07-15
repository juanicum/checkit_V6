# ChecKit v5

Herramienta interna de ChequeaBolivia para redactar verificaciones, generar copys para Facebook y convertir verificaciones o descripciones en guiones de videoverificación.

## Variables de entorno en Vercel

```bash
OPENAI_API_KEY=tu_clave_openai
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
ADMIN_DELETE_KEY=una_clave_privada_para_el_administrador
```

`ADMIN_DELETE_KEY` se usa para permitir que solo el administrador elimine verificaciones o guiones desde los repositorios.

## Base de datos

En Supabase, entra a SQL Editor y ejecuta todo el archivo:

```text
supabase/schema.sql
```

La versión v5 agrega:

- Visualización completa de verificaciones guardadas.
- Borrado de verificaciones solo con clave de administrador.
- Repositorio de guiones con visualización completa.
- Borrado de guiones solo con clave de administrador.
- Tabla `app_users` con roles `admin` y `user` para preparar autenticación futura.
- Campos para distinguir versión corta y versión larga/corta.
- Campo `conclusion` en guiones.

## Redacción

La regla de extensión es:

- Si el primer hallazgo tiene 2 o menos evidencias con fuente, se genera versión corta.
- Si el primer hallazgo tiene más de 2 evidencias con fuente, se genera versión larga y versión corta.

Cada evidencia permite definir:

- Descripción de la evidencia.
- Fuente.
- Texto a enlazar: palabra, grupo de palabras o frase que llevará el hyperlink.

## Videoverificación

Los guiones se generan para 40 a 60 segundos e incluyen:

- Gancho.
- Guion editable.
- Conclusión sugerida.
- Texto en pantalla.
- Guía de filmación organizada en Hook, Desarrollo y CTA.
- Copy de publicación.
