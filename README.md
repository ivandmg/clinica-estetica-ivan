# Clínica Estética Ivan · Sitio web + reservas online + panel de gestión

Plantilla profesional para clínicas estéticas: sitio web rápido y elegante, **reservas online
confirmadas al instante**, citas que se agregan solas a **Google Calendar** (del manager y del
cliente), correos automáticos y un **panel de gestión** completo. Funciona **100 % con planes
gratuitos** que permiten uso comercial.

Para adaptarla a otro negocio, ver **[PERSONALIZAR.md](./PERSONALIZAR.md)**.

---

## ✨ Qué incluye

**Para los clientes (sin crear cuenta)**
- Sitio web con portada, tratamientos destacados, equipo, testimonios, preguntas frecuentes, mapa y WhatsApp.
- Catálogo con filtros y buscador; página de cada tratamiento con beneficios, sesiones y cuidados.
- **Reserva en 6 pasos** desde el celular: tratamiento → profesional → día → horario → datos → confirmación.
- Solo muestra horarios realmente libres (horario del profesional, almuerzos, feriados, citas, 15 min entre citas, 2 h de anticipación).
- Confirmación inmediata, **"Agregar a Google Calendar"**, archivo para iPhone/Outlook y link para ver o cancelar (hasta 24 h antes).
- Correo de confirmación y **recordatorio el día anterior**.

**Para el manager (panel /admin)**
- Dashboard del día y del mes, tratamientos más pedidos.
- Calendario por día/semana/mes con un color por profesional; lista con filtros, búsqueda y exportación a Excel (CSV).
- Reprogramar, cancelar, marcar completada / no asistió, notas internas, WhatsApp con un toque, reservas manuales (clientes que llaman).
- Editar tratamientos, precios, fotos (se comprimen solas), profesionales, horarios, feriados, textos de la web, testimonios, preguntas frecuentes y reglas de reserva.
- **Google Calendar:** cada cita aparece en el calendario del manager (en su celular) y el cliente queda invitado (aparece en el suyo).
- Historial de correos con reintento.

**Calidad**
- Imposible reservar dos veces el mismo horario (lo garantiza la base de datos, incluso con reservas simultáneas).
- Seguridad: datos protegidos por RLS, panel con doble verificación, anti-spam (honeypot, límites por contacto e IP), CSP y cabeceras de seguridad.
- SEO completo (Google y vista previa al compartir en WhatsApp/Facebook), accesible y optimizado para celulares (Lighthouse ~90–100).
- 53 tests automáticos (cálculo de horarios, dobles reservas, seguridad de la base, utilidades).

**Tecnología:** Next.js 16 · TypeScript · Tailwind CSS · shadcn/ui · Supabase (Postgres, Auth, Storage) ·
Cloudflare Workers · Google Calendar API + Gmail API · GitHub Actions.

---

## 📋 Índice

1. [Cuentas necesarias (gratis)](#1-cuentas-necesarias-gratis)
2. [Paso 1 · Base de datos (Supabase)](#paso-1--base-de-datos-supabase)
3. [Paso 2 · Usuario del panel (manager)](#paso-2--usuario-del-panel-manager)
4. [Paso 3 · Cloudflare](#paso-3--cloudflare)
5. [Paso 4 · Secretos en GitHub](#paso-4--secretos-en-github)
6. [Paso 5 · Publicar](#paso-5--publicar)
7. [Paso 6 · Conectar Google (Calendar + correos)](#paso-6--conectar-google-calendar--correos)
8. [Paso 7 · Recordatorios diarios](#paso-7--recordatorios-diarios)
9. [Paso 8 · Probar todo](#paso-8--probar-todo)
10. [Desarrollo en tu computadora (opcional)](#desarrollo-en-tu-computadora-opcional)
11. [Límites de los planes gratuitos](#límites-de-los-planes-gratuitos)
12. [Solución de problemas](#solución-de-problemas)
13. [Estructura del proyecto](#estructura-del-proyecto)

> **No hace falta usar la terminal** para publicar: todo se hace desde el navegador.

---

## 1. Cuentas necesarias (gratis)

| Servicio | Para qué | Registro |
|---|---|---|
| **GitHub** | Guarda el código y publica automáticamente | <https://github.com/signup> |
| **Supabase** | Base de datos, login del panel y fotos | <https://supabase.com> (entrá con GitHub) |
| **Cloudflare** | Aloja el sitio (plan gratis, uso comercial permitido) | <https://dash.cloudflare.com/sign-up> |
| **Google Cloud** | Conecta tu Google Calendar y tu Gmail | <https://console.cloud.google.com> (tu cuenta de Gmail) |

---

## Paso 1 · Base de datos (Supabase)

1. Entrá a <https://supabase.com/dashboard> → **New project**.
   - **Name:** `clinica-estetica-ivan` · **Region:** *South America (São Paulo)*.
   - **Database Password:** tocá *Generate a password* y guardala.
2. Cuando termine de crearse, en el menú izquierdo: **SQL Editor** → **New query**.
3. Abrí [`supabase/setup-completo.sql`](./supabase/setup-completo.sql) en GitHub, tocá el botón **copiar** (arriba a la derecha del texto), pegalo en el editor y tocá **Run**. Debe decir *Success*.
4. Verificá en **Table Editor** → `treatments`: tienen que aparecer 15 tratamientos.
5. **Authentication → Sign In / Providers → Email:** desactivá **"Allow new users to sign up"** (nadie más puede registrarse).
6. **Project Settings → API Keys** (o *Data API*): dejá esta pestaña abierta, vas a copiar 3 datos en el paso 4:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon / publishable key**
   - **service_role / secret key** ⚠️ (es secreta: nunca la compartas ni la pegues en un chat)

## Paso 2 · Usuario del panel (manager)

1. Supabase → **Authentication → Users → Add user → Create new user**.
   - Email: `ivandmg150@gmail.com` · Contraseña segura (mín. 10 caracteres) · marcá **Auto Confirm User**.
2. Supabase → **SQL Editor → New query**, pegá esto y tocá **Run**:
   ```sql
   insert into public.admin_users (user_id, email)
   select id, email from auth.users where email = 'ivandmg150@gmail.com';
   ```
   Así ese usuario queda como manager. (Tener cuenta no alcanza: solo los de `admin_users` entran al panel.)

## Paso 3 · Cloudflare

1. Entrá a <https://dash.cloudflare.com> → menú **Workers & Pages**. Si te pide elegir un **subdominio** `*.workers.dev`, elegilo (ej.: `clinicaivan`).
   La dirección de tu sitio será: `https://clinica-estetica-ivan.<tu-subdominio>.workers.dev`
2. **Account ID:** en la página de **Workers & Pages** (columna derecha) o en **Account home** → ⋮ → *Copy account ID*.
3. **Token de API:** arriba a la derecha → tu perfil → **My Profile → API Tokens → Create Token** → plantilla
   **"Edit Cloudflare Workers"** → **Use template** → (Account Resources: tu cuenta · Zone Resources: *All zones*) → **Continue to summary → Create Token**. Copialo (se muestra una sola vez).

## Paso 4 · Secretos en GitHub

En tu repositorio: **Settings → Secrets and variables → Actions**.

**Pestaña "Secrets" → New repository secret** (uno por uno):

| Nombre | Valor |
|---|---|
| `CLOUDFLARE_API_TOKEN` | El token del paso 3 |
| `CLOUDFLARE_ACCOUNT_ID` | El Account ID del paso 3 |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key |
| `APP_SECRET` | Texto aleatorio de 40+ caracteres (ver abajo). **No lo cambies después**: los links "Mi reserva" dependen de él |
| `CRON_SECRET` | Otro texto aleatorio de 40+ caracteres |
| `GOOGLE_CLIENT_ID` | (Paso 6) |
| `GOOGLE_CLIENT_SECRET` | (Paso 6) |

> **Texto aleatorio:** podés generarlo en <https://www.random.org/strings/> (20 caracteres × 2 seguidos) o con un gestor de contraseñas.

**Pestaña "Variables" → New repository variable:**

| Nombre | Valor |
|---|---|
| `SITE_URL` | `https://clinica-estetica-ivan.<tu-subdominio>.workers.dev` (sin `/` al final) |
| `MANAGER_EMAIL` | `ivandmg150@gmail.com` (recibe los avisos de reservas) |
| `EMAIL_FROM_NAME` | `Clínica Estética Ivan` (opcional) |

## Paso 5 · Publicar

1. En GitHub: pestaña **Actions → "Verificar y publicar" → Run workflow**.
   (Después se publica solo cada vez que se actualiza el código.)
2. Esperá ~5 minutos. Si todo está bien, el último paso dice **✓ Sitio publicado**.
3. Volvé a **Supabase → Authentication → URL Configuration**:
   - **Site URL:** tu `SITE_URL`
   - **Redirect URLs:** agregá `https://clinica-estetica-ivan.<tu-subdominio>.workers.dev/**`

Si algo falla, el registro del paso que falló explica qué falta (por ejemplo, "Falta APP_SECRET").

## Paso 6 · Conectar Google (Calendar + correos)

Con esto: **cada cita se agrega sola a tu Google Calendar** (la ves en tu celular), **el cliente
queda invitado** (le aparece en su calendario) y los correos salen **desde tu Gmail**.

1. <https://console.cloud.google.com> → arriba **Select a project → New project** → nombre `clinica-web` → **Create**.
2. Menú ☰ → **APIs & Services → Library**: buscá y **habilitá** (Enable) **Google Calendar API** y **Gmail API**.
3. **APIs & Services → OAuth consent screen** (o *Google Auth Platform → Branding*):
   - Tipo **External** · App name: `Clínica Estética Ivan` · tu correo como soporte y contacto → guardar.
   - En **Audience** (Público): tocá **Publish app / Publicar app** para pasarla a *En producción*
     (si queda en "Testing", Google desconecta la cuenta cada 7 días).
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - **Authorized redirect URIs:** `https://clinica-estetica-ivan.<tu-subdominio>.workers.dev/api/google/callback`
   - **Create** → copiá **Client ID** y **Client secret**.
5. Cargalos en GitHub como secretos `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` y volvé a correr **Actions → Verificar y publicar**.
6. En tu sitio: **/admin → Configuración → Google y correos → Conectar con Google**.
   - Google va a avisar *"Google no verificó esta app"*: es normal porque es tu propia app → **Configuración avanzada → Ir a Clínica Estética Ivan (no seguro)**.
   - **Marcá todas las casillas** (Calendar y Gmail) → Continuar.
7. Tocá **Enviar correo de prueba** y revisá tu bandeja.

> El cliente recibe la invitación de Google y la cita aparece en su Google Calendar
> (si en su calendario tiene activado "agregar invitaciones automáticamente", que es lo habitual).
> Además, el correo de confirmación trae el botón "Agregar a Google Calendar" y un archivo para iPhone.

## Paso 7 · Recordatorios diarios

Ya está configurado: GitHub Actions corre **todos los días a las 9:00 (hora de Bolivia)** y envía un
recordatorio a cada cliente con cita al día siguiente. Para probarlo: **Actions → "Recordatorios de citas" → Run workflow**.

> GitHub desactiva las tareas programadas de repositorios **sin actividad durante 60 días** (te avisa por correo antes). Si pasa, entrá a Actions y tocá **Enable workflow**.

## Paso 8 · Probar todo

- [ ] Abrí el sitio en tu celular: inicio, tratamientos, botón de WhatsApp.
- [ ] Hacé una reserva de prueba con tu correo → llega la confirmación + aparece en tu Google Calendar.
- [ ] Abrí el link "Mi reserva" del correo y cancelala → llegan los avisos y se quita del calendario.
- [ ] Entrá a `/admin`: cambiá un precio y verificá que se actualiza en la web.
- [ ] Probá "Olvidé mi contraseña" en `/admin/login`.
- [ ] Compartí el link por WhatsApp y mirá la vista previa con la imagen.

---

## Desarrollo en tu computadora (opcional)

Requiere **Node.js 22** (<https://nodejs.org>) y **Git**.

```bash
git clone https://github.com/ivandmg/clinica-estetica-ivan.git
cd clinica-estetica-ivan
npm install
cp .env.example .env.local      # completá los valores (mismos que en GitHub)
npm run dev                     # http://localhost:3000
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Tests unitarios (horarios, seguridad, correos…) |
| `npm run test:db` | Tests contra un Postgres **local** (`TEST_DATABASE_URL`): RLS, dobles reservas, rate limit |
| `npm run lint` / `npm run typecheck` | Revisión de código |
| `npm run db:check` | Verifica la conexión con Supabase y que la seguridad (RLS) esté activa |
| `npm run manager:create -- correo "clave"` | Alternativa al Paso 2 desde la terminal |
| `npm run db:bundle` | Regenera `supabase/setup-completo.sql` si cambiás migraciones o seed |
| `npm run cf:preview` | Prueba el sitio en el motor de Cloudflare en tu computadora |

## Límites de los planes gratuitos

| Servicio | Límite gratis | Para esta clínica |
|---|---|---|
| Cloudflare Workers | 100.000 visitas/día · 10 ms de CPU por visita · 3 MB de código | Sobra. El código ocupa ~2,5 MB. Si alguna vez aparece el error 1102 (CPU), el plan Workers Paid cuesta 5 USD/mes |
| Supabase | 500 MB de base, 1 GB de fotos | Miles de reservas. Si el proyecto pasa 7 días sin uso se pausa (los recordatorios diarios lo mantienen activo); se reactiva con un clic |
| Gmail API | ~500 correos/día | Sobra |
| GitHub Actions | Ilimitado en repos públicos | — |

## Solución de problemas

| Problema | Solución |
|---|---|
| El workflow dice "Falta …" | Revisá el nombre exacto del secreto/variable en GitHub (Paso 4) |
| "Cloudflare rechazó el token" | Volvé a crear el token con la plantilla *Edit Cloudflare Workers* |
| El panel dice "Conectá tu cuenta de Google" | Paso 6. Verificá que la *Redirect URI* sea exactamente tu dominio + `/api/google/callback` |
| Google se desconecta cada semana | La app quedó en "Testing": publicala (Paso 6.3) y volvé a conectar |
| No llegan correos | Panel → **Correos**: ahí ves el error y podés reintentar |
| No aparecen horarios para reservar | Panel → **Disponibilidad**: revisá el horario semanal, los bloqueos y la *vista previa* |
| Cambié algo y la web no se actualiza | Los cambios del panel se ven al instante; si editaste directo en Supabase, puede tardar hasta 1 hora |
| "Olvidé mi contraseña" no llega | Supabase → Authentication → URL Configuration (Paso 5.3) |

## Estructura del proyecto

```
src/
  app/
    (public)/              Sitio público: inicio, tratamientos, reservar, mi-reserva, legales
    admin/                 Panel: login, dashboard, reservas, catálogo, profesionales,
                           disponibilidad, configuración, correos, cuenta
    api/                   Disponibilidad, .ics, CSV, Google OAuth, recordatorios (cron)
  components/
    ui/                    Componentes base (shadcn/ui)
    public/ booking/ admin/ brand/
  lib/
    config/site.ts         ⭐ Marca, colores y datos fijos
    availability/          ⭐ Motor de horarios (funciones puras + tests)
    bookings/              Crear, cancelar, reprogramar reservas
    notifications/         Correos + Google Calendar + recordatorios
    email/                 Interfaz de envío (Gmail API / Resend), plantillas HTML, MIME
    google/                OAuth, Calendar
    validation/            Esquemas Zod (navegador y servidor)
  proxy.ts                 Protege /admin
supabase/
  migrations/              Esquema, seguridad (RLS), Google, funciones
  seed.sql                 Datos iniciales (catálogo, equipo, textos)
  setup-completo.sql       Todo junto para pegar en Supabase (generado)
scripts/                   Manager, verificación de la base, preparación de Cloudflare
tests/                     Vitest (unitarios + base de datos)
.github/workflows/         Verificar y publicar · Recordatorios diarios
public/images/             Fotos (WebP en 3 tamaños) · public/brand/ logos
```

### Modelo de datos

| Tabla | Contenido |
|---|---|
| `settings` | Datos del negocio, redes, textos de la web y reglas de reserva |
| `categories`, `treatments`, `treatment_professionals` | Catálogo y quién hace cada tratamiento |
| `professionals` | Equipo (foto, cargo, bio, color, activo) |
| `availability_rules` / `availability_blocks` | Horario semanal (varios bloques por día) / feriados, vacaciones, almuerzos |
| `bookings` | Reservas. Una *exclusion constraint* impide citas superpuestas del mismo profesional |
| `testimonials`, `faqs` | Contenido editable |
| `email_logs` | Correos enviados/fallidos |
| `integrations` | Conexión con Google (token cifrado) |
| `rate_limits`, `admin_users` | Anti-spam · quién es manager |

### Seguridad (resumen)

- La clave secreta de Supabase solo se usa en el servidor; el navegador solo tiene la clave pública y RLS bloquea todo lo privado.
- El panel exige sesión **y** estar en `admin_users`; cada acción vuelve a verificarlo.
- Los links "Mi reserva" son tokens de 256 bits derivados con HMAC; la base solo guarda su hash.
- El permiso de Google se guarda cifrado (AES-GCM).
- Anti-spam: campo trampa (honeypot), máximo 3 reservas por día por celular/correo, límite por IP.
- Cabeceras de seguridad y Content-Security-Policy; protección contra inyección en correos y en el CSV.

### Fotos

Fotos de ejemplo de [Unsplash](https://unsplash.com) (uso libre, también comercial). Se reemplazan desde
el panel; lo ideal es usar fotos reales de la clínica.
