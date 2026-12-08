# ADR 0003: Conversiones estrictas del JSON de entrada

## Estado

Aceptada.

## Contexto

Jackson convierte por omisión valores que no corresponden al tipo declarado de un campo. Con los cuerpos reales de la API se confirmó:

- `{"role": 0}` en `POST /api/users` creaba un usuario `ADMIN`, porque un enum recibido como número se toma por su posición.
- `{"stage": 0}` en `PATCH /api/applications/{id}/move` se tomaba como `APPLIED`.
- Un decimal en un campo entero se truncaba: `{"jobId": 1.5}` se leía como `1`.
- Un número o un booleano en un campo de texto se convertía en texto: `{"title": 5}` creaba una vacante llamada `5`.
- Un texto en un campo numérico o booleano se convertía en el valor: `{"position": "1"}`, `{"active": "true"}`.

Solo `rating` tenía un deserializador propio que rechazaba decimales y textos.

## Decisión

El JSON de entrada se interpreta con tipos estrictos, configurado en un solo lugar:

- `application.yml`, bajo `spring.jackson`:
  - `deserialization.accept-float-as-int: false`
  - `deserialization.fail-on-numbers-for-enums: true`
  - `mapper.allow-coercion-of-scalars: false`
- `common/StrictJsonConfig`: el deserializador de texto de Jackson ignora `ALLOW_COERCION_OF_SCALARS`, así que esta clase configura la coerción del tipo texto para rechazar números, decimales y booleanos.

Se eliminó el deserializador propio de `rating`: la regla general lo cubre y sus pruebas siguen pasando.

Cada caso responde `400` con el formato ya definido para un tipo inválido en un campo identificable: `title` "Validation failed", `detail` "One or more fields are invalid" y la lista `errors[]` con el campo y el mensaje en español. No se crea ni se cambia nada.

Fuera de esta decisión quedan los parámetros de URL y de consulta, que ya se validaban por separado.

## Consecuencias

- Los enums solo se aceptan por nombre (`"ADMIN"`, `"INTERVIEW"`), los enteros deben ser enteros JSON y los textos deben ser textos JSON.
- Los cuerpos válidos no cambian. El frontend ya envía números como números, textos como textos y enums por nombre, porque sus peticiones están tipadas con el esquema generado de la API.
- El contrato OpenAPI no cambia: se comparó `/v3/api-docs` con el perfil `dev` antes y después y es idéntico.
- Un cliente que enviaba valores de tipo incorrecto, por ejemplo un id como texto, deja de funcionar y recibe un `400` que indica el campo.
- Cualquier campo nuevo hereda esta regla sin código adicional.
