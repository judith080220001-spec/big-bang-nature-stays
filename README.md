# Big Bang Nature Stays — Plataforma Integral de Gestión de Talleres de Arte y Retiros en Domos

Aplicación web full-stack desarrollada para la gestión operativa, académica y administrativa de talleres de arte y retiros residenciales en domos geodésicos. El sistema coordina en tiempo real el inventario de plazas con y sin alojamiento, pre-inscripciones con vencimiento automático, listas de espera inteligentes, contabilidad inmutable con recibos correlativos, control de asistencia por sesión, entrega de obra y emisión/verificación pública de constancias.

- Aplicación en producción: https://big-bang-nature-stays.lovable.app
- Repositorio oficial: https://github.com/judith08022001-spec/big-bang-nature-stays
- Stack tecnológico: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui y Supabase (PostgreSQL, Supabase Auth, Row Level Security y funciones RPC transaccionales).

---

## 1. Guía de instalación y arranque en local

### Requisitos previos
- Node.js (versión 18 o superior) y npm (o Bun).
- Acceso a un proyecto de Supabase con el esquema de base de datos, políticas RLS y funciones RPC desplegadas.

### Pasos para ejecutar el entorno local

1. Clonar el repositorio e instalar las dependencias del proyecto:
   git clone https://github.com/judith08022001-spec/big-bang-nature-stays.git
   cd big-bang-nature-stays
   npm install

2. Configurar las variables de entorno:
   Copiar el archivo de plantilla `.env.example` hacia `.env` en la raíz del proyecto:
   cp .env.example .env

   Editar `.env` y completar con las credenciales públicas de tu instancia de Supabase:
   - VITE_SUPABASE_URL="https://tu-proyecto.supabase.co"
   - VITE_SUPABASE_PUBLISHABLE_KEY="tu-clave-anon-publica"

   Nota crítica de seguridad: La clave privada `service_role` de Supabase jamás se utiliza en el código cliente, no se almacena en variables `VITE_*` y está excluida del repositorio.

3. Iniciar el servidor de desarrollo:
   npm run dev

   La aplicación quedará disponible habitualmente en `http://localhost:8080` (o el puerto indicado por Vite en consola).

---

## 2. Arquitectura del proyecto y organización de carpetas

El código fuente sigue una arquitectura modular separando vistas públicas, paneles privados por rol, hooks de estado y la capa de integración tipada con Supabase:

- public/: Recursos estáticos públicos (favicon, manifiestos e iconos).
- src/pages/: Vistas principales de la aplicación:
  - Agenda pública de talleres y retiros (consulta de fechas, precios, modalidad con/sin domo y cupos disponibles en vivo).
  - Verificador público de constancias (búsqueda por código de 8 caracteres sin exposición de datos personales sensibles).
  - Portal del Participante (gestión de pre-inscripciones, estado de cuenta, historial de pagos, descarga de recibos, seguimiento de asistencia y descarga de constancia).
  - Panel del Tallerista (listado de alumnos inscritos por edición, toma de asistencia por sesión, registro de entrega de obra final y consulta de honorarios).
  - Panel de Coordinación (administración de ediciones y sesiones, registro de cobros de señas/saldos, gestión de cancelaciones, administración de lista de espera y ejecución de vencimientos).
  - Panel de Administración (configuración de reglas de negocio globales, emisión y revocación de constancias, liquidaciones mensuales a talleristas y auditoría completa de eventos y comandos).
- src/components/: Componentes reutilizables de interfaz, modales transaccionales, tablas de datos, insignias de estado y componentes base de shadcn/ui.
- src/hooks/: Hooks personalizados para autenticación, resolución de rol activo, consultas reactivas y notificaciones de estado.
- src/integrations/supabase/: Configuración del cliente Supabase (`client.ts`) y definiciones de tipos autogeneradas desde PostgreSQL (`types.ts`).
- src/lib/: Funciones auxiliares de formateo de fechas, monedas, validaciones y utilidades generales.
- .env.example: Archivo de ejemplo con las variables de entorno requeridas, libre de claves reales.
- README.md: Documentación técnica, funcional y operativa del proyecto.

---

## 3. Reglas de negocio y lógica transaccional implementada

Todas las operaciones críticas del dominio se ejecutan de forma atómica en PostgreSQL mediante funciones RPC (`rpc_*`) con control de concurrencia optimista (número de revisión), registro de idempotencia (`comandos_log`) y trazabilidad histórica (`eventos_dominio`):

### Gestión de cupos y domos geodésicos
- Cada edición define su capacidad máxima de domos bloqueados y cupos externos sin alojamiento.
- En ediciones residenciales, cada domo geodésico asignado habilita exactamente 2 plazas con alojamiento, gestionadas de forma independiente respecto al cupo sin alojamiento.
- El sistema impide sobreventas concurrentes bloqueando los registros en base de datos durante la confirmación de plazas.

### Pre-inscripciones y lista de espera automática
- Las pre-inscripciones sin seña registrada disponen de un plazo máximo de 72 horas antes de caducar automáticamente.
- Cuando se libera una plaza por vencimiento o cancelación, el sistema habilita oferta al siguiente candidato en lista de espera con una ventana de 24 horas para confirmar (`rpc_procesar_vencimientos`).

### Contabilidad inmutable y recibos correlativos
- Los pagos registrados (señas, saldos parciales o totales) son estrictamente inmutables y nunca se eliminan ni sobrescriben.
- Cada cobro válido genera un recibo correlativo único con fecha, concepto, medio de pago y saldo restante actualizado.
- Ante errores o devoluciones, se registra un movimiento de reversa o ajuste con motivo obligatorio dejando rastro completo en auditoría.

### Política de cancelaciones y devoluciones
El motor de cancelación calcula automáticamente el importe a reintegrar o acreditar según la antelación respecto al inicio del taller:
- Más de 15 días de antelación: Devolución del importe abonado descontando un 10 % en concepto de gastos de gestión.
- Entre 7 y 15 días de antelación: Opción de devolución del 50 % o emisión de crédito del 100 % válido durante 12 meses para futuras ediciones.
- Menos de 7 días de antelación: Sin devolución monetaria, habilitando la posibilidad de cesión de cupo a otro participante.

### Asistencia, obra final y emisión/revocación de constancias
- El tallerista registra la asistencia por sesión (`Presente`, `Tarde`, `Ausente`) y valida la entrega de la obra final del participante.
- Para que una inscripción sea elegible para constancia debe cumplir tres condiciones simultáneas: asistencia acumulada >= 75 %, saldo pendiente igual a $0 y obra final marcada como entregada.
- Las constancias emitidas reciben un número correlativo anual y un código alfanumérico único de 8 caracteres verificable públicamente. En caso de revocación por parte de Administración, el verificador público refleja el estado revocado junto con su motivo oficial.

---

## 4. Modelo de seguridad y control de acceso (RLS)

- Row Level Security (RLS): Habilitado y forzado en todas las tablas del esquema público de PostgreSQL.
- Unicidad de rol por usuario: Cada cuenta autenticada posee un único rol asignado en base de datos (`admin`, `coord`, `tallerista`, `participante`). El formulario de registro público crea exclusivamente perfiles con rol `participante`.
- Aislamiento de datos:
  - Los participantes solo pueden leer y operar sobre sus propias inscripciones, pagos, recibos y constancias.
  - Los talleristas acceden únicamente a las ediciones, sesiones y participantes asignados a su perfil.
  - Coordinación y Administración operan bajo permisos granulares verificados tanto en interfaz como dentro de cada función RPC en PostgreSQL.
- Privacidad en consultas públicas: El verificador de constancias consulta una vista/función pública restringida que devuelve únicamente estado, edición, fecha y código, sin exponer correos electrónicos, teléfonos ni datos privados.

---

## 5. Funcionalidades simuladas y credenciales de prueba

### Alcance de simulación
- Autenticación sin confirmación de email: Las cuentas de demostración están preconfiguradas en Supabase Auth con verificación automática para agilizar las pruebas de evaluación.
- Notificaciones y pasarela de pago: El envío de correos electrónicos de confirmación, avisos por WhatsApp y cobros con tarjeta/transferencia externa operan de forma simulada dentro de la aplicación, registrando de manera real y persistente cada movimiento, recibo y evento en PostgreSQL.

### Cuentas de prueba por rol
Contraseña común para todas las cuentas: BigBang2026!

- Administración: admin@bigbang.test (Acceso total, reglas de negocio, emisión/revocación de constancias, liquidaciones y auditoría).
- Coordinación: coord@bigbang.test (Gestión de ediciones, cobros, recibos, cancelaciones, lista de espera y vencimientos).
- Tallerista (Clara Vega): tallerista@bigbang.test (Control de asistencia por sesión, entrega de obra y honorarios).
- Participante (Sofía Méndez): participante@bigbang.test (Portal de alumno, pre-inscripción, pagos, recibos y constancia).

### Códigos de prueba para el verificador público de constancias
- BB26CER1 -> Constancia emitida y válida.
- BB26CER7 -> Constancia revocada con motivo registrado.

---

## 6. Cómo reiniciar los datos de ejemplo

Si durante las pruebas se modifican cupos, pagos, estados de inscripción o constancias y se desea volver al estado inicial limpio:

1. Reiniciar el estado en base de datos (Supabase):
   - Abrir el proyecto en Supabase y dirigirse a la sección SQL Editor.
   - Ejecutar nuevamente el script SQL de semilla (`seed`) del proyecto para restablecer tablas, secuencias de recibos, usuarios de prueba, ediciones, inscripciones y constancias iniciales (`BB26CER1` y `BB26CER7`).

2. Reiniciar el estado local del navegador:
   - Cerrar sesión desde el botón Salir de la aplicación o abrir las herramientas de desarrollador del navegador (`F12` -> Consola) y ejecutar:
     localStorage.clear();
     sessionStorage.clear();
     location.reload();
