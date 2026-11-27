-- =============================================================================
-- Integración con Google (Calendar + Gmail) del manager
-- =============================================================================

-- Conexión OAuth. El refresh token se guarda CIFRADO (AES-GCM) por la app.
-- Sin políticas RLS: solo el servidor (service_role) puede leerla.
create table public.integrations (
  provider text primary key check (provider in ('google')),
  account_email text not null,
  refresh_token_encrypted text not null,
  calendar_id text not null default 'primary',
  scopes text not null default '',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.integrations enable row level security;

create trigger integrations_updated_at before update on public.integrations
  for each row execute function public.set_updated_at();

-- Evento de Google Calendar asociado a cada cita
alter table public.bookings add column google_event_id text;
alter table public.bookings add column google_sync_error text;
