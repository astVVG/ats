# Mini ATS

Mini ATS es un sistema de seguimiento de candidatos (Applicant Tracking System) para equipos de reclutamiento pequeños.

![Inicio de sesión](docs/img/login.png)

## Funciones

- **Vacantes:** alta, edición, búsqueda y filtro por estado; se abren y se cierran.
- **Candidatos:** alta, edición y búsqueda; cada uno puede tener un CV en PDF (máximo 5 MB).
- **Postulaciones y tablero Kanban:** cada vacante tiene un tablero con las etapas `APPLIED`, `INTERVIEW`, `OFFER`, `HIRED` y `REJECTED`. Las postulaciones se arrastran entre columnas y se califican de 1 a 5 estrellas.
- **Notas e historial:** cada postulación guarda sus notas y el historial de cambios de etapa, con autor y fecha.
- **Métricas:** embudo de contratación, tiempo en cada etapa y tiempo hasta contratar, con filtros por vacante y por fechas.
- **Usuarios y roles:** inicio de sesión con JWT, roles `ADMIN` y `RECRUITER`; el administrador lista y crea usuarios.

| Vacantes                                  | Tablero                                |
| ----------------------------------------- | -------------------------------------- |
| ![Lista de vacantes](docs/img/vacantes.png) | ![Tablero](docs/img/tablero.png)       |

| Detalle de una postulación                          | Métricas                              |
| --------------------------------------------------- | ------------------------------------- |
| ![Detalle de una postulación](docs/img/detalle-postulacion.png) | ![Métricas](docs/img/metricas.png) |

## Stack

| Capa          | Tecnología                                                         |
| ------------- | ------------------------------------------------------------------ |
| Backend       | Java 21, Spring Boot 3.5, Spring Security (JWT), Maven             |
| Frontend      | React, TypeScript, Vite, Vitest                                    |
| Base de datos | MySQL 8.4, esquema versionado con Flyway                           |
| Despliegue    | Docker Compose, Jenkins y nginx                                           |

## Requisitos

- JDK 21
- Node.js 24 o superior (con npm)
- Docker con Docker Compose, en ejecución (la base de datos y las pruebas del backend lo necesitan)
- Git

El backend incluye el wrapper de Maven (`./mvnw`); no hace falta instalar Maven. En PowerShell usa `.\mvnw`.

## Arranque en desarrollo

1. Clona el repositorio y entra en la carpeta:

   ```bash
   git clone <url-del-repositorio> ats
   cd ats
   ```

2. Copia el archivo de ejemplo y edítalo:

   ```bash
   cp infra/.env.example infra/.env
   ```

   El archivo `infra/.env` está ignorado por git; no lo subas. Cambia como mínimo estas variables (los valores de ejemplo no sirven):

   - `DB_PASSWORD` y `DB_ROOT_PASSWORD`: contraseñas de tu elección para MySQL.
   - `JWT_SECRET`: un valor aleatorio de al menos 32 caracteres, por ejemplo `openssl rand -base64 48`.
   - `ADMIN_EMAIL` y `ADMIN_PASSWORD`: credenciales del administrador inicial (contraseña de 8 caracteres o más). Con ellas entrarás a la aplicación.
   - `DB_PORT`: solo si el puerto 3306 de tu equipo ya está en uso (por ejemplo `3307`).
   - Opcional: `DEMO_RECRUITER_PASSWORD`, para crear también un reclutador de demostración (ver [Datos de demostración](#datos-de-demostración)).

3. Levanta MySQL 8.4:

   ```bash
   docker compose --project-directory infra up -d mysql
   ```

   Espera a que el contenedor esté sano (`docker compose --project-directory infra ps`). Las contraseñas de `infra/.env` solo se aplican cuando el volumen de datos se crea por primera vez.

4. En otra terminal, ejecuta el backend desde `backend/`:

   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```

   Usa el perfil `dev` por omisión y lee `infra/.env`. Flyway crea las tablas al arrancar y se crea el administrador. Está listo cuando `http://localhost:8080/actuator/health` responde `{"status":"UP"}`.

5. En otra terminal, instala y ejecuta el frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

6. Abre http://localhost:5173 e inicia sesión como `ADMIN` con `ADMIN_EMAIL` y `ADMIN_PASSWORD` de tu `infra/.env`.

Los atajos `make setup`, `make db-up`, `make run-back` y `make run-front` equivalen a los pasos anteriores (`make setup` también instala los hooks de git; ver [CONTRIBUTING.md](CONTRIBUTING.md#12-herramientas-locales)).

## Variables de entorno

Se leen del archivo `infra/.env` (perfil `dev` y Docker Compose) o del entorno del proceso, que tiene prioridad.

| Variable                  | Obligatoria | Propósito                                                                                                       |
| ------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------- |
| `DB_NAME`                 | No          | Nombre de la base de datos. Por omisión `ats`.                                                                  |
| `DB_USER`                 | No          | Usuario de la aplicación en MySQL. Por omisión `ats`.                                                           |
| `DB_PASSWORD`             | Sí          | Contraseña de ese usuario. Sin ella el backend y Compose no arrancan.                                           |
| `DB_ROOT_PASSWORD`        | Sí          | Contraseña de `root` de MySQL, solo para Compose.                                                               |
| `DB_PORT`                 | No          | Puerto de MySQL en tu equipo. Por omisión `3306`.                                                               |
| `DB_HOST`                 | No          | Host de MySQL para el backend fuera de Docker. En `dev` se usa `localhost`; es obligatoria en el perfil `prod`. |
| `JWT_SECRET`              | Sí          | Secreto para firmar los tokens, de 32 caracteres o más.                                                         |
| `ADMIN_EMAIL`             | Sí          | Correo del administrador inicial; se crea al arrancar si no existe.                                             |
| `ADMIN_PASSWORD`          | Sí          | Contraseña del administrador inicial (8 caracteres o más, máximo 72 bytes).                                     |
| `ADMIN_NAME`              | No          | Nombre del administrador. Por omisión `Administrator`.                                                          |
| `UPLOADS_DIR`             | No          | Carpeta de los CV. Por omisión `./uploads`, relativa a donde corre el backend.                                  |
| `DEMO_RECRUITER_PASSWORD` | No          | Contraseña del reclutador de demostración (solo perfil `dev`). Vacía: no se crea.                               |
| `JAVA_OPTS`               | No          | Opciones de memoria del backend en el despliegue.                                                              |
| `COMPOSE_PROJECT_NAME`    | No          | Nombre del proyecto de Compose en local. Usa `ats` para conservar un volumen de datos anterior.                 |

La zona horaria de los filtros de fechas de las métricas es `America/Mexico_City` (`app.metrics.time-zone` en `application.yml`).

## Datos de demostración

En el perfil `dev` el backend carga datos de ejemplo al arrancar, solo si no existe ninguna vacante ni ningún candidato:

- 3 vacantes ficticias (dos abiertas y una cerrada).
- 20 candidatos ficticios (`*@demo.test`), cada uno con una postulación repartida entre las etapas, con historial.
- Si `DEMO_RECRUITER_PASSWORD` tiene valor (8 caracteres o más), el usuario `recruiter@demo.test` con rol `RECRUITER` y esa contraseña; los datos de demostración quedan a su nombre. Si no, quedan a nombre del administrador.

El perfil `prod` no carga datos de demostración. Si ya hay vacantes o candidatos, no se toca nada. Para volver a cargar la demostración, vacía la base (`docker compose --project-directory infra down -v` borra el volumen y todos sus datos) y arranca otra vez.

## Una base de datos adicional

El usuario de la aplicación solo tiene permisos sobre la base creada por Compose (`DB_NAME`). Para trabajar con otra, por ejemplo una de demostración llamada `ats_demo`, créala como `root` y dale permisos al usuario de la aplicación (`ats` por omisión; usa tu `DB_USER`):

```bash
docker compose --project-directory infra exec mysql mysql -uroot -p
```

Escribe `DB_ROOT_PASSWORD` cuando lo pida y ejecuta:

```sql
CREATE DATABASE ats_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;
GRANT ALL PRIVILEGES ON ats_demo.* TO 'ats'@'%';
EXIT;
```

Después arranca el backend apuntando a ella; una variable del entorno tiene prioridad sobre `infra/.env`:

```bash
cd backend
DB_NAME=ats_demo ./mvnw spring-boot:run
```

En PowerShell: `$env:DB_NAME = "ats_demo"; .\mvnw spring-boot:run`. Flyway crea las tablas en la base nueva y el seeder carga la demostración si está vacía.

## Roles

| Rol         | Qué puede hacer                                                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ADMIN`     | Todo lo del reclutador, más listar y crear usuarios (menú Usuarios), activarlos o desactivarlos (solo desde la API), mover postulaciones fuera de `HIRED` y borrar cualquier nota.               |
| `RECRUITER` | Gestionar vacantes, candidatos y CV, postular candidatos, mover y calificar postulaciones, agregar notas y borrar las propias, y ver las métricas. No ve ni gestiona usuarios. |

El detalle por endpoint está en [docs/api.md](docs/api.md).

## Pruebas y linters

| Dónde       | Comando                                                         | Qué hace                                                     |
| ----------- | --------------------------------------------------------------- | ------------------------------------------------------------ |
| `backend/`  | `./mvnw -B verify`                                              | Compila, ejecuta las pruebas y verifica el formato. Requiere Docker (Testcontainers). |
| `backend/`  | `./mvnw spotless:check` / `./mvnw spotless:apply`               | Verifica o aplica el formato del código Java.                |
| `frontend/` | `npm run lint`                                                  | ESLint y verificación de formato con Prettier.               |
| `frontend/` | `npm run test`                                                  | Pruebas con Vitest.                                          |
| `frontend/` | `npm run build`                                                 | Verificación de tipos y compilación.                         |
| raíz        | `make test`, `make lint`, `make format`                         | Atajos que ejecutan lo anterior (ver `make help`).           |

## Documentación de la API

Con el perfil `dev` y el backend en ejecución:

- Swagger UI: http://localhost:8080/swagger-ui.html
- OpenAPI en JSON: http://localhost:8080/v3/api-docs

En el perfil `prod` ambos están desactivados. Una referencia breve está en [docs/api.md](docs/api.md).

Los tipos del frontend se generan desde ese OpenAPI con el backend en ejecución:

```bash
cd frontend
npm run api:types
```

El archivo generado (`src/shared/api/schema.d.ts`) se versiona: vuelve a ejecutar el comando y versiona el resultado cada vez que cambie la API.

## Estructura del repositorio

```text
ats/
  backend/      API REST (Spring Boot); migraciones en src/main/resources/db/migration
  frontend/     Aplicación web (React + TypeScript)
  docs/         Documentación
    adr/        Registros de decisiones de arquitectura
    img/        Capturas usadas en este README
    api.md      Referencia de la API
    deploy-test.md  Despliegue de test y prod
    stages.md   Etapas del proyecto
  infra/        Compose, Jenkinsfile y .env.example
```

## Despliegue

Jenkins prueba y despliega las ramas `test` y `prod` en una EC2 compartida, bajo `/ats-test/` y `/ats/`. El nginx y el MySQL son compartidos y no los levanta este repositorio. Los archivos están en `infra/`; los pasos, las variables y la verificación, en [docs/deploy-test.md](docs/deploy-test.md).

## Flujo de Git

Ramas, commits, pull requests y cierre de etapa están en [CONTRIBUTING.md](CONTRIBUTING.md). Las decisiones de arquitectura están en [docs/adr/](docs/adr/).

## Problemas frecuentes

- **Docker apagado.** `docker compose` falla con `Cannot connect to the Docker daemon`, y las pruebas del backend con `Could not find a valid Docker environment`. Inicia Docker y repite.
- **Puerto 8080 ocupado.** El backend no arranca (`Port 8080 was already in use`). Cierra el programa que lo usa; el proxy del frontend en desarrollo apunta a `http://localhost:8080`.
- **Puerto 3306 ocupado.** Cambia `DB_PORT` en `infra/.env` (por ejemplo `3307`) y vuelve a ejecutar `docker compose --project-directory infra up -d mysql`; el backend usa el mismo valor.
- **Falta una variable obligatoria.** Sin `DB_PASSWORD` el backend falla con `Could not resolve placeholder 'DB_PASSWORD'` y Compose con `Set DB_PASSWORD`. Sin `DB_ROOT_PASSWORD`, Compose falla con `Set DB_ROOT_PASSWORD`. Un `JWT_SECRET` ausente o de menos de 32 caracteres detiene el arranque con un mensaje que lo indica.
- **`Access denied for user` al arrancar el backend.** La contraseña de `infra/.env` no coincide con la que MySQL guardó al crear el volumen. Restaura el valor original o, si no hay datos que conservar, ejecuta `docker compose --project-directory infra down -v` y vuelve a levantar MySQL.
- **El frontend no inicia sesión o no carga datos.** Comprueba que el backend responde en http://localhost:8080/actuator/health.
