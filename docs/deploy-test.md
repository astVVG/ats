# Despliegue de la rama test

El job de Jenkins de la rama `test` prueba el proyecto y lo despliega con Docker Compose
(MySQL, backend y frontend). Los datos y los CV se conservan entre despliegues.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `backend/Dockerfile` | Compila el jar con Maven (sin pruebas) y lo ejecuta con un usuario sin privilegios. |
| `frontend/Dockerfile` | Construye la app con Node 24 y sirve `dist/` con nginx. |
| `frontend/nginx.conf` | Fallback de la SPA, proxy de `/api` al backend y caché larga en `assets/`. |
| `docker-compose.yml` | Servicios `mysql`, `backend` y `frontend`; volúmenes `mysqldata` y `uploads`. |
| `Jenkinsfile` | CI existente más las etapas de despliegue. |
| `application-prod.yml` | Datasource del perfil prod, leído de variables de entorno. |

Solo el frontend publica un puerto (`FRONTEND_PORT`, por defecto 8081). MySQL y backend
quedan dentro de la red del proyecto.

## Credencial en Jenkins

1. Copia `.env.example` a un archivo local y rellénalo con valores reales.
2. En Jenkins: Manage Jenkins, Credentials, agrega una credencial de tipo **Secret file**
   con ID `ats-test-env` y sube ese archivo.

Variables obligatorias: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `JWT_SECRET`
(32 caracteres o más), `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Opcionales: `ADMIN_NAME`,
`FRONTEND_PORT`. `APP_TAG` lo fija el Jenkinsfile (`test`). `DB_HOST`, `DB_PORT` y
`UPLOADS_DIR` los fija el compose; solo se usan fuera de Docker.

## Probar en local

```
cp .env.example .env.deploy.local   # edita los valores; el archivo está ignorado por git
docker compose --env-file .env.deploy.local -p ats-local config
docker compose --env-file .env.deploy.local -p ats-local up -d --build
docker compose --env-file .env.deploy.local -p ats-local ps
```

Abre `http://localhost:8081`. Para apagar sin perder datos usa `down`; nunca `down -v`,
que borra la base y los CV.

## Logs

```
docker compose --env-file .env.deploy.local -p ats-local logs -f backend
docker compose --env-file .env.deploy.local -p ats-local logs --tail 100
```

En Jenkins, usa `-p ats-test` y el archivo de la credencial. Si la verificación falla,
el build imprime los últimos logs del backend.

## Desarrollo local

Hay un solo compose. En la raíz, `docker compose up -d mysql` levanta solo MySQL y lo publica
en `DB_PORT` (3306 por defecto) gracias a `docker-compose.override.yml`, que Docker carga solo
cuando no se usa `-f`. Jenkins usa `-f docker-compose.yml`, por eso no publica ese puerto.
El volumen de datos de desarrollo sigue siendo `ats_ats_mysqldata`.
