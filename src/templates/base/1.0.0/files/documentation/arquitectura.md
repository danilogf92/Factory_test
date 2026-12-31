# Arquitectura BASE

```mermaid
flowchart LR
  U[Usuario] --> F[React y Nginx]
  F -->|/api| N[NestJS]
  N --> H[HealthModule]
  H --> M[MongoDB privado]
  H --> R[Redis privado]
```

AppModule registra HealthModule. El controlador expone salud de proceso y readiness; el servicio consulta pings en ambos almacenes y devuelve 503 si alguno falla. No hay modelos de negocio, persistencia de usuarios, autenticación, colas BullMQ ni permisos. Esas capacidades se desarrollarán en versiones posteriores.

El frontend distingue indisponibilidad de API de degradación de dependencias. Los contenedores se construyen con lockfiles y sus datos quedan en volúmenes propios del proyecto. Los tags de imágenes son de rama, no digest; la reproducción byte por byte de las imágenes no está garantizada.
