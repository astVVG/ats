# Referencia de la API

Referencia breve de la API REST de Mini ATS. La fuente completa es el OpenAPI que genera el backend; con el perfil `dev` está en `http://localhost:8080/v3/api-docs` y la interfaz Swagger en `http://localhost:8080/swagger-ui.html`. En el perfil `prod` ambas están desactivadas.

Todas las rutas cuelgan de `/api`. Los cuerpos son JSON (`application/json`), salvo la carga del CV (`multipart/form-data`) y su descarga.

## Autenticación

`POST /api/auth/login` recibe `email` y `password` y responde `accessToken`, `tokenType` (`Bearer`) y `expiresIn`. El token dura 2 horas. Se envía en cada petición:

```text
Authorization: Bearer <accessToken>
```

Rutas públicas: `POST /api/auth/login`, `GET /actuator/health` y, en `dev`, la documentación OpenAPI. Todo lo demás exige un token válido; sin él responde `401`.

## Roles

| Rol         | Alcance                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `ADMIN`     | Todo, incluida la gestión de usuarios (`/api/users`).                                            |
| `RECRUITER` | Vacantes, candidatos, postulaciones, notas y métricas. No accede a `/api/users`.                 |

Reglas por encima de "cualquier usuario autenticado":

- `/api/users` y `/api/users/{id}`: solo `ADMIN`; un `RECRUITER` recibe `403` antes de que se lea el cuerpo.
- `PATCH /api/applications/{id}/move`: mover una postulación fuera de `HIRED` exige `ADMIN`; un `RECRUITER` recibe `403`.
- `DELETE /api/notes/{id}`: solo el autor de la nota o un `ADMIN`; otro usuario recibe `403`.

## Endpoints

Los números son los códigos de error posibles además de `401`.

### Autenticación

| Método | Ruta              | Rol          | Descripción                                       | Errores |
| ------ | ----------------- | ------------ | ------------------------------------------------- | ------- |
| POST   | `/api/auth/login` | Público      | Inicia sesión y devuelve el token.                | 400, 401 |
| GET    | `/api/me`         | Autenticado  | Usuario autenticado.                              |         |

### Usuarios

| Método | Ruta              | Rol     | Descripción                                   | Errores            |
| ------ | ----------------- | ------- | --------------------------------------------- | ------------------ |
| GET    | `/api/users`      | `ADMIN` | Lista usuarios, paginada.                     | 400, 403           |
| POST   | `/api/users`      | `ADMIN` | Crea un usuario (`name`, `email`, `password`, `role`). | 400, 403, 409 |
| PATCH  | `/api/users/{id}` | `ADMIN` | Activa o desactiva un usuario (`active`).     | 400, 403, 404, 409 |

`409` en `PATCH`: no se puede desactivar la propia cuenta. `409` en `POST`: el correo ya está registrado.

### Vacantes

| Método | Ruta                      | Rol         | Descripción                                          | Errores       |
| ------ | ------------------------- | ----------- | ---------------------------------------------------- | ------------- |
| GET    | `/api/jobs`               | Autenticado | Lista vacantes. Filtros `status` (`OPEN`, `CLOSED`) y `q` (título o departamento). | 400 |
| POST   | `/api/jobs`               | Autenticado | Crea una vacante; nace `OPEN`.                       | 400           |
| GET    | `/api/jobs/{id}`          | Autenticado | Detalle de una vacante.                              | 404           |
| PUT    | `/api/jobs/{id}`          | Autenticado | Actualiza título, departamento, ubicación y descripción. | 400, 404  |
| PATCH  | `/api/jobs/{id}/status`   | Autenticado | Abre o cierra una vacante (idempotente).             | 400, 404      |
| GET    | `/api/jobs/{id}/board`    | Autenticado | Tablero de la vacante: postulaciones por etapa.      | 404           |

### Candidatos

| Método | Ruta                            | Rol         | Descripción                                        | Errores       |
| ------ | ------------------------------- | ----------- | -------------------------------------------------- | ------------- |
| GET    | `/api/candidates`               | Autenticado | Lista candidatos. Filtro `q`.                      | 400           |
| POST   | `/api/candidates`               | Autenticado | Crea un candidato.                                 | 400, 409      |
| GET    | `/api/candidates/{id}`          | Autenticado | Detalle de un candidato.                           | 404           |
| PUT    | `/api/candidates/{id}`          | Autenticado | Actualiza un candidato.                            | 400, 404, 409 |
| DELETE | `/api/candidates/{id}`          | Autenticado | Elimina un candidato y su CV.                      | 404, 409      |
| POST   | `/api/candidates/{id}/resume`   | Autenticado | Sube o reemplaza el CV (PDF, máximo 5 MB).         | 400, 404      |
| GET    | `/api/candidates/{id}/resume`   | Autenticado | Descarga el CV.                                    | 404           |

`409` en `PUT` y `POST`: el correo ya lo usa otro candidato. `409` en `DELETE`: el candidato tiene postulaciones.

### Postulaciones

| Método | Ruta                                  | Rol                          | Descripción                                          | Errores            |
| ------ | ------------------------------------- | ---------------------------- | ---------------------------------------------------- | ------------------ |
| POST   | `/api/applications`                   | Autenticado                  | Postula un candidato a una vacante (`jobId`, `candidateId`). | 400, 404, 409 |
| PATCH  | `/api/applications/{id}/move`         | Autenticado; `ADMIN` si sale de `HIRED` | Mueve la postulación (`stage`, `position`). | 400, 403, 404, 409 |
| PATCH  | `/api/applications/{id}/rating`       | Autenticado                  | Califica de 1 a 5; `{}` o `null` quita la calificación. | 400, 404        |
| GET    | `/api/applications/{id}/history`      | Autenticado                  | Historial de etapas, paginado.                       | 400, 404           |

`409` en `POST`: la vacante está cerrada o el candidato ya se postuló a ella. `409` en `move`: la vacante está cerrada. `position` es un índice desde 0: dentro de la misma etapa va de 0 a n-1; hacia otra etapa, de 0 a n, donde n es el final de la columna.

Etapas (`stage`): `APPLIED`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`.

### Notas

| Método | Ruta                                  | Rol                     | Descripción                          | Errores        |
| ------ | ------------------------------------- | ----------------------- | ------------------------------------ | -------------- |
| GET    | `/api/applications/{id}/notes`        | Autenticado             | Lista las notas, paginada.           | 400, 404       |
| POST   | `/api/applications/{id}/notes`        | Autenticado             | Agrega una nota (`content`).         | 400, 404       |
| DELETE | `/api/notes/{id}`                     | Autor de la nota o `ADMIN` | Elimina una nota.                 | 403, 404       |

### Métricas

Todas aceptan `jobId`, `from` y `to` (fechas `AAAA-MM-DD`, ambas incluidas) y responden `400` si `jobId` o una fecha son inválidos o `from` es posterior a `to`, y `404` si la vacante no existe.

| Método | Ruta                          | Rol         | Descripción                      |
| ------ | ----------------------------- | ----------- | -------------------------------- |
| GET    | `/api/metrics/funnel`         | Autenticado | Embudo de contratación.          |
| GET    | `/api/metrics/time-in-stage`  | Autenticado | Tiempo promedio en cada etapa.   |
| GET    | `/api/metrics/time-to-hire`   | Autenticado | Tiempo promedio hasta contratar. |

## Formato de errores

Todos los errores usan `ProblemDetail` (`application/problem+json`) con `status`, `title` y `detail`.

Un error de validación (`400`) agrega `errors[]` con un elemento por campo, con el mensaje en español:

```json
{
  "status": 400,
  "title": "Validation failed",
  "detail": "One or more fields are invalid",
  "errors": [
    { "field": "role", "message": "debe ser uno de: ADMIN, RECRUITER" }
  ]
}
```

Casos:

- Campo identificable con valor inválido, obligatorio o de tipo incorrecto: `400` con `errors[]`.
- Parámetro de ruta o de consulta inválido (por ejemplo `/api/jobs/abc`): `400` con `errors[]` que nombra el parámetro.
- JSON cortado, mal formado o cuerpo vacío: `400` con `title` "Bad Request" y `detail` "Request body is empty or is not valid JSON", sin `errors`.
- `401` sin token o token inválido, `403` sin permiso, `404` recurso inexistente, `409` conflicto de negocio.
- Error inesperado: `500` con `detail` "Unexpected error", sin datos internos.

## Conversión estricta del JSON

El cuerpo se interpreta con tipos estrictos ([ADR 0003](adr/0003-conversiones-estrictas-de-json.md)). Estos valores se rechazan con `400` y `errors[]` del campo, y no crean ni cambian nada:

| Valor enviado                                  | Ejemplo                              |
| ---------------------------------------------- | ------------------------------------ |
| Enum como número                               | `{"role": 0}`, `{"stage": 0}`        |
| Decimal en un campo entero                     | `{"jobId": 1.5}`, `{"position": 1.0}` |
| Texto en un campo numérico                     | `{"candidateId": "1"}`               |
| Número o booleano en un campo de texto         | `{"title": 5}`, `{"phone": 5551234}` |
| Texto o número en un campo booleano            | `{"active": "true"}`, `{"active": 1}` |

Siguen siendo válidos los enums por nombre (`"ADMIN"`, `"INTERVIEW"`), los enteros JSON y los textos JSON. Los parámetros de ruta y de consulta no cambian.

## Paginación y ordenamiento

Las listas (`/api/users`, `/api/jobs`, `/api/candidates`, notas e historial) responden:

```json
{ "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }
```

- `page`: desde 0. `size`: 20 por omisión, máximo 100.
- `sort`: `propiedad,asc` o `propiedad,desc`. Una propiedad no admitida responde `400` con `errors` en el campo `sort`. Los empates se resuelven por `id`.
- Una página inalcanzable responde `400` con `errors` en el campo `page`.

| Lista                              | Propiedades de `sort`                                 | Orden por omisión |
| ---------------------------------- | ----------------------------------------------------- | ----------------- |
| `/api/users`                       | `id`, `name`, `email`, `role`, `active`, `createdAt`  | `createdAt` desc  |
| `/api/jobs`                        | `createdAt`, `updatedAt`, `title`                     | `createdAt` desc  |
| `/api/candidates`                  | `createdAt`, `fullName`, `email`                      | `createdAt` desc  |
| `/api/applications/{id}/notes`     | `createdAt`                                           | `createdAt` desc  |
| `/api/applications/{id}/history`   | `movedAt`                                             | `movedAt` desc    |
