# Cómo personalizar la plantilla para otro negocio

Esta guía sirve para reutilizar el proyecto con otra clínica, spa, consultorio, peluquería o
cualquier negocio con turnos. Casi todo el **contenido** se cambia desde el panel; acá está lo que
se cambia en el **código** (una sola vez por cliente).

Tiempo estimado: **1–2 horas** para un negocio nuevo.

---

## 1. Copiar el proyecto

1. En GitHub: **Use this template** (o *Fork*) → nombre del nuevo repositorio, ej. `spa-maria`.
2. Seguí el [README](./README.md) con cuentas nuevas de Supabase, Cloudflare y Google para ese cliente.

## 2. Datos de la marca — `src/lib/config/site.ts` ⭐

| Campo | Ejemplo |
|---|---|
| `name`, `shortName` | `Spa María`, `Spa María` |
| `logoTop`, `logoBottom` | Las dos líneas del logo horizontal: `"Spa"`, `"María"` |
| `tagline`, `description` | Frase y descripción para Google |
| `city`, `country`, `countryCode` | Ciudad y país |
| `timeZone` | `America/La_Paz`, `America/Lima`, `America/Argentina/Buenos_Aires`… |
| `currency` | `{ code: "PEN", symbol: "S/" }` |
| `phoneCountryCode` | `591` (Bolivia), `51` (Perú)… |
| `managerEmail` | Correo que recibe los avisos |
| `colors` | Los mismos colores de la paleta (se usan en correos e imagen para compartir) |

> **Otro país:** la validación de celular está en `src/lib/validation/booking.ts`
> (`normalizeBolivianMobile`: 8 dígitos que empiezan con 6 o 7). Adaptala al formato local.
> Los textos usan el voseo boliviano/rioplatense ("reservá", "elegí"); para tuteo, buscá y reemplazá en `src/`.

## 3. Colores — `src/app/globals.css`

Cambiá la escala `--color-brand-50` … `--color-brand-950` (claro → oscuro). Todo el sitio, el panel
y los botones se adaptan solos. Herramientas útiles para generar la escala desde un color:
<https://uicolors.app> o <https://www.tints.dev>. Revisá el resultado en **`/marca`**.

## 4. Logo

| Archivo | Qué es |
|---|---|
| `src/components/brand/logo.tsx` | Logo usado en el sitio y el panel (los `path` del ícono) |
| `public/brand/logo-*.svg` | Versiones horizontal, ícono y blanca (para descargar/usar en redes) |
| `src/app/icon.svg` | Favicon |
| `src/app/apple-icon.png`, `src/app/favicon.ico` | Íconos para iPhone y navegadores antiguos |
| `public/brand/logo-email.png` | Logo de los correos (PNG, ~400 × 120 px; Gmail no muestra SVG) |
| `public/og.jpg` | Imagen al compartir en WhatsApp/Facebook (1200 × 630 px) |

Si el cliente ya tiene logo: exportalo en SVG y reemplazá los `path` del componente `LogoIcon`,
o usá directamente una imagen con `next/image`.

## 5. Fotos

- **Desde el panel** (recomendado): Catálogo y Profesionales → *Reemplazar foto*. Se comprimen solas.
- Las fotos iniciales están en `public/images/` en 3 tamaños (`foto.webp`, `foto-960.webp`, `foto-480.webp`).
  Si agregás fotos ahí, generá también los tamaños chicos (el sitio los usa en celulares).

## 6. Servicios, equipo y textos iniciales — `supabase/seed.sql`

Antes de crear la base del cliente, editá el seed:
- **Configuración** (`settings`): nombre, contacto, redes, dirección, link y mapa, horarios mostrados,
  textos de la portada, "sobre nosotros", "por qué elegirnos", pasos, política de cancelación,
  privacidad y términos.
- **Profesionales** y su **horario semanal**.
- **Categorías** y **tratamientos** (nombre, duración, precio, descripción, beneficios, sesiones, cuidados).
- **Quién realiza cada tratamiento** (`treatment_professionals`).
- **Testimonios** y **preguntas frecuentes**.

Después corré `npm run db:bundle` para regenerar `supabase/setup-completo.sql`.

> Todo esto también se puede cambiar después desde el panel. El seed solo evita cargarlo a mano.

## 7. Reglas de reserva

Panel → **Configuración → Reglas de reserva**: anticipación mínima/máxima, intervalo entre citas,
horarios cada X minutos, horas límite para cancelar y máximo de reservas por día.

## 8. Nombre del sitio en Cloudflare

En `wrangler.jsonc` cambiá `"name"` **y** `"service"` (deben ser iguales), ej. `spa-maria`.
La dirección será `https://spa-maria.<subdominio>.workers.dev`.

## 9. Dominio propio (opcional, ~10–15 USD/año)

1. Comprá el dominio (en Cloudflare Registrar es a precio de costo).
2. Cloudflare → tu Worker → **Settings → Domains & Routes → Add → Custom domain**.
3. Actualizá `SITE_URL` en GitHub, las URLs de Supabase (Auth) y la *Redirect URI* de Google.
4. Con dominio propio podés pasar los correos a **Resend** (mejor entrega):
   variable `EMAIL_PROVIDER=resend`, secretos `RESEND_API_KEY` y `EMAIL_FROM_ADDRESS`
   (ej. `reservas@tudominio.com`). La interfaz está en `src/lib/email/provider.ts`.

## 10. Checklist de entrega al cliente

- [ ] Datos en `site.ts`, colores y logo revisados en `/marca`.
- [ ] Seed adaptado, base creada, manager creado con el correo del cliente.
- [ ] Publicado; Google conectado con la cuenta del cliente; correo de prueba recibido.
- [ ] Reserva de prueba de punta a punta (correo + Google Calendar + cancelación).
- [ ] Fotos reales cargadas desde el panel.
- [ ] Textos legales revisados por el cliente.
- [ ] Explicarle al cliente el panel (10 minutos): reservas, disponibilidad, catálogo y configuración.

---

### Mapa rápido: ¿dónde se cambia…?

| Quiero cambiar… | Dónde |
|---|---|
| Precios, tratamientos, fotos | Panel → Catálogo |
| Horarios de atención, feriados | Panel → Disponibilidad |
| Textos de la web, testimonios, FAQ, redes, dirección | Panel → Configuración |
| Nombre, moneda, zona horaria, país | `src/lib/config/site.ts` |
| Colores | `src/app/globals.css` |
| Logo | `src/components/brand/logo.tsx` y `public/brand/` |
| Diseño de los correos | `src/lib/email/templates.ts` |
| Pasos del asistente de reserva | `src/components/booking/` |
| Cálculo de horarios | `src/lib/availability/engine.ts` (con tests en `tests/availability.test.ts`) |
