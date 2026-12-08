# Despliegue de test y prod

ATS se despliega en una EC2 compartida con otros proyectos, bajo `https://vaoint.duckdns.org`:

| Rama | Ruta | Job de Jenkins | Base de datos | Credencial |
| --- | --- | --- | --- | --- |
| `test` | `/ats-test/` | `ats-test` | `ats_test` | `ats-test-env` |
| `prod` | `/ats/` | `ats-prod` | `ats_prod` | `ats-prod-env` |

## Infraestructura compartida

- El nginx compartido (contenedor `proxy`) atiende HTTPS, quita el prefijo de la ruta y reenvía a
  `ats-frontend-<test|prod>` por la red `proxy-net`.
- MySQL 8.4 compartido (contenedor `mysql`, red `db-net`), con una base y un usuario por ambiente y
  colación `utf8mb4_0900_as_ci`.
- Ningún contenedor del proyecto publica puertos. El backend solo se alcanza desde la red del
  proyecto, a través del nginx del frontend.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `infra/Jenkinsfile` | Pruebas y despliegue de `test` y `prod`. |
| `infra/docker-compose.yml` | Servicios `backend` y `frontend`; volumen `uploads`. |
| `infra/docker-compose.override.yml` | MySQL local, solo para desarrollo. |
| `infra/.env.example` | Plantilla de variables. |
| `frontend/nginx.conf` | Fallback de la SPA y proxy de `/api` y `/actuator/health`. |

## Jenkins

El nodo necesita el JDK 21 completo (con `javac`; el paquete `jre` no basta), Node 24 y Docker.
En Ubuntu: `sudo apt install openjdk-21-jdk-headless`. En los dos jobs el *Script Path* es `infra/Jenkinsfile`.

Agrega dos credenciales de tipo **Secret file**, `ats-test-env` y `ats-prod-env`, cada una con el
archivo de variables de su ambiente. Esos archivos no se versionan.

Variables obligatorias: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` (32 caracteres o más),
`ADMIN_EMAIL` y `ADMIN_PASSWORD`. Opcionales: `ADMIN_NAME` y `JAVA_OPTS`. `APP_ENV` y `VITE_BASE`
los fija el Jenkinsfile.

Los jobs se disparan con el webhook de GitHub (*GitHub hook trigger for GITScm polling*). Un job
nuevo necesita un primer build manual para quedar enlazado con el repositorio.

## Base de datos

Antes del primer despliegue, un administrador de MySQL crea la base y el usuario de cada ambiente.
La contraseña es la misma que `DB_PASSWORD` en la credencial:

```sql
CREATE DATABASE IF NOT EXISTS ats_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;
CREATE USER IF NOT EXISTS 'ats_test'@'%' IDENTIFIED BY '<DB_PASSWORD>';
GRANT ALL PRIVILEGES ON ats_test.* TO 'ats_test'@'%';
```

Repite con `ats_prod`.

## Verificación

El pipeline espera hasta 3 minutos a que el backend esté sano y el frontend responda 200 por
`proxy-net`. Después del despliegue, comprueba desde fuera (usa `/ats/` para prod):

- `https://vaoint.duckdns.org/ats-test/actuator/health` responde `{"status":"UP"}`.
- `https://vaoint.duckdns.org/ats-test/` permite iniciar sesión y recargar una ruta interna.

## Logs

En la EC2:

```
docker ps -a --filter "name=ats-"
docker logs --tail 100 ats-backend-test
```

## Problemas frecuentes

| Mensaje o síntoma | Causa y solución |
| --- | --- |
| `release version 21 not supported` | El nodo solo tiene el JRE. Instala el JDK 21. |
| `required variable DB_PASSWORD is missing a value` | La credencial no tiene el archivo correcto. Reemplázalo. |
| `Access denied for user` en el log del backend | El usuario no existe en MySQL o su contraseña no coincide con la credencial. |
| El inicio de sesión del administrador falla | El administrador se crea solo si no existe; cambiar `ADMIN_PASSWORD` después no actualiza su contraseña. |

## Desarrollo local

Copia `infra/.env.example` a `infra/.env`. Desde la raíz:

```
docker compose --project-directory infra up -d mysql
```

Compose carga el override solo y publica MySQL en `DB_PORT` (3306 por defecto). Jenkins usa
`-f infra/docker-compose.yml`, que no carga el override.

El nombre del proyecto de Compose pasa a ser `infra`. Para conservar los datos del volumen anterior
(`ats_ats_mysqldata`), define `COMPOSE_PROJECT_NAME=ats` en `infra/.env`.
