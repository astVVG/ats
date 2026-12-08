# ADR 0002: Flyway 11.20.3 con MySQL 8.4

## Estado

Aceptada.

## Contexto

Spring Boot 3.5.16 gestiona Flyway 11.7.2. Con esa versión, al arrancar contra MySQL 8.4 aparecía este aviso:

```text
Flyway upgrade recommended: MySQL 8.4 is newer than this version of Flyway and support has not been tested. The latest supported version of MySQL is 8.1.
```

Flyway 11.7.2 funcionaba, pero no declaraba soporte para la versión de MySQL que usa el proyecto ([ADR 0001](0001-migrar-a-mysql-8-4.md)).

## Decisión

Fijar `flyway.version` en `backend/pom.xml` a `11.20.3`, la última versión 11.x publicada en Maven Central al decidir. La propiedad la usa el BOM de Spring Boot, así que `flyway-core` y `flyway-mysql` quedan siempre en la misma versión; `./mvnw dependency:tree` muestra ambos en 11.20.3.

Evidencia:

- Con 11.7.2, el arranque contra MySQL 8.4 registra el aviso anterior.
- Con 11.20.3, el mismo arranque no registra el aviso y Flyway informa `Successfully validated 5 migrations`.
- `./mvnw -B verify` pasa completo, incluidas las pruebas con Testcontainers que aplican `V1` a `V5` sobre un `mysql:8.4` nuevo.
- Las migraciones `V1` a `V5` no se modificaron.

No se silencia ningún aviso de Flyway en la configuración de logs.

## Consecuencias

- El proyecto sobrescribe una versión gestionada por Spring Boot. Es un riesgo menor: Spring Boot prueba su integración con Flyway 11.7.2, no con 11.20.3. La integración de Spring Boot con Flyway usa la API pública y las pruebas del proyecto la ejercitan en cada ejecución.
- Una actualización de Spring Boot puede traer un Flyway gestionado más nuevo que el fijado aquí, o más viejo; en ese caso la propiedad sobrescrita habría que revisarla.

## Cuándo revisarlo

- Al actualizar Spring Boot: si la versión gestionada ya es igual o superior a 11.20.3 y no muestra el aviso con MySQL 8.4, eliminar la propiedad `flyway.version` del `pom.xml`.
- Al cambiar de versión de MySQL: comprobar que el arranque no registra el aviso de versión no probada.
- Si una nueva versión de Flyway cambia el cálculo de sumas de verificación o exige otra licencia para MySQL, volver a esta decisión antes de actualizar.
