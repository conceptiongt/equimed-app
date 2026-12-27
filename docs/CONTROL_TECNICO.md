# Control técnico de Equimed

Módulo para el área técnica y administrativa (sin temas contables). Lo usan Alejandra y las auxiliares.

## Qué incluye

- **Inicio técnico**: pendientes por hospital (vencidos, próximos 15 días, sin técnico) y, en la misma pantalla, la disponibilidad de los técnicos por día (libre, ocupado, ausente).
- **Equipos**: ficha con tipo, marca, modelo, número de serie, cliente, dirección, teléfono de contacto, fecha de venta, tiempo de garantía, mantenimientos ofrecidos y cobertura (garantía, contrato o por requerimiento). La tabla muestra el 1.º a 4.º mantenimiento con fecha, técnico y si tiene hoja de servicio.
  Al crear un equipo, los mantenimientos se programan solos, repartidos en la garantía (12 meses y 4 mantenimientos = meses 3, 6, 9 y 12). Las fechas se pueden cambiar a mano, por ejemplo cuando el hospital manda su calendario.
- **Mantenimientos y servicios**: instalaciones, preventivos, reparaciones y garantías, con filtros. Cada servicio lleva técnico asignado (el selector muestra si está libre, ocupado o ausente ese día) y la hoja de servicio escaneada (PDF o foto).
- **Agenda de técnicos**: semana por técnico; tocar un espacio vacío asigna un servicio pendiente. Ausencias (vacaciones, permisos).
- **Avisos**: vencidos, próximos 15 días y garantías por vencer en 30 días; contador en el menú. Lista de personas que reciben los avisos, con botones para abrir WhatsApp o correo con el resumen listo.
- **Importar Excel**: reconoce las columnas por nombre, actualiza por número de serie sin duplicar, marca como realizados los mantenimientos con fecha pasada y calcula los que faltan. Tiene plantilla descargable.

## Dónde se guardan los datos

- **Sin configurar nada (modo prueba)**: en el navegador (IndexedDB). Trae datos de prueba (13 técnicos y 48 equipos) que se quitan desde "Importar Excel"; solo se quitan los marcados como prueba.
- **Con Supabase**: poner `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (ver `.env.example`) en Vercel. Antes, aplicar `supabase/migrations/20261227000000_control_tecnico.sql` (solo crea tablas nuevas `eq_*` y el bucket privado de hojas de servicio) y crear los usuarios en Supabase Auth (`user_metadata.nombre` y `user_metadata.rol`). Con Supabase conectado el login usa esos usuarios y deja de usar los accesos de prueba.

## Avisos automáticos por correo y WhatsApp

La función `supabase/functions/avisos-mantenimiento` corre una vez al día (pg_cron, 7:00 a. m.) y avisa cada servicio una sola vez cuando entra en la ventana de 15 días. Necesita:

- Correo: una cuenta en un servicio de envío (por ejemplo Resend) y un remitente verificado.
- WhatsApp: la API de WhatsApp Cloud de Meta con un número propio y una plantilla de mensaje aprobada (Meta cobra por conversación iniciada por la empresa).

Las llaves van como secretos de Supabase, nunca en el código.

## Fase futura

Llenar la hoja de servicio desde el celular del técnico.
