-- Comercial de Equimed: especialidades, proveedores y marcas, catálogo con accesorios,
-- cotizaciones, importaciones y costeo con historial. Solo CREA tablas nuevas (prefijo eq_).
-- NO aplicar hasta que Alejandra lo apruebe y elija el proyecto de Supabase.

alter table public.eq_equipos add column if not exists especialidad_id uuid;

create table if not exists public.eq_especialidades (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  activo boolean default true
);

create table if not exists public.eq_monedas (
  id text primary key,            -- GTQ, USD, EUR…
  nombre text default '',
  simbolo text default '',
  tipo_cambio numeric not null,   -- quetzales por 1 unidad
  actualizado timestamptz default now()
);

create table if not exists public.eq_tipos_cambio_hist (
  id uuid primary key default gen_random_uuid(),
  moneda text not null,
  antes numeric, despues numeric,
  motivo text not null check (length(trim(motivo)) > 0),
  usuario text default '',
  fecha_hora timestamptz not null default now()
);

create table if not exists public.eq_proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  pais text default '',
  moneda text default 'USD',
  contacto text default '', correo text default '', telefono text default '', notas text default '',
  marcas jsonb default '[]',      -- [{id, nombre, especialidad_ids: []}]
  activo boolean default true,
  demo boolean default false
);

create table if not exists public.eq_productos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'equipo',  -- equipo | accesorio
  codigo text default '', nombre text not null, modelo text default '',
  proveedor_id uuid references public.eq_proveedores(id), marca_id text,
  especialidad_ids jsonb default '[]',
  descripcion text default '',
  costo numeric default 0, moneda text default 'USD',
  precio_publico numeric default 0, precio_privado numeric default 0,
  imagen text,                    -- ruta en el bucket eq-imagenes
  compatibles jsonb default '[]', -- en accesorios: ids de los equipos con que funciona
  ultimo_costo_puesto numeric, ultima_importacion text, ultima_importacion_fecha date,
  activo boolean default true,
  demo boolean default false
);
create unique index if not exists eq_productos_codigo_idx on public.eq_productos (lower(codigo)) where codigo <> '';

-- Historial de costo y precios: solo se agrega, nunca se edita ni se borra.
create table if not exists public.eq_costos_historial (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid references public.eq_productos(id),
  campo text not null,            -- costo | precio_publico | precio_privado
  antes numeric, despues numeric, moneda text,
  motivo text not null check (length(trim(motivo)) > 0),
  usuario text default '',
  fecha_hora timestamptz not null default now(),
  demo boolean default false
);

create table if not exists public.eq_clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null, categoria text default 'Privado',
  direccion text default '', ciudad text default '', telefono text default '', correo text default '', contacto text default '',
  activo boolean default true, demo boolean default false
);

create table if not exists public.eq_cotizaciones (
  id uuid primary key default gen_random_uuid(),
  correlativo text unique, fecha date, tipo_operacion text, estado text default 'Borrador',
  especialidad_id uuid, cliente_id uuid references public.eq_clientes(id),
  cliente_nombre text, cliente_direccion text, categoria text,
  entrega_direccion text, entrega_tipo text, firmante text,
  introduccion text, condiciones text, firma text, observaciones text,
  descuento_pct numeric default 0,
  items jsonb default '[]',       -- copia de cada equipo y sus accesorios con el texto y precio de ESTA cotización
  total numeric, actualizado timestamptz,
  demo boolean default false
);

create table if not exists public.eq_importaciones (
  id uuid primary key default gen_random_uuid(),
  correlativo text unique, fecha date, estado text,
  proveedor_id uuid references public.eq_proveedores(id), pais_origen text, moneda text, tipo_cambio numeric,
  especialidad_id uuid, referencia text, notas text,
  items jsonb default '[]', gastos jsonb default '{}',
  costos_aplicados boolean default false, costos_aplicados_fecha date, total_gtq numeric,
  demo boolean default false
);

create table if not exists public.eq_ajustes (
  id text primary key,            -- 'costeo' | 'textos'
  flete_pct numeric, seguro_pct numeric, dai_pct numeric, aduana_pct numeric, otros_pct numeric,
  margen_publico_pct numeric, margen_privado_pct numeric,
  introduccion text, condiciones text, firma text
);

do $$
declare t text;
begin
  foreach t in array array['eq_especialidades','eq_monedas','eq_proveedores','eq_productos','eq_clientes','eq_cotizaciones','eq_importaciones','eq_ajustes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "eq_autenticados" on public.%I', t);
    execute format('create policy "eq_autenticados" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
  foreach t in array array['eq_costos_historial','eq_tipos_cambio_hist'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "eq_leer" on public.%I', t);
    execute format('drop policy if exists "eq_agregar" on public.%I', t);
    execute format('create policy "eq_leer" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "eq_agregar" on public.%I for insert to authenticated with check (true)', t);
  end loop;
end $$;

-- Las imágenes de equipos y accesorios van en el mismo bucket privado de la migración anterior.
