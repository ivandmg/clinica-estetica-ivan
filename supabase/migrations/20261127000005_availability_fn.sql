-- Reemplaza el horario semanal de un profesional en UNA transacción
-- (si un bloque es inválido o se superpone, no se pierde el horario anterior).
-- security invoker: respeta RLS (solo el manager puede ejecutarla con éxito).
create or replace function public.replace_availability_rules(p_professional_id uuid, p_rules jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.availability_rules where professional_id = p_professional_id;
  insert into public.availability_rules (professional_id, weekday, start_time, end_time)
  select p_professional_id, (r ->> 'weekday')::smallint, (r ->> 'start_time')::time, (r ->> 'end_time')::time
  from jsonb_array_elements(p_rules) as r;
end;
$$;

revoke all on function public.replace_availability_rules(uuid, jsonb) from public, anon;
grant execute on function public.replace_availability_rules(uuid, jsonb) to authenticated, service_role;
