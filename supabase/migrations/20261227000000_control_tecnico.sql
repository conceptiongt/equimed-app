-- Control técnico de Equimed. Solo CREA tablas nuevas (prefijo eq_); no modifica ni borra nada existente.
-- NO aplicar hasta que Alejandra lo apruebe y elija el proyecto de Supabase.

create table if not exists public.eq_tecnicos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text default '',
  correo text default '',
  especialidad text default '',
  activo boolean default true,
  demo boolean default false,
  creado_en timestamptz default now()
);

create table if not exists public.eq_equipos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default '',
  marca text default '',
  modelo text default '',
  serie text default '',
  cliente text default '',
  direccion text default '',
  telefono text default '',
  fecha_entrega date,
  garantia_meses int default 0,
  mantenimientos_ofrecidos int default 0,
  cobertura text default 'Garantía', -- Garantía | Contrato | Por requerimiento
  notas text default '',
  demo boolean default false,
  creado_en timestamptz default now()
);
create index if not exists eq_equipos_serie_idx on public.eq_equipos (lower(serie));
create index if not exists eq_equipos_cliente_idx on public.eq_equipos (cliente);

create table if not exists public.eq_servicios (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references public.eq_equipos(id),
  tipo text not null, -- Instalación | Mantenimiento preventivo | Reparación | Garantía
  numero int,         -- 1.º a 4.º mantenimiento preventivo
  fecha_programada date,
  fecha_realizada date,
  tecnico_id uuid references public.eq_tecnicos(id),
  estado text not null default 'Pendiente', -- Pendiente | Programado | Realizado | Cancelado
  hoja_servicio text, -- ruta del escaneo en el bucket eq-hojas-servicio
  hoja_nombre text,
  notas text default '',
  demo boolean default false,
  creado_en timestamptz default now()
);
create index if not exists eq_servicios_fecha_idx on public.eq_servicios (fecha_programada);
create index if not exists eq_servicios_equipo_idx on public.eq_servicios (equipo_id);
create index if not exists eq_servicios_tecnico_idx on public.eq_servicios (tecnico_id);

create table if not exists public.eq_ausencias (
  id uuid primary key default gen_random_uuid(),
  tecnico_id uuid not null references public.eq_tecnicos(id),
  desde date not null,
  hasta date,
  motivo text default '',
  demo boolean default false
);

-- Personas que reciben los avisos (ella y las auxiliares)
create table if not exists public.eq_destinatarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  correo text default '',
  whatsapp text default '',
  activo boolean default true
);

-- Registro de avisos enviados por correo/WhatsApp (para no repetir el mismo aviso)
create table if not exists public.eq_avisos (
  id uuid primary key default gen_random_uuid(),
  servicio_id uuid references public.eq_servicios(id),
  canal text not null, -- correo | whatsapp
  destinatario text,
  estado text default 'enviado',
  detalle text,
  enviado_en timestamptz default now()
);

-- Acceso: solo usuarios con sesión (ella y las auxiliares, creadas en Supabase Auth).
do $$
declare t text;
begin
  foreach t in array array['eq_tecnicos','eq_equipos','eq_servicios','eq_ausencias','eq_destinatarios','eq_avisos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "eq_autenticados" on public.%I', t);
    execute format('create policy "eq_autenticados" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Escaneos de hojas de servicio (privado)
insert into storage.buckets (id, name, public) values ('eq-hojas-servicio', 'eq-hojas-servicio', false)
on conflict (id) do nothing;
drop policy if exists "eq_hojas_autenticados" on storage.objects;
create policy "eq_hojas_autenticados" on storage.objects for all to authenticated
  using (bucket_id = 'eq-hojas-servicio') with check (bucket_id = 'eq-hojas-servicio');

-- Aviso diario (7:00 a. m. Guatemala = 13:00 UTC). Requiere pg_cron y pg_net, y la función desplegada.
-- select cron.schedule('eq-avisos-diarios', '0 13 * * *', $$
--   select net.http_post(
--     url := 'https://TU-PROYECTO.supabase.co/functions/v1/avisos-mantenimiento',
--     headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.eq_cron_secret', true))
--   );
-- $$);
