-- Reservas manuales (cliente que llama por teléfono): el correo es opcional.
alter table public.bookings alter column customer_email drop not null;
alter table public.bookings drop constraint if exists bookings_customer_email_check;
alter table public.bookings add constraint bookings_customer_email_check
  check (customer_email is null or customer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table public.bookings add constraint bookings_web_requires_email
  check (source = 'manual' or customer_email is not null);
