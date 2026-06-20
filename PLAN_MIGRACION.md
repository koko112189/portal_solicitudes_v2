# Plan de migración — Portal Solicitudes v2

> Documento maestro del proyecto. Última actualización: junio 2026.  
> **Raíz frontend:** `C:\Users\John\source\repos\DMS\portal_solicitudes_v2`  
> **Backend compartido:** `C:\Users\John\source\repos\DMS\portal_empleados_v2\backend`  
> Origen legacy: `C:\Users\John\source\repos\nomiweb_20233\Portal_Solicitud\Solicitud`  
> Inventario: `C:\Users\John\source\repos\DMS\drfit detector\output\portal_solicitud_inventory.json`  
> Esquema referencia: `zNomiWEB_Estandar` (servidor `10.10.2.5`)

---

## 1. Objetivo

Migrar el **Portal de Solicitudes** legacy (ASP.NET WebForms VB, Session, SMTP directo) a una solución moderna para **jefes y autorizadores** que aprueban o niegan solicitudes creadas desde el Portal Empleado.

| Capa | Tecnología |
|------|------------|
| Backend | .NET 9 — módulo `Approvals` en `PortalEmpleados.Api` |
| Frontend | Angular 19 — app dedicada `portal_solicitudes_v2/frontend` |
| Arquitectura | Hexagonal + SOLID + DRY (reutilizar infra existente) |
| Auth | JWT (access + refresh) con rol `approver` |
| Datos | Reutilizar SPs existentes de NomiWEB |
| Tenancy | Mismo resolver multitenant del Portal Empleado |
| Notificaciones | `CompositeNotificationService` (Notify API + SMTP) |

### Relación con Portal Empleado

```mermaid
flowchart LR
    PE[Portal Empleado v2] -->|PutN_SolicitudEmpleado| T[(nom_solicitud_empleado)]
    PS[Portal Solicitudes v2] -->|PutN_PortalAutorizaSolicitud| T
    PS -->|Email| E[Empleado + RRHH]
    PE -->|Email + adjuntos| J[Jefe / autorizador]
```

| Portal | Actor | Acción principal |
|--------|-------|------------------|
| Portal Empleado v2 | Empleado | Crear solicitudes, adjuntar archivos |
| Portal Solicitudes v2 | Jefe / autorizador | Listar, ver detalle, aprobar o negar |

---

## 2. Alcance legacy (8 páginas funcionales)

| Página legacy | Módulo | Migrar |
|---------------|--------|--------|
| `Default.aspx` | AUTH | ✅ Login (NIT + usuario + contraseña) |
| `Register.aspx` | AUTH | ✅ Registro autorizador |
| `Recovery.aspx` | AUTH | ✅ Recuperación (mejorada: token, no clave en claro) |
| `Modulos/CambiarPass.aspx` | AUTH | ✅ Cambio de contraseña |
| `Modulos/ListarSolicitudes.aspx` | APROBACIÓN | ✅ Core del portal |
| `Inicio.aspx`, `About.aspx`, `Contact.aspx` | UTILIDADES | ❌ Placeholder — no migrar |
| `Site.Master` | LAYOUT | ❌ Reemplazado por layout Angular |

---

## 3. Decisiones acordadas

### 3.1 Ubicación del proyecto

```
C:\Users\John\source\repos\DMS\
├── portal_empleados_v2\backend\     ← API compartida + módulo /approvals
└── portal_solicitudes_v2\
    ├── PLAN_MIGRACION.md
    └── frontend\                      ← Angular app autorizadores
```

**Motivo:** El backend ya tiene tenant resolver, JWT, Dapper, notificaciones y health checks. Evita duplicar infraestructura. El frontend es app separada porque el login, menú y flujos son distintos al portal empleado.

### 3.2 Login — diferencia clave vs Portal Empleado

| Campo | Portal Empleado | Portal Solicitudes |
|-------|----------------|-------------------|
| Identificador empresa | `tenantCode` / subdominio | **NIT empresa** (resuelve BD en `bd_dms_global.nom_empresa`) |
| Usuario | Cédula del empleado | **Usuario autorizador** (`nom_jefe_autoriza.usuario`) |
| SP login | `GetUsuariosxNit_Web` | `GetUsuarioPortalAutoriza` |
| Tabla usuarios | `nom_usuarios_web` | `nom_jefe_autoriza` |

### 3.3 Resolución de tenant (login por NIT)

Flujo legacy en `Default.aspx.vb`:

1. Consulta global: `SELECT * FROM nom_empresa WHERE nit = @nit`
2. Obtiene `ipservidor`, `base_datos`, `user_session`, `pass_session`
3. Abre conexión tenant y ejecuta `GetUsuarioPortalAutoriza`

**En v2:** Nuevo endpoint `POST /api/v1/approvals/auth/login` con body `{ nit, username, password }`. El servicio resuelve tenant vía catálogo global (mismo patrón que empleado, canal NIT) y emite JWT con claims:

| Claim | Origen |
|-------|--------|
| `sub` | `id` de `nom_jefe_autoriza` |
| `role` | `approver` |
| `ident` | cédula del autorizador |
| `cid` | `id_empresa` |
| `tenant` | código tenant resuelto |
| `name` | nombre completo |

### 3.4 Tenant de desarrollo / QA

- Base maestra: **`zNomiWEB_Estandar`**
- Servidor: `10.10.2.5`
- Catálogo global: `bd_dms_global` (resolución NIT → tenant)

### 3.5 Branding

- Reutilizar skin DMS del Portal Empleado (`#67a548`, `#e7e7e7`)
- Título: **Portal de Solicitudes NomiWEB**
- Menú reducido: Solicitudes pendientes, Procesadas, Cambiar contraseña, Cerrar sesión

### 3.6 Seguridad — mejoras sobre legacy

| Riesgo legacy | Mitigación v2 |
|---------------|---------------|
| Session state en servidor | JWT stateless + refresh |
| Contraseña en texto plano en BD (`nom_jefe_autoriza`) | Mantener SP legacy por compatibilidad; planificar hash en SP futuro |
| Recovery envía usuario + contraseña por correo | Token de un solo uso + enlace reset (Fase 7) |
| SMTP credentials en `Web.config` | User-secrets / variables entorno |
| SQL inline `nom_empresa` | `ITenantResolver.ResolveByNitAsync(nit)` |

---

## 4. Stored procedures — mapa completo

| SP | Uso | Parámetros clave |
|----|-----|------------------|
| `GetUsuarioPortalAutoriza` | Login | `@usuario`, `@contrasena` |
| `PutN_PSCrearUsuario` | Registro | `@cedula`, `@usuario`, `@passwd` |
| `GetN_UsuRecovery` | Recovery | `@cedula` |
| `PutN_CambiarPassword` | Cambio clave | `@cedula`, `@passactual`, `@passcambiada` |
| `GetN_PotalListarSolicitudes` | Listado | `@id_autoriza`, `@solicitud` (`pendiente` \| procesados) |
| `GetN_PortalVerSolicitud` | Detalle | `@id_solicitud`, `@id_empresa` |
| `PutN_PortalAutorizaSolicitud` | Decisión | Ver matriz §5 |
| `GetN_nom_tipo_ausencia_solicitud` | Catálogo permisos | (sin params) |

Tablas involucradas: `nom_solicitud_empleado`, `nom_jefe_autoriza`, `nom_contrato`, `nom_persona`, `nom_empresa`.

---

## 5. Matriz de aprobación por tipo

Parámetros unificados de `PutN_PortalAutorizaSolicitud`:

```
@idsolicitud, @estado, @id_concepto, @fecha_inicial, @capital, @plazo,
@tasa, @couta, @dias, @horas, @valor, @idtipoausencia, @comentario_jefe, @id_jefe
```

| Tipo | Estado `aprobado` — campos obligatorios | Estado `negado` |
|------|----------------------------------------|-----------------|
| **vacaciones** | Solo comentario opcional | Comentario obligatorio |
| **permisos** | Horas | Comentario obligatorio |
| **licencias** | id concepto, fecha inicio, días | Comentario obligatorio |
| **prestamos** | id concepto, fecha inicio, capital, plazo, tasa, cuota | Comentario obligatorio |
| **cesantias** | Tipo cesantía; fecha (tipo 1) o valor (tipo 2) | Comentario obligatorio |
| **auxilios** | Horas, id concepto | Comentario obligatorio |

El SP retorna filas con `mensaje`, `correo`, `nombre_completo`, `identificacion` del empleado + correo RRHH (`nom_empresa.correo_notificacion`) para notificación.

---

## 6. Plan por fases — Estado

| Fase | Nombre | Estado |
|------|--------|--------|
| 0 | Decisiones y diseño | ✅ Completada |
| 1 | Fundación backend (módulo Approvals) | ✅ Completada |
| 2 | AUTH aprobador | ✅ Completada |
| 3 | Listado y detalle solicitudes | ✅ Completada |
| 4 | Decisión por tipo (aprobar/negar) | ✅ Completada |
| 5 | Notificaciones post-decisión | ✅ Completada |
| 6 | Frontend Angular | ⬜ Pendiente |
| 7 | Hardening y despliegue | ⬜ Pendiente |

---

## Fase 1 — Fundación backend

**Objetivo:** Estructura hexagonal del módulo Approvals dentro de `portal_empleados_v2/backend`.

### Entregables

- Carpeta `PortalEmpleados.Application/Approvals/` — servicios, DTOs, validadores
- Carpeta `PortalEmpleados.Infrastructure/Approvals/` — repositorios Dapper
- `IApproverContext` — claims JWT del autorizador (`sub`, `ident`, `cid`)
- `ITenantResolver.ResolveByNitAsync(string nit)` — extensión del resolver existente
- `ApprovalsController` base en `/api/v1/approvals`
- Policy de autorización `[Authorize(Roles = "approver")]`
- Tests: `ApproverAuthServiceTests`, `TenantResolverByNitTests`

### Endpoints stub

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/v1/approvals/health` | Health del módulo (Development) |

---

## Fase 2 — AUTH aprobador

**Objetivo:** Reemplazar `Default.aspx`, `Register.aspx`, `Recovery.aspx`, `CambiarPass.aspx`.

### Entregables

- `ApproverAuthService` — login, registro, recovery, change-password
- `ApproverAuthRepository` — SPs de auth
- JWT con rol `approver` (issuer/audience compartidos con portal empleado)
- Validación NIT → tenant antes de abrir conexión tenant

### Endpoints

| Método | Ruta | SP | Legacy |
|--------|------|-----|--------|
| POST | `/api/v1/approvals/auth/login` | `GetUsuarioPortalAutoriza` | `Default.aspx` |
| POST | `/api/v1/approvals/auth/register` | `PutN_PSCrearUsuario` | `Register.aspx` |
| POST | `/api/v1/approvals/auth/recover-password` | `GetN_UsuRecovery` + email | `Recovery.aspx` |
| POST | `/api/v1/approvals/auth/change-password` | `PutN_CambiarPassword` | `CambiarPass.aspx` |
| POST | `/api/v1/approvals/auth/logout` | — | `Site.Master` |

### Request/Response login

```json
// POST /api/v1/approvals/auth/login
{ "nit": "900123456", "username": "jefe01", "password": "***" }

// Response 200
{
  "accessToken": "...",
  "refreshToken": "...",
  "approver": {
    "id": 12,
    "name": "Juan Pérez",
    "email": "jefe@empresa.com",
    "position": "Gerente",
    "companyId": 1
  }
}
```

### Tests

- Login válido / NIT inválido / credenciales incorrectas
- Registro con contraseñas no coincidentes
- Cambio contraseña con clave actual incorrecta

---

## Fase 3 — Listado y detalle

**Objetivo:** Reemplazar pestañas Pendientes / Procesados y modal Ver de `ListarSolicitudes.aspx`.

### Entregables

- `ApprovalRequestService` — list + get by id
- `ApprovalRequestRepository`
- Filtro por `id_autoriza` del JWT (SP filtra `id_autorizado OR id_jefe`)

### Endpoints

| Método | Ruta | SP | Query/Params |
|--------|------|-----|--------------|
| GET | `/api/v1/approvals/requests` | `GetN_PotalListarSolicitudes` | `?status=pendiente\|procesados` |
| GET | `/api/v1/approvals/requests/{id}` | `GetN_PortalVerSolicitud` | — |
| GET | `/api/v1/approvals/catalogs/absence-types` | `GetN_nom_tipo_ausencia_solicitud` | — |

### Modelo listado

```json
{
  "items": [
    {
      "id": 1042,
      "employeeName": "María García",
      "status": "pendiente",
      "requestType": "vacaciones",
      "registeredAt": "2026-06-15T10:30:00",
      "description": "Solicitud vacaciones junio"
    }
  ]
}
```

### Tests

- Listado pendiente con solicitudes del autorizador
- Listado procesados (aprobado + negado)
- Detalle solicitud inexistente → 404
- Solicitud de otro autorizador → 403

---

## Fase 4 — Decisión (aprobar / negar)

**Objetivo:** Reemplazar `BtnConfirmarSolicitudes_Click` + `ValidarFormulario` + `ParametrosSolicitud`.

### Entregables

- `ApprovalDecisionService` con validadores por tipo (`IRequestTypeValidator`)
- Builders de parámetros SP (patrón igual a `RequestSubmissionService` del empleado)
- `ApprovalDecisionRequest` con discriminated union por `requestType`

### Endpoint

| Método | Ruta | SP |
|--------|------|-----|
| PUT | `/api/v1/approvals/requests/{id}/decision` | `PutN_PortalAutorizaSolicitud` |

### Request ejemplo — préstamo aprobado

```json
{
  "decision": "aprobado",
  "comment": "Aprobado según política interna",
  "payrollConceptId": 45,
  "startDate": "2026-07-01",
  "capital": 5000000,
  "term": 12,
  "rate": 1,
  "installment": 450000
}
```

### Request ejemplo — negado

```json
{
  "decision": "negado",
  "comment": "No cumple requisitos de antigüedad"
}
```

### Tests

- Aprobar vacaciones sin campos extra
- Aprobar permiso sin horas → 400
- Negar sin comentario → 400
- Aprobar préstamo con cuota calculada
- Cesantías tipo fecha vs tipo valor

---

## Fase 5 — Notificaciones

**Objetivo:** Reemplazar hilo SMTP `enviarx` en `ListarSolicitudes.aspx.vb`.

### Entregables

- `ApprovalNotificationService` — consume resultado del SP (correos empleado + RRHH)
- Plantillas HTML: solicitud aprobada, solicitud negada
- Reutilizar `INotificationService` / Notify API existente
- Incluir adjuntos de solicitud si existen en storage (integración Fase 11 Portal Empleado)

### Endpoint interno (no expuesto al frontend)

El envío se dispara desde `ApprovalDecisionService` tras SP exitoso (`mensaje = OK`).

Opcional expuesto:

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/v1/approvals/notifications/email` | Reenvío manual (admin) |

### Tests

- Notificación a empleado tras aprobación
- Notificación a `correo_notificacion` de empresa
- Fallback SMTP si Notify API falla

---

## Fase 6 — Frontend Angular

**Objetivo:** App dedicada en `portal_solicitudes_v2/frontend`.

### Entregables

- Scaffold Angular 19
- Auth: login NIT + usuario + contraseña, interceptor JWT, refresh, session expired
- Layout: header con datos autorizador (cédula, nombre, cargo, correo, BD)
- Pantallas:
  - `/login`
  - `/register`
  - `/recover-password`
  - `/requests` — tabs Pendientes | Procesadas
  - `/requests/:id` — modal/página detalle con formulario dinámico por tipo
  - `/change-password`
- Componente `approval-decision-form` — campos condicionales por tipo (como `MostrarCamposPorSolicitud`)
- Servicio `ApprovalsApiService`
- Estilo visual alineado Portal Empleado v2

### Rutas Angular

```
/login
/register
/recover-password
/requests                    → listado con tabs
/requests/:id/decide         → formulario aprobación
/change-password
```

### Ejecutar (objetivo)

```bash
cd portal_solicitudes_v2/frontend && npm start
cd portal_empleados_v2/backend/src/PortalEmpleados.Api && dotnet run
```

CORS: agregar origen `localhost:4201` (puerto distinto al portal empleado).

---

## Fase 7 — Hardening y despliegue

### Entregables

- Recovery con token UUID + expiración 1h (eliminar envío de contraseña en claro)
- Rate limiting en login y recovery
- CI: `portal_solicitudes_v2/frontend/.github/workflows/ci.yml`
- CI backend: extender workflow existente con tests Approvals
- `appsettings.Production.json` — CORS producción portal solicitudes
- Documentación OpenAPI tag `Approvals` en Scalar
- Checklist despliegue IIS/CDN

### Variables entorno adicionales

| Variable | Descripción |
|----------|-------------|
| `Cors__AllowedOrigins__1` | Origen frontend portal solicitudes |
| `Approvals__RecoveryTokenMinutes` | Expiración token recovery (default 60) |

---

## 7. Endpoints consolidados (objetivo final)

| Método | Ruta | Fase |
|--------|------|------|
| POST | `/api/v1/approvals/auth/login` | 2 |
| POST | `/api/v1/approvals/auth/register` | 2 |
| POST | `/api/v1/approvals/auth/recover-password` | 2 |
| POST | `/api/v1/approvals/auth/change-password` | 2 |
| POST | `/api/v1/approvals/auth/logout` | 2 |
| GET | `/api/v1/approvals/requests` | 3 |
| GET | `/api/v1/approvals/requests/{id}` | 3 |
| GET | `/api/v1/approvals/catalogs/absence-types` | 3 |
| PUT | `/api/v1/approvals/requests/{id}/decision` | 4 |
| POST | `/api/v1/approvals/notifications/email` | 5 |

---

## 8. Próximo paso

**Iniciar Fase 1:** crear estructura del módulo Approvals en `portal_empleados_v2/backend` y extender `ITenantResolver` con resolución por NIT.

Orden sugerido de implementación:

1. Fase 1 + 2 (backend auth) — desbloquea pruebas con Postman/Scalar
2. Fase 3 + 4 (listado + decisión) — core funcional
3. Fase 5 (notificaciones)
4. Fase 6 (frontend)
5. Fase 7 (hardening)

---

## Anexo — Referencias

- Inventario drift detector: `drfit detector/output/portal_solicitud_inventory.json`
- Scanner: `drfit detector/scan_portal_solicitud.py`
- Plan Portal Empleado: `portal_empleados_v2/PLAN_MIGRACION.md`
- Legacy: `C:\Users\John\source\repos\nomiweb_20233\Portal_Solicitud\Solicitud`
- SP aprobación: `nominawebdatabase/.../PutN_PortalAutorizaSolicitud.sql`
- Tabla autorizadores: `nom_jefe_autoriza`
